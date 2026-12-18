/**
 * Serviço de persistência para criação, edição, cancelamento e exclusão de vendas no Firestore.
 */
import {
  collection,
  deleteField,
  doc,
  serverTimestamp,
  updateDoc,
  writeBatch,
  type WriteBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import { resolveCustomerForSale } from '@/src/services/ledger/customerService';
import type { LedgerMaps, LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import type { SaleInput } from '@/src/types/ledger';
import { pruneCollectionItems } from '@/src/utils/collectionSync';
import {
  BLUEPRINT_LIMITS,
  buildCashSalePaymentNotes,
  calculateLineSubtotalCents,
  validateSaleInput,
} from '@/src/utils/ledger';

interface SaleItemsCostSummary {
  itemPayloads: Array<{ unitCostCents?: number; costSubtotalCents?: number }>;
  hasAnyCost: boolean;
  costTotalCents: number;
}

function resolveSaleItemsCost(maps: LedgerMaps, items: SaleInput['items']): SaleItemsCostSummary {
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

function appendSaleItemBatchOps(opts: {
  batch: WriteBatch;
  workspaceId: string;
  uid: string;
  saleId: string;
  customerId: string;
  input: SaleInput;
  costInfo: SaleItemsCostSummary;
}): void {
  opts.input.items.forEach((item, index) => {
    const itemRef = doc(collection(db, 'workspaces', opts.workspaceId, 'saleItems'));
    const subtotalCents = calculateLineSubtotalCents(item.quantity, item.unitPriceCents);
    const lineCost = opts.costInfo.itemPayloads[index];
    const itemData: Record<string, unknown> = {
      ownerId: opts.uid,
      saleId: opts.saleId,
      customerId: opts.customerId,
      productId: item.productId,
      productNameSnapshot: item.productNameSnapshot.trim().slice(0, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX),
      unitSnapshot: item.unitSnapshot.trim().slice(0, BLUEPRINT_LIMITS.PRODUCT_UNIT_MAX),
      quantity: item.quantity,
      unitPriceCents: Math.round(item.unitPriceCents),
      subtotalCents,
      saleDate: opts.input.saleDate,
      dueDate: opts.input.dueDate,
      createdAt: serverTimestamp(),
    };
    if (lineCost.unitCostCents !== undefined && lineCost.costSubtotalCents !== undefined) {
      itemData.unitCostCents = lineCost.unitCostCents;
      itemData.costSubtotalCents = lineCost.costSubtotalCents;
    }
    opts.batch.set(itemRef, itemData);
  });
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
  if (costInfo.hasAnyCost) saleData.costTotalCents = costInfo.costTotalCents;

  batch.set(saleRef, saleData);
  appendSaleItemBatchOps({
    batch,
    workspaceId: ctx.workspaceId,
    uid: ctx.uid,
    saleId: saleRef.id,
    customerId: customer.id,
    input,
    costInfo,
  });

  const shouldClearCustomerContact = Boolean(
    input.cashPayment && check.totalCents > 0 && (customer.lastContactDate || customer.lastContactNote)
  );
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

    if (shouldClearCustomerContact) {
      batch.update(doc(db, 'workspaces', ctx.workspaceId, 'customers', customer.id), {
        lastContactDate: deleteField(),
        lastContactNote: deleteField(),
        updatedAt: serverTimestamp(),
      });
    }
  }

  try {
    await batch.commit();
    if (shouldClearCustomerContact) {
      ctx.maps.customers.set(customer.id, {
        ...customer,
        lastContactDate: undefined,
        lastContactNote: undefined,
        updatedAtMs: Date.now(),
      });
      ctx.emitters.customers();
    }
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

  appendSaleItemBatchOps({
    batch,
    workspaceId: ctx.workspaceId,
    uid: ctx.uid,
    saleId,
    customerId: customer.id,
    input,
    costInfo,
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
