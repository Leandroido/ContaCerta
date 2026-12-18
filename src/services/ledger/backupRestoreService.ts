/**
 * Serviço de restauração em ondas de backup completo do livro-razão no Firestore.
 */
import { deleteField, doc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/src/services/firebase';
import {
  commitChunkedOps,
  type LedgerBatchOp,
  type LedgerCollectionKey,
} from '@/src/services/firestoreMappers';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import type { ParsedWorkspaceBackup } from '@/src/utils/databaseRestore';

const APPEND_ONLY_COLLECTIONS = new Set<LedgerCollectionKey>([
  'saleItems',
  'payments',
  'ingredientPriceHistory',
]);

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
    hasUpdatedAt: boolean = true
  ) {
    const ops: LedgerBatchOp[] = [];
    const localUpdates: T[] = [];

    for (const item of items) {
      const existing = existingMap.get(item.id);
      if (existing && mode === 'skip_existing') {
        skippedCount += 1;
        continue;
      }

      const ref = doc(db, basePath, colName, item.id);
      if (existing && mode === 'update_existing') {
        ops.push({
          kind: 'update',
          ref,
          data: { ...toPayload(item, true), updatedAt: serverTimestamp() },
        });
        localUpdates.push({
          ...item,
          ownerId: (existing as { ownerId?: string }).ownerId ?? ctx.uid,
          createdAtMs: (existing as { createdAtMs?: number }).createdAtMs ?? now,
          ...(hasUpdatedAt ? { updatedAtMs: now } : {}),
        } as T);
        updatedCount += 1;
      } else {
        const docData: Record<string, unknown> = {
          ownerId: ctx.uid,
          ...toPayload(item, false),
          createdAt: serverTimestamp(),
        };
        if (!APPEND_ONLY_COLLECTIONS.has(colName)) {
          docData.updatedAt = serverTimestamp();
        }
        ops.push({ kind: 'set', ref, data: docData });
        localUpdates.push({
          ...item,
          ownerId: ctx.uid,
          createdAtMs: now,
          ...(hasUpdatedAt ? { updatedAtMs: now } : {}),
        } as T);
        importedCount += 1;
      }
    }

    if (ops.length > 0) {
      await commitChunkedOps(ops);
      for (const localItem of localUpdates) existingMap.set(localItem.id, localItem);
      changedCollections.add(colName);
    }
  }

  // Onda 1: Categorias, Unidades, Formas de Pagamento e Insumos
  await processWave('categories', backup.categories, ctx.maps.categories, (item) => ({ name: item.name }));
  await processWave('customUnits', backup.customUnits, ctx.maps.customUnits, (item, isUpdate) => {
    const p: Record<string, unknown> = { code: item.code, label: item.label };
    if (item.conversionQuantity && item.conversionBaseUnit) {
      p.conversionQuantity = item.conversionQuantity;
      p.conversionBaseUnit = item.conversionBaseUnit;
    } else if (isUpdate) {
      p.conversionQuantity = deleteField();
      p.conversionBaseUnit = deleteField();
    }
    return p;
  });
  await processWave('paymentMethods', backup.paymentMethods, ctx.maps.paymentMethods, (item) => ({
    code: item.code,
    label: item.label,
    active: item.active,
  }));
  await processWave('ingredients', backup.ingredients, ctx.maps.ingredients, (item) => ({
    name: item.name,
    unit: item.unit,
    packageQuantity: item.packageQuantity,
    packagePriceCents: item.packagePriceCents,
    notes: item.notes,
  }));

  // Onda 2: Produtos
  await processWave('products', backup.products, ctx.maps.products, (item, isUpdate) => {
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
  });

  // Onda 3: Receitas, Kits e Cotações
  await processWave('recipeItems', backup.recipeItems, ctx.maps.recipeItems, (item) => ({
    productId: item.productId,
    ingredientId: item.ingredientId,
    ingredientNameSnapshot: item.ingredientNameSnapshot,
    quantity: item.quantity,
    unit: item.unit,
  }));
  await processWave('kitItems', backup.kitItems, ctx.maps.kitItems, (item) => ({
    kitProductId: item.kitProductId,
    componentProductId: item.componentProductId,
    componentProductNameSnapshot: item.componentProductNameSnapshot,
    componentUnitSnapshot: item.componentUnitSnapshot,
    quantity: item.quantity,
  }));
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
    false
  );

  // Onda 4: Clientes
  await processWave('customers', backup.customers, ctx.maps.customers, (item, isUpdate) => {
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
  });

  // Onda 5: Vendas
  await processWave('sales', backup.sales, ctx.maps.sales, (item) => ({
    customerId: item.customerId,
    customerNameSnapshot: item.customerNameSnapshot,
    saleDate: item.saleDate,
    dueDate: item.dueDate,
    discountCents: item.discountCents,
    totalCents: item.totalCents,
    itemCount: item.itemCount,
    notes: item.notes,
  }));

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
    false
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
    false
  );

  for (const col of changedCollections) {
    ctx.emitters[col]();
  }

  return { importedCount, updatedCount, skippedCount };
}
