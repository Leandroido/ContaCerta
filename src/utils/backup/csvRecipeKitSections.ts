/**
 * Construtores das seções CSV de insumos, kits, histórico de preços e fichas técnicas.
 */
import type { WorkspaceBackupPayload } from '@/src/types/databaseBackup';
import { appendCsvSection } from '@/src/utils/backup/backupFormatters';
import { formatBRL } from '@/src/utils/formatters';

/** Escreve no buffer CSV os blocos de produção, composição de kits e histórico de compras. */
export function appendCsvRecipeKitSections(
  lines: string[],
  payload: WorkspaceBackupPayload
): void {
  const { ingredients = [], kitItems = [], ingredientPriceHistory = [], recipeItems = [] } = payload;

  appendCsvSection(
    lines,
    '[INGREDIENTES]',
    ['id', 'name', 'unit', 'package_quantity', 'package_price_cents', 'package_price_brl', 'notes', 'owner_id', 'created_at_ms', 'updated_at_ms'],
    ingredients.map((ing) => [
      ing.id, ing.name, ing.unit, ing.packageQuantity, ing.packagePriceCents,
      formatBRL(ing.packagePriceCents), ing.notes, ing.ownerId, ing.createdAtMs, ing.updatedAtMs,
    ])
  );

  appendCsvSection(
    lines,
    '[KITS_ITENS]',
    [
      'id', 'kit_product_id', 'component_product_id', 'component_product_name_snapshot',
      'component_unit_snapshot', 'quantity', 'owner_id', 'created_at_ms', 'updated_at_ms',
    ],
    kitItems.map((k) => [
      k.id, k.kitProductId, k.componentProductId, k.componentProductNameSnapshot,
      k.componentUnitSnapshot, k.quantity, k.ownerId, k.createdAtMs, k.updatedAtMs,
    ])
  );

  appendCsvSection(
    lines,
    '[HISTORICO_PRECOS_INGREDIENTES]',
    ['id', 'ingredient_id', 'ingredient_name_snapshot', 'unit', 'package_quantity', 'package_price_cents', 'recorded_date', 'notes', 'owner_id', 'created_at_ms'],
    ingredientPriceHistory.map((h) => [
      h.id, h.ingredientId, h.ingredientNameSnapshot, h.unit, h.packageQuantity,
      h.packagePriceCents, h.recordedDate, h.notes, h.ownerId, h.createdAtMs,
    ])
  );

  appendCsvSection(
    lines,
    '[RECEITAS_ITENS]',
    ['id', 'product_id', 'ingredient_id', 'ingredient_name_snapshot', 'quantity', 'unit', 'owner_id', 'created_at_ms', 'updated_at_ms'],
    recipeItems.map((r) => [
      r.id, r.productId, r.ingredientId, r.ingredientNameSnapshot,
      r.quantity, r.unit, r.ownerId, r.createdAtMs, r.updatedAtMs,
    ])
  );
}
