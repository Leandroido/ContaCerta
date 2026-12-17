/**
 * Serviço de persistência para clientes, vendas, pagamentos, dados de exemplo e restauração de backup.
 */
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import {
  commitChunkedOps,
  mapCustomerDoc,
  type LedgerBatchOp,
  type LedgerCollectionKey,
} from '@/src/services/firestoreMappers';
import type { LedgerMaps, LedgerSessionCtx } from '@/src/services/ledger/ledgerSyncService';
import type { Customer, CustomerInput, PaymentInput, SaleInput } from '@/src/types/ledger';
import { pruneCollectionItems } from '@/src/utils/collectionSync';
import type { ParsedWorkspaceBackup } from '@/src/utils/databaseRestore';
import {
  addDaysISO,
  BLUEPRINT_LIMITS,
  buildCashSalePaymentNotes,
  calculateLineSubtotalCents,
  getTodayISODate,
  validateCustomerInput,
  validatePaymentInput,
  validateSaleInput,
} from '@/src/utils/ledger';

/** Cria um novo cliente na empresa. */
export async function createCustomerRecord(
  ctx: LedgerSessionCtx,
  input: CustomerInput
): Promise<string> {
  const check = validateCustomerInput(input);
  if (!check.valid) throw new Error(check.errors[0]);

  const ref = doc(collection(db, 'workspaces', ctx.workspaceId, 'customers'));
  try {
    await setDoc(ref, {
      ownerId: ctx.uid,
      ...check.sanitized,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = Date.now();
    ctx.maps.customers.set(ref.id, {
      id: ref.id,
      ownerId: ctx.uid,
      ...check.sanitized,
      createdAtMs: now,
      updatedAtMs: now,
    });
    ctx.emitters.customers();
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `workspaces/${ctx.workspaceId}/customers/${ref.id}`);
  }
}

/** Atualiza os dados cadastrais de um cliente existente. */
export async function updateCustomerRecord(
  ctx: LedgerSessionCtx,
  customerId: string,
  input: CustomerInput
): Promise<void> {
  const check = validateCustomerInput(input);
  if (!check.valid) throw new Error(check.errors[0]);

  try {
    await updateDoc(doc(db, 'workspaces', ctx.workspaceId, 'customers', customerId), {
      ...check.sanitized,
      updatedAt: serverTimestamp(),
    });
    const existing = ctx.maps.customers.get(customerId);
    if (existing) {
      ctx.maps.customers.set(customerId, {
        ...existing,
        ...check.sanitized,
        updatedAtMs: Date.now(),
      });
      ctx.emitters.customers();
    }
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `workspaces/${ctx.workspaceId}/customers/${customerId}`
    );
  }
}

/** Exclui o cadastro de um cliente. */
export async function deleteCustomerRecord(
  ctx: LedgerSessionCtx,
  customerId: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'workspaces', ctx.workspaceId, 'customers', customerId));
    ctx.maps.customers.delete(customerId);
    ctx.emitters.customers();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `workspaces/${ctx.workspaceId}/customers/${customerId}`
    );
  }
}

async function resolveCustomerForSale(
  ctx: LedgerSessionCtx,
  customerId: string
): Promise<Customer | null> {
  const fromState = ctx.maps.customers.get(customerId);
  if (fromState) return fromState;
  try {
    const snap = await getDoc(doc(db, 'workspaces', ctx.workspaceId, 'customers', customerId));
    if (!snap.exists()) return null;
    const loaded = mapCustomerDoc(snap as unknown as QueryDocumentSnapshot<DocumentData>);
    ctx.maps.customers.set(loaded.id, loaded);
    ctx.emitters.customers();
    return loaded;
  } catch {
    return null;
  }
}

function resolveSaleItemsCost(
  maps: LedgerMaps,
  items: SaleInput['items']
): {
  itemPayloads: Array<{
    unitCostCents?: number;
    costSubtotalCents?: number;
  }>;
  hasAnyCost: boolean;
  costTotalCents: number;
} {
  let hasAnyCost = false;
  let costTotalCents = 0;

  const itemPayloads = items.map((item) => {
    const product = maps.products.get(item.productId);
    const resolvedUnitCost =
      typeof item.unitCostCents === 'number' && Number.isFinite(item.unitCostCents)
        ? Math.max(0, Math.round(item.unitCostCents))
        : product?.costPriceCents;

    if (resolvedUnitCost !== undefined && Number.isFinite(resolvedUnitCost)) {
      const safeUnitCost = Math.max(0, Math.round(resolvedUnitCost));
      const costSubtotalCents = calculateLineSubtotalCents(item.quantity, safeUnitCost);
      hasAnyCost = true;
      costTotalCents += costSubtotalCents;
      return { unitCostCents: safeUnitCost, costSubtotalCents };
    }

    return {};
  });

  return { itemPayloads, hasAnyCost, costTotalCents };
}

/** Registra uma venda a prazo (ou à vista com baixa automática) congelando custos dos itens. */
export async function createCreditSaleRecord(
  ctx: LedgerSessionCtx,
  input: SaleInput
): Promise<string> {
  const configuredMethods = Array.from(ctx.maps.paymentMethods.values());
  const check = validateSaleInput(input, configuredMethods.length > 0 ? configuredMethods : undefined);
  if (!check.valid) throw new Error(check.errors[0]);

  const customer = await resolveCustomerForSale(ctx, input.customerId);
  if (!customer) throw new Error('Cliente selecionado não encontrado.');

  const batch = writeBatch(db);
  const saleRef = doc(collection(db, 'workspaces', ctx.workspaceId, 'sales'));
  const sanitizedNotes = input.notes.trim().slice(0, BLUEPRINT_LIMITS.SALE_NOTES_MAX);
  const costInfo = resolveSaleItemsCost(ctx.maps, input.items);

  const saleData: Record<string, unknown> = {
    ownerId: ctx.uid,
    customerId: customer.id,
    customerNameSnapshot: customer.name.slice(0, BLUEPRINT_LIMITS.CUSTOMER_NAME_MAX),
    saleDate: input.saleDate,
    dueDate: input.dueDate,
    discountCents: check.discountCents,
    totalCents: check.totalCents,
    itemCount: input.items.length,
    status: 'open',
    notes: sanitizedNotes,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (costInfo.hasAnyCost) {
    saleData.costTotalCents = costInfo.costTotalCents;
  }

  batch.set(saleRef, saleData);

  input.items.forEach((item, index) => {
    const itemRef = doc(collection(db, 'workspaces', ctx.workspaceId, 'saleItems'));
    const subtotalCents = calculateLineSubtotalCents(item.quantity, item.unitPriceCents);
    const lineCost = costInfo.itemPayloads[index];
    const itemData: Record<string, unknown> = {
      ownerId: ctx.uid,
      saleId: saleRef.id,
      customerId: customer.id,
      productId: item.productId,
      productNameSnapshot: item.productNameSnapshot.trim().slice(0, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX),
      unitSnapshot: item.unitSnapshot.trim().slice(0, BLUEPRINT_LIMITS.PRODUCT_UNIT_MAX),
      quantity: item.quantity,
      unitPriceCents: Math.round(item.unitPriceCents),
      subtotalCents,
      saleDate: input.saleDate,
      dueDate: input.dueDate,
      createdAt: serverTimestamp(),
    };
    if (lineCost.unitCostCents !== undefined && lineCost.costSubtotalCents !== undefined) {
      itemData.unitCostCents = lineCost.unitCostCents;
      itemData.costSubtotalCents = lineCost.costSubtotalCents;
    }
    batch.set(itemRef, itemData);
  });

  if (input.cashPayment && check.totalCents > 0) {
    const paymentRef = doc(collection(db, 'workspaces', ctx.workspaceId, 'payments'));
    batch.set(paymentRef, {
      ownerId: ctx.uid,
      customerId: customer.id,
      amountCents: check.totalCents,
      paymentDate: input.saleDate,
      method: input.cashPayment.method,
      notes: buildCashSalePaymentNotes(sanitizedNotes),
      createdAt: serverTimestamp(),
    });

    if (customer.lastContactDate || customer.lastContactNote) {
      batch.update(doc(db, 'workspaces', ctx.workspaceId, 'customers', customer.id), {
        lastContactDate: deleteField(),
        lastContactNote: deleteField(),
        updatedAt: serverTimestamp(),
      });
      ctx.maps.customers.set(customer.id, {
        ...customer,
        lastContactDate: undefined,
        lastContactNote: undefined,
        updatedAtMs: Date.now(),
      });
      ctx.emitters.customers();
    }
  }

  try {
    await batch.commit();
    return saleRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `workspaces/${ctx.workspaceId}/sales/${saleRef.id}`);
  }
}

/** Atualiza uma venda aberta e substitui seus itens de venda em lote atômico. */
export async function updateCreditSaleRecord(
  ctx: LedgerSessionCtx,
  saleId: string,
  input: SaleInput
): Promise<void> {
  const configuredMethods = Array.from(ctx.maps.paymentMethods.values());
  const check = validateSaleInput(input, configuredMethods.length > 0 ? configuredMethods : undefined);
  if (!check.valid) throw new Error(check.errors[0]);

  const existingSale = ctx.maps.sales.get(saleId);
  if (!existingSale) throw new Error('Venda não encontrada.');
  if (existingSale.status === 'cancelled') {
    throw new Error('Vendas canceladas não podem ser editadas.');
  }

  const customer = await resolveCustomerForSale(ctx, input.customerId);
  if (!customer) throw new Error('Cliente selecionado não encontrado.');

  const batch = writeBatch(db);
  const saleRef = doc(db, 'workspaces', ctx.workspaceId, 'sales', saleId);
  const sanitizedNotes = input.notes.trim().slice(0, BLUEPRINT_LIMITS.SALE_NOTES_MAX);
  const costInfo = resolveSaleItemsCost(ctx.maps, input.items);

  batch.update(saleRef, {
    customerId: customer.id,
    customerNameSnapshot: customer.name.slice(0, BLUEPRINT_LIMITS.CUSTOMER_NAME_MAX),
    saleDate: input.saleDate,
    dueDate: input.dueDate,
    discountCents: check.discountCents,
    costTotalCents: costInfo.hasAnyCost ? costInfo.costTotalCents : deleteField(),
    totalCents: check.totalCents,
    itemCount: input.items.length,
    notes: sanitizedNotes,
    updatedAt: serverTimestamp(),
  });

  const removedItemIds: string[] = [];
  for (const oldItem of Array.from(ctx.maps.saleItems.values()).filter((i) => i.saleId === saleId)) {
    removedItemIds.push(oldItem.id);
    batch.delete(doc(db, 'workspaces', ctx.workspaceId, 'saleItems', oldItem.id));
  }

  input.items.forEach((item, index) => {
    const itemRef = doc(collection(db, 'workspaces', ctx.workspaceId, 'saleItems'));
    const subtotalCents = calculateLineSubtotalCents(item.quantity, item.unitPriceCents);
    const lineCost = costInfo.itemPayloads[index];
    const itemData: Record<string, unknown> = {
      ownerId: ctx.uid,
      saleId,
      customerId: customer.id,
      productId: item.productId,
      productNameSnapshot: item.productNameSnapshot.trim().slice(0, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX),
      unitSnapshot: item.unitSnapshot.trim().slice(0, BLUEPRINT_LIMITS.PRODUCT_UNIT_MAX),
      quantity: item.quantity,
      unitPriceCents: Math.round(item.unitPriceCents),
      subtotalCents,
      saleDate: input.saleDate,
      dueDate: input.dueDate,
      createdAt: serverTimestamp(),
    };
    if (lineCost.unitCostCents !== undefined && lineCost.costSubtotalCents !== undefined) {
      itemData.unitCostCents = lineCost.unitCostCents;
      itemData.costSubtotalCents = lineCost.costSubtotalCents;
    }
    batch.set(itemRef, itemData);
  });

  try {
    await batch.commit();
    pruneCollectionItems(ctx.maps.saleItems, removedItemIds);
    ctx.emitters.saleItems();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workspaces/${ctx.workspaceId}/sales/${saleId}`);
  }
}

/** Marca uma venda como cancelada sem remover o registro histórico. */
export async function cancelSaleRecord(workspaceId: string, saleId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'sales', saleId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workspaces/${workspaceId}/sales/${saleId}`);
  }
}

/** Exclui definitivamente uma venda e todos os seus itens vinculados. */
export async function deleteSaleWithItemsRecord(
  ctx: LedgerSessionCtx,
  saleId: string
): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'workspaces', ctx.workspaceId, 'sales', saleId));
  const removedItemIds: string[] = [];
  for (const item of Array.from(ctx.maps.saleItems.values()).filter((i) => i.saleId === saleId)) {
    removedItemIds.push(item.id);
    batch.delete(doc(db, 'workspaces', ctx.workspaceId, 'saleItems', item.id));
  }
  try {
    await batch.commit();
    ctx.maps.sales.delete(saleId);
    pruneCollectionItems(ctx.maps.saleItems, removedItemIds);
    ctx.emitters.sales();
    ctx.emitters.saleItems();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `workspaces/${ctx.workspaceId}/sales/${saleId}`);
  }
}

/** Registra um pagamento/abatimento de cliente e limpa o registro de cobrança do cliente. */
export async function createPaymentRecord(
  ctx: LedgerSessionCtx,
  input: PaymentInput
): Promise<void> {
  const configuredMethods = Array.from(ctx.maps.paymentMethods.values());
  const check = validatePaymentInput(input, configuredMethods.length > 0 ? configuredMethods : undefined);
  if (!check.valid) throw new Error(check.errors[0]);

  const ref = doc(collection(db, 'workspaces', ctx.workspaceId, 'payments'));
  try {
    await setDoc(ref, {
      ownerId: ctx.uid,
      ...check.sanitized,
      createdAt: serverTimestamp(),
    });

    // Ao registrar o pagamento, limpa o registro de data de cobrança do cliente se existente
    const customer = ctx.maps.customers.get(check.sanitized.customerId);
    if (customer && (customer.lastContactDate || customer.lastContactNote)) {
      await updateDoc(doc(db, 'workspaces', ctx.workspaceId, 'customers', customer.id), {
        lastContactDate: deleteField(),
        lastContactNote: deleteField(),
        updatedAt: serverTimestamp(),
      });
      ctx.maps.customers.set(customer.id, {
        ...customer,
        lastContactDate: undefined,
        lastContactNote: undefined,
        updatedAtMs: Date.now(),
      });
      ctx.emitters.customers();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `workspaces/${ctx.workspaceId}/payments/${ref.id}`);
  }
}

/**
 * Registra a data do envio de cobrança no cadastro do cliente.
 */
export async function recordCustomerContactRecord(
  ctx: LedgerSessionCtx,
  customerId: string,
  contactDate: string = getTodayISODate(),
  note: string = 'Cobrança WhatsApp'
): Promise<void> {
  const customer = ctx.maps.customers.get(customerId);
  if (!customer) return;

  try {
    await updateDoc(doc(db, 'workspaces', ctx.workspaceId, 'customers', customerId), {
      lastContactDate: contactDate,
      lastContactNote: note.slice(0, BLUEPRINT_LIMITS.CUSTOMER_CONTACT_NOTE_MAX),
      updatedAt: serverTimestamp(),
    });
    ctx.maps.customers.set(customerId, {
      ...customer,
      lastContactDate: contactDate,
      lastContactNote: note.slice(0, BLUEPRINT_LIMITS.CUSTOMER_CONTACT_NOTE_MAX),
      updatedAtMs: Date.now(),
    });
    ctx.emitters.customers();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `workspaces/${ctx.workspaceId}/customers/${customerId}`
    );
  }
}

/**
 * Limpa o registro de cobrança do cadastro do cliente.
 */
export async function clearCustomerContactRecord(
  ctx: LedgerSessionCtx,
  customerId: string
): Promise<void> {
  const customer = ctx.maps.customers.get(customerId);
  if (!customer || (!customer.lastContactDate && !customer.lastContactNote)) return;

  try {
    await updateDoc(doc(db, 'workspaces', ctx.workspaceId, 'customers', customerId), {
      lastContactDate: deleteField(),
      lastContactNote: deleteField(),
      updatedAt: serverTimestamp(),
    });
    ctx.maps.customers.set(customerId, {
      ...customer,
      lastContactDate: undefined,
      lastContactNote: undefined,
      updatedAtMs: Date.now(),
    });
    ctx.emitters.customers();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `workspaces/${ctx.workspaceId}/customers/${customerId}`
    );
  }
}

/** Exclui um registro de pagamento. */
export async function deletePaymentRecord(
  ctx: LedgerSessionCtx,
  paymentId: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'workspaces', ctx.workspaceId, 'payments', paymentId));
    ctx.maps.payments.delete(paymentId);
    ctx.emitters.payments();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `workspaces/${ctx.workspaceId}/payments/${paymentId}`);
  }
}

/** Semeia dados de demonstração apenas quando a empresa ainda não possui produtos nem clientes. */
export async function seedSampleDataRecords(ctx: LedgerSessionCtx): Promise<void> {
  if (ctx.maps.products.size > 0 || ctx.maps.customers.size > 0) return;

  const batch = writeBatch(db);
  const today = getTodayISODate();
  const past15 = addDaysISO(today, -15);
  const past5 = addDaysISO(today, -5);
  const duePast = addDaysISO(today, -2);
  const dueFuture = addDaysISO(today, 15);
  const basePath = `workspaces/${ctx.workspaceId}`;

  const p1 = doc(collection(db, basePath, 'products'));
  const p2 = doc(collection(db, basePath, 'products'));
  const p3 = doc(collection(db, basePath, 'products'));

  batch.set(p1, {
    ownerId: ctx.uid,
    name: 'Café Torrado Especial 500g',
    sku: 'CAF-500',
    category: 'Mercearia',
    unit: 'pct',
    unitPriceCents: 2890,
    active: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(p2, {
    ownerId: ctx.uid,
    name: 'Azeite Extra Virgem 500ml',
    sku: 'AZE-500',
    category: 'Mercearia',
    unit: 'un',
    unitPriceCents: 4450,
    active: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(p3, {
    ownerId: ctx.uid,
    name: 'Queijo Minas Curado',
    sku: 'QUE-01',
    category: 'Frios',
    unit: 'kg',
    unitPriceCents: 6200,
    active: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const c1 = doc(collection(db, basePath, 'customers'));
  const c2 = doc(collection(db, basePath, 'customers'));

  batch.set(c1, {
    ownerId: ctx.uid,
    name: 'Mariana Oliveira Souza',
    phone: '(11) 98412-3309',
    document: '312.445.890-12',
    address: 'Rua das Acácias, 142 — Centro',
    notes: 'Acerto quinzenal via Pix.',
    creditLimitCents: 50000,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(c2, {
    ownerId: ctx.uid,
    name: 'Carlos Eduardo Mendes',
    phone: '(11) 97220-1184',
    document: '489.110.223-45',
    address: 'Av. Brasil, 890 — Jardim América',
    notes: 'Cliente mensalista.',
    creditLimitCents: 30000,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const s1 = doc(collection(db, basePath, 'sales'));
  const i1 = doc(collection(db, basePath, 'saleItems'));
  const i2 = doc(collection(db, basePath, 'saleItems'));
  batch.set(s1, {
    ownerId: ctx.uid,
    customerId: c1.id,
    customerNameSnapshot: 'Mariana Oliveira Souza',
    saleDate: past15,
    dueDate: dueFuture,
    totalCents: 10230,
    itemCount: 2,
    status: 'open',
    notes: 'Compra de reposição semanal',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(i1, {
    ownerId: ctx.uid,
    saleId: s1.id,
    customerId: c1.id,
    productId: p1.id,
    productNameSnapshot: 'Café Torrado Especial 500g',
    unitSnapshot: 'pct',
    quantity: 2,
    unitPriceCents: 2890,
    subtotalCents: 5780,
    saleDate: past15,
    dueDate: dueFuture,
    createdAt: serverTimestamp(),
  });
  batch.set(i2, {
    ownerId: ctx.uid,
    saleId: s1.id,
    customerId: c1.id,
    productId: p2.id,
    productNameSnapshot: 'Azeite Extra Virgem 500ml',
    unitSnapshot: 'un',
    quantity: 1,
    unitPriceCents: 4450,
    subtotalCents: 4450,
    saleDate: past15,
    dueDate: dueFuture,
    createdAt: serverTimestamp(),
  });

  const s2 = doc(collection(db, basePath, 'sales'));
  const i3 = doc(collection(db, basePath, 'saleItems'));
  batch.set(s2, {
    ownerId: ctx.uid,
    customerId: c2.id,
    customerNameSnapshot: 'Carlos Eduardo Mendes',
    saleDate: past5,
    dueDate: duePast,
    totalCents: 9300,
    itemCount: 1,
    status: 'open',
    notes: 'Encomenda de fim de semana',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(i3, {
    ownerId: ctx.uid,
    saleId: s2.id,
    customerId: c2.id,
    productId: p3.id,
    productNameSnapshot: 'Queijo Minas Curado',
    unitSnapshot: 'kg',
    quantity: 1.5,
    unitPriceCents: 6200,
    subtotalCents: 9300,
    saleDate: past5,
    dueDate: duePast,
    createdAt: serverTimestamp(),
  });

  const pay1 = doc(collection(db, basePath, 'payments'));
  batch.set(pay1, {
    ownerId: ctx.uid,
    customerId: c1.id,
    amountCents: 4000,
    paymentDate: past5,
    method: 'pix',
    notes: 'Abatimento parcial antecipado',
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${basePath}/seed`);
  }
}

/** Importa um backup completo em ondas respeitando dependências entre coleções e regras do Firestore. */
export async function importWorkspaceBackupRecords(
  ctx: LedgerSessionCtx,
  backup: ParsedWorkspaceBackup,
  mode: 'skip_existing' | 'update_existing' = 'skip_existing'
): Promise<{
  importedCount: number;
  updatedCount: number;
  skippedCount: number;
}> {
  const basePath = `workspaces/${ctx.workspaceId}`;
  const now = Date.now();
  let importedCount = 0;
  let updatedCount = 0;
  let skippedCount = 0;
  const changedCollections = new Set<LedgerCollectionKey>();

  async function processWave<T extends { id: string }>(
    colName: LedgerCollectionKey,
    items: T[],
    existingMap: Map<string, T>,
    toPayload: (item: T, isUpdate: boolean) => Record<string, unknown>,
    toLocalItem: (item: T, existing: T | undefined) => T
  ) {
    const ops: LedgerBatchOp[] = [];
    const localUpdates: T[] = [];
    for (const item of items) {
      const existing = existingMap.get(item.id);
      const exists = Boolean(existing);
      if (exists && mode === 'skip_existing') {
        skippedCount += 1;
        continue;
      }

      const ref = doc(db, basePath, colName, item.id);
      if (exists && mode === 'update_existing') {
        const payload = toPayload(item, true);
        ops.push({
          kind: 'update',
          ref,
          data: {
            ...payload,
            updatedAt: serverTimestamp(),
          },
        });
        localUpdates.push(toLocalItem(item, existing));
        updatedCount += 1;
      } else {
        const payload = toPayload(item, false);
        const docData: Record<string, unknown> = {
          ownerId: ctx.uid,
          ...payload,
          createdAt: serverTimestamp(),
        };
        if (
          colName !== 'saleItems' &&
          colName !== 'payments' &&
          colName !== 'ingredientPriceHistory'
        ) {
          docData.updatedAt = serverTimestamp();
        }
        ops.push({
          kind: 'set',
          ref,
          data: docData,
        });
        localUpdates.push(toLocalItem(item, undefined));
        importedCount += 1;
      }
    }

    if (ops.length > 0) {
      await commitChunkedOps(ops);
      for (const localItem of localUpdates) {
        existingMap.set(localItem.id, localItem);
      }
      changedCollections.add(colName);
    }
  }

  // Onda 1: Categorias, Unidades, Formas de Pagamento e Insumos
  await processWave(
    'categories',
    backup.categories,
    ctx.maps.categories,
    (item) => ({ name: item.name }),
    (item, existing) => ({
      ...item,
      ownerId: existing?.ownerId ?? ctx.uid,
      createdAtMs: existing?.createdAtMs ?? now,
      updatedAtMs: now,
    })
  );
  await processWave(
    'customUnits',
    backup.customUnits,
    ctx.maps.customUnits,
    (item, isUpdate) => {
      const p: Record<string, unknown> = { code: item.code, label: item.label };
      if (item.conversionQuantity && item.conversionBaseUnit) {
        p.conversionQuantity = item.conversionQuantity;
        p.conversionBaseUnit = item.conversionBaseUnit;
      } else if (isUpdate) {
        p.conversionQuantity = deleteField();
        p.conversionBaseUnit = deleteField();
      }
      return p;
    },
    (item, existing) => ({
      ...item,
      ownerId: existing?.ownerId ?? ctx.uid,
      createdAtMs: existing?.createdAtMs ?? now,
      updatedAtMs: now,
    })
  );
  await processWave(
    'paymentMethods',
    backup.paymentMethods,
    ctx.maps.paymentMethods,
    (item) => ({
      code: item.code,
      label: item.label,
      active: item.active,
    }),
    (item, existing) => ({
      ...item,
      ownerId: existing?.ownerId ?? ctx.uid,
      createdAtMs: existing?.createdAtMs ?? now,
      updatedAtMs: now,
    })
  );
  await processWave(
    'ingredients',
    backup.ingredients,
    ctx.maps.ingredients,
    (item) => ({
      name: item.name,
      unit: item.unit,
      packageQuantity: item.packageQuantity,
      packagePriceCents: item.packagePriceCents,
      notes: item.notes,
    }),
    (item, existing) => ({
      ...item,
      ownerId: existing?.ownerId ?? ctx.uid,
      createdAtMs: existing?.createdAtMs ?? now,
      updatedAtMs: now,
    })
  );

  // Onda 2: Produtos
  await processWave(
    'products',
    backup.products,
    ctx.maps.products,
    (item, isUpdate) => {
      const p: Record<string, unknown> = {
        name: item.name,
        sku: item.sku,
        category: item.category,
        unit: item.unit,
        unitPriceCents: item.unitPriceCents,
        active: item.active,
        showInSales: item.showInSales,
      };
      if (item.costPriceCents !== undefined) p.costPriceCents = item.costPriceCents;
      else if (isUpdate) p.costPriceCents = deleteField();

      if (item.recipeYield !== undefined) p.recipeYield = item.recipeYield;
      else if (isUpdate) p.recipeYield = deleteField();

      if (item.recipeNotes !== undefined) p.recipeNotes = item.recipeNotes;
      else if (isUpdate) p.recipeNotes = deleteField();

      if (item.recipeCompleted !== undefined) p.recipeCompleted = item.recipeCompleted;
      else if (isUpdate) p.recipeCompleted = deleteField();

      if (item.isKit !== undefined) p.isKit = item.isKit;
      else if (isUpdate) p.isKit = deleteField();

      if (item.kitPricingMode !== undefined) p.kitPricingMode = item.kitPricingMode;
      else if (isUpdate) p.kitPricingMode = deleteField();

      return p;
    },
    (item, existing) => ({
      ...item,
      ownerId: existing?.ownerId ?? ctx.uid,
      createdAtMs: existing?.createdAtMs ?? now,
      updatedAtMs: now,
    })
  );

  // Onda 3: Receitas, Kits e Cotações
  await processWave(
    'recipeItems',
    backup.recipeItems,
    ctx.maps.recipeItems,
    (item) => ({
      productId: item.productId,
      ingredientId: item.ingredientId,
      ingredientNameSnapshot: item.ingredientNameSnapshot,
      quantity: item.quantity,
      unit: item.unit,
    }),
    (item, existing) => ({
      ...item,
      ownerId: existing?.ownerId ?? ctx.uid,
      createdAtMs: existing?.createdAtMs ?? now,
      updatedAtMs: now,
    })
  );
  await processWave(
    'kitItems',
    backup.kitItems,
    ctx.maps.kitItems,
    (item) => ({
      kitProductId: item.kitProductId,
      componentProductId: item.componentProductId,
      componentProductNameSnapshot: item.componentProductNameSnapshot,
      componentUnitSnapshot: item.componentUnitSnapshot,
      quantity: item.quantity,
    }),
    (item, existing) => ({
      ...item,
      ownerId: existing?.ownerId ?? ctx.uid,
      createdAtMs: existing?.createdAtMs ?? now,
      updatedAtMs: now,
    })
  );
  await processWave(
    'ingredientPriceHistory',
    backup.ingredientPriceHistory,
    ctx.maps.ingredientPriceHistory,
    (item) => ({
      ingredientId: item.ingredientId,
      ingredientNameSnapshot: item.ingredientNameSnapshot,
      unit: item.unit,
      packageQuantity: item.packageQuantity,
      packagePriceCents: item.packagePriceCents,
      recordedDate: item.recordedDate,
      notes: item.notes,
    }),
    (item, existing) => ({
      ...item,
      ownerId: existing?.ownerId ?? ctx.uid,
      createdAtMs: existing?.createdAtMs ?? now,
    })
  );

  // Onda 4: Clientes
  await processWave(
    'customers',
    backup.customers,
    ctx.maps.customers,
    (item, isUpdate) => {
      const p: Record<string, unknown> = {
        name: item.name,
        phone: item.phone,
        document: item.document,
        address: item.address,
        notes: item.notes,
        creditLimitCents: item.creditLimitCents,
      };
      if (item.lastContactDate) p.lastContactDate = item.lastContactDate;
      else if (isUpdate) p.lastContactDate = deleteField();

      if (item.lastContactNote) p.lastContactNote = item.lastContactNote;
      else if (isUpdate) p.lastContactNote = deleteField();
      return p;
    },
    (item, existing) => ({
      ...item,
      ownerId: existing?.ownerId ?? ctx.uid,
      createdAtMs: existing?.createdAtMs ?? now,
      updatedAtMs: now,
    })
  );

  // Onda 5: Vendas
  await processWave(
    'sales',
    backup.sales,
    ctx.maps.sales,
    (item) => ({
      customerId: item.customerId,
      customerNameSnapshot: item.customerNameSnapshot,
      saleDate: item.saleDate,
      dueDate: item.dueDate,
      discountCents: item.discountCents,
      totalCents: item.totalCents,
      itemCount: item.itemCount,
      notes: item.notes,
    }),
    (item, existing) => ({
      ...item,
      ownerId: existing?.ownerId ?? ctx.uid,
      createdAtMs: existing?.createdAtMs ?? now,
      updatedAtMs: now,
    })
  );

  // Onda 6: Itens de venda e Pagamentos
  await processWave(
    'saleItems',
    backup.saleItems,
    ctx.maps.saleItems,
    (item, isUpdate) => {
      const p: Record<string, unknown> = {
        saleId: item.saleId,
        customerId: item.customerId,
        productId: item.productId,
        productNameSnapshot: item.productNameSnapshot,
        unitSnapshot: item.unitSnapshot,
        quantity: item.quantity,
        unitPriceCents: item.unitPriceCents,
        subtotalCents: item.subtotalCents,
        saleDate: item.saleDate,
        dueDate: item.dueDate,
      };
      if (item.unitCostCents !== undefined) p.unitCostCents = item.unitCostCents;
      else if (isUpdate) p.unitCostCents = deleteField();

      if (item.costSubtotalCents !== undefined) p.costSubtotalCents = item.costSubtotalCents;
      else if (isUpdate) p.costSubtotalCents = deleteField();
      return p;
    },
    (item, existing) => ({
      ...item,
      ownerId: existing?.ownerId ?? ctx.uid,
      createdAtMs: existing?.createdAtMs ?? now,
    })
  );
  await processWave(
    'payments',
    backup.payments,
    ctx.maps.payments,
    (item) => ({
      customerId: item.customerId,
      amountCents: item.amountCents,
      paymentDate: item.paymentDate,
      method: item.method,
      notes: item.notes,
    }),
    (item, existing) => ({
      ...item,
      ownerId: existing?.ownerId ?? ctx.uid,
      createdAtMs: existing?.createdAtMs ?? now,
    })
  );

  if (changedCollections.has('categories')) ctx.emitters.categories();
  if (changedCollections.has('customUnits')) ctx.emitters.customUnits();
  if (changedCollections.has('paymentMethods')) ctx.emitters.paymentMethods();
  if (changedCollections.has('ingredients')) ctx.emitters.ingredients();
  if (changedCollections.has('products')) ctx.emitters.products();
  if (changedCollections.has('recipeItems')) ctx.emitters.recipeItems();
  if (changedCollections.has('kitItems')) ctx.emitters.kitItems();
  if (changedCollections.has('ingredientPriceHistory')) ctx.emitters.ingredientPriceHistory();
  if (changedCollections.has('customers')) ctx.emitters.customers();
  if (changedCollections.has('sales')) ctx.emitters.sales();
  if (changedCollections.has('saleItems')) ctx.emitters.saleItems();
  if (changedCollections.has('payments')) ctx.emitters.payments();

  return { importedCount, updatedCount, skippedCount };
}
