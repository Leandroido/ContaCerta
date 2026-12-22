/**
 * Construtor de comandos DML (INSERT INTO) para catálogos auxiliares, insumos, receitas e kits no backup SQL.
 */
import type { WorkspaceBackupPayload } from '@/src/types/databaseBackup';
import { escapeSqlString } from '@/src/utils/backup/backupFormatters';

const sqlInt = (value: number | undefined) => (value !== undefined ? String(Math.round(value)) : 'NULL');
const sqlNum = (value: number | undefined) => (value !== undefined ? String(Number(value)) : 'NULL');
const sqlStr = (value: string | undefined) => (value !== undefined && value !== '' ? escapeSqlString(value) : 'NULL');

/** Anexa comandos INSERT INTO para categorias, unidades, formas de pagamento, ingredientes, receitas, kits e histórico. */
export function appendSqlCatalogInsertStatements(
  lines: string[],
  payload: WorkspaceBackupPayload
): void {
  const {
    categories = [],
    customUnits = [],
    paymentMethods = [],
    ingredients = [],
    recipeItems = [],
    kitItems = [],
    ingredientPriceHistory = [],
  } = payload;

  for (const c of categories) {
    lines.push(`INSERT INTO categories (id, owner_id, name, created_at_ms, updated_at_ms) VALUES (${escapeSqlString(c.id)}, ${escapeSqlString(c.ownerId)}, ${escapeSqlString(c.name)}, ${Math.round(c.createdAtMs)}, ${Math.round(c.updatedAtMs)});`);
  }
  if (categories.length > 0) lines.push('');

  for (const u of customUnits) {
    lines.push(`INSERT INTO custom_units (id, owner_id, code, label, conversion_quantity, conversion_base_unit, created_at_ms, updated_at_ms) VALUES (${escapeSqlString(u.id)}, ${escapeSqlString(u.ownerId)}, ${escapeSqlString(u.code)}, ${escapeSqlString(u.label)}, ${sqlNum(u.conversionQuantity)}, ${sqlStr(u.conversionBaseUnit)}, ${Math.round(u.createdAtMs)}, ${Math.round(u.updatedAtMs)});`);
  }
  if (customUnits.length > 0) lines.push('');

  for (const pm of paymentMethods) {
    lines.push(`INSERT INTO payment_methods (id, owner_id, code, label, active, created_at_ms, updated_at_ms) VALUES (${escapeSqlString(pm.id)}, ${escapeSqlString(pm.ownerId)}, ${escapeSqlString(pm.code)}, ${escapeSqlString(pm.label)}, ${pm.active ? 'TRUE' : 'FALSE'}, ${Math.round(pm.createdAtMs)}, ${Math.round(pm.updatedAtMs)});`);
  }
  if (paymentMethods.length > 0) lines.push('');

  for (const ing of ingredients) {
    lines.push(`INSERT INTO ingredients (id, owner_id, name, unit, package_quantity, package_price_cents, notes, created_at_ms, updated_at_ms) VALUES (${escapeSqlString(ing.id)}, ${escapeSqlString(ing.ownerId)}, ${escapeSqlString(ing.name)}, ${escapeSqlString(ing.unit)}, ${Number(ing.packageQuantity)}, ${Math.round(ing.packagePriceCents)}, ${escapeSqlString(ing.notes)}, ${Math.round(ing.createdAtMs)}, ${Math.round(ing.updatedAtMs)});`);
  }
  if (ingredients.length > 0) lines.push('');

  for (const r of recipeItems) {
    lines.push(`INSERT INTO recipe_items (id, owner_id, product_id, ingredient_id, ingredient_name_snapshot, quantity, unit, created_at_ms, updated_at_ms) VALUES (${escapeSqlString(r.id)}, ${escapeSqlString(r.ownerId)}, ${escapeSqlString(r.productId)}, ${escapeSqlString(r.ingredientId)}, ${escapeSqlString(r.ingredientNameSnapshot)}, ${Number(r.quantity)}, ${escapeSqlString(r.unit)}, ${Math.round(r.createdAtMs)}, ${Math.round(r.updatedAtMs)});`);
  }
  if (recipeItems.length > 0) lines.push('');

  for (const k of kitItems) {
    lines.push(`INSERT INTO kit_items (id, owner_id, kit_product_id, component_product_id, component_product_name_snapshot, component_unit_snapshot, quantity, created_at_ms, updated_at_ms) VALUES (${escapeSqlString(k.id)}, ${escapeSqlString(k.ownerId)}, ${escapeSqlString(k.kitProductId)}, ${escapeSqlString(k.componentProductId)}, ${escapeSqlString(k.componentProductNameSnapshot)}, ${escapeSqlString(k.componentUnitSnapshot)}, ${Number(k.quantity)}, ${Math.round(k.createdAtMs)}, ${Math.round(k.updatedAtMs)});`);
  }
  if (kitItems.length > 0) lines.push('');

  for (const h of ingredientPriceHistory) {
    lines.push(`INSERT INTO ingredient_price_history (id, owner_id, ingredient_id, ingredient_name_snapshot, unit, package_quantity, package_price_cents, recorded_date, notes, created_at_ms) VALUES (${escapeSqlString(h.id)}, ${escapeSqlString(h.ownerId)}, ${escapeSqlString(h.ingredientId)}, ${escapeSqlString(h.ingredientNameSnapshot)}, ${escapeSqlString(h.unit)}, ${Number(h.packageQuantity)}, ${sqlInt(h.packagePriceCents)}, ${escapeSqlString(h.recordedDate)}, ${escapeSqlString(h.notes)}, ${Math.round(h.createdAtMs)});`);
  }
  if (ingredientPriceHistory.length > 0) lines.push('');
}
