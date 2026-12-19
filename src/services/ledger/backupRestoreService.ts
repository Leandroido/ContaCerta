/**
 * Orquestrador da restauração em ondas de backup completo do livro-razão no Firestore.
 */
import type { LedgerCollectionKey } from '@/src/services/firestoreMappers';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import {
  toCategoryPayload,
  toCustomUnitPayload,
  toIngredientPayload,
  toIngredientPriceHistoryPayload,
  toKitItemPayload,
  toPaymentMethodPayload,
  toProductPayload,
  toRecipeItemPayload,
} from '@/src/services/ledger/restore/restorePayloadsCatalog';
import {
  toCustomerPayload,
  toPaymentPayload,
  toSaleItemPayload,
  toSalePayload,
} from '@/src/services/ledger/restore/restorePayloadsSales';
import {
  executeRestoreWave,
  type RestoreWaveCounters,
} from '@/src/services/ledger/restore/restoreWaveRunner';
import type { ParsedWorkspaceBackup } from '@/src/utils/databaseRestore';

/** Importa um backup completo em ondas respeitando dependências entre coleções e regras do Firestore. */
export async function importWorkspaceBackupRecords(
  ctx: LedgerSessionCtx,
  backup: ParsedWorkspaceBackup,
  mode: 'skip_existing' | 'update_existing' = 'skip_existing'
): Promise<RestoreWaveCounters> {
  const basePath = `workspaces/${ctx.workspaceId}`;
  const now = Date.now();
  const counters: RestoreWaveCounters = { importedCount: 0, updatedCount: 0, skippedCount: 0 };
  const changedCollections = new Set<LedgerCollectionKey>();

  const runWave = <T extends { id: string }>(
    colName: LedgerCollectionKey,
    items: T[],
    existingMap: Map<string, T>,
    toPayload: (item: T, isUpdate: boolean) => Record<string, unknown>,
    hasUpdatedAt = true
  ) =>
    executeRestoreWave({
      basePath,
      uid: ctx.uid,
      now,
      mode,
      colName,
      items,
      existingMap,
      toPayload,
      hasUpdatedAt,
      changedCollections,
      counters,
    });

  // Onda 1: Catálogos auxiliares e insumos
  await runWave('categories', backup.categories, ctx.maps.categories, toCategoryPayload);
  await runWave('customUnits', backup.customUnits, ctx.maps.customUnits, toCustomUnitPayload);
  await runWave('paymentMethods', backup.paymentMethods, ctx.maps.paymentMethods, toPaymentMethodPayload);
  await runWave('ingredients', backup.ingredients, ctx.maps.ingredients, toIngredientPayload);

  // Onda 2: Produtos
  await runWave('products', backup.products, ctx.maps.products, toProductPayload);

  // Onda 3: Receitas, kits e histórico de cotações
  await runWave('recipeItems', backup.recipeItems, ctx.maps.recipeItems, toRecipeItemPayload);
  await runWave('kitItems', backup.kitItems, ctx.maps.kitItems, toKitItemPayload);
  await runWave(
    'ingredientPriceHistory',
    backup.ingredientPriceHistory,
    ctx.maps.ingredientPriceHistory,
    toIngredientPriceHistoryPayload,
    false
  );

  // Ondas 4 a 6: Clientes, vendas, itens e pagamentos
  await runWave('customers', backup.customers, ctx.maps.customers, toCustomerPayload);
  await runWave('sales', backup.sales, ctx.maps.sales, toSalePayload);
  await runWave('saleItems', backup.saleItems, ctx.maps.saleItems, toSaleItemPayload, false);
  await runWave('payments', backup.payments, ctx.maps.payments, toPaymentPayload, false);

  for (const col of changedCollections) {
    ctx.emitters[col]();
  }

  return counters;
}
