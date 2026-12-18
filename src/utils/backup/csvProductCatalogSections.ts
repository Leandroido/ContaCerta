/**
 * Construtores das seções CSV de empresa, produtos, categorias, unidades e formas de pagamento.
 */
import type { WorkspaceBackupPayload } from '@/src/types/databaseBackup';
import { appendCsvSection } from '@/src/utils/backup/backupFormatters';
import { formatBRL } from '@/src/utils/formatters';

/** Escreve no buffer CSV os blocos principais do catálogo comercial e da empresa. */
export function appendCsvProductCatalogSections(
  lines: string[],
  payload: WorkspaceBackupPayload
): void {
  const { workspace, products, categories = [], customUnits = [], paymentMethods = [] } = payload;

  appendCsvSection(
    lines,
    '[EMPRESA]',
    ['id', 'owner_id', 'name', 'pix_key', 'created_at_ms', 'updated_at_ms'],
    workspace
      ? [[workspace.id, workspace.ownerId, workspace.name, workspace.pixKey ?? '', workspace.createdAtMs, workspace.updatedAtMs]]
      : [],
    true
  );

  appendCsvSection(
    lines,
    '[PRODUTOS]',
    [
      'id', 'name', 'sku', 'category', 'unit', 'unit_price_cents', 'unit_price_brl',
      'cost_price_cents', 'cost_price_brl', 'recipe_yield', 'recipe_completed', 'recipe_notes',
      'is_kit', 'kit_pricing_mode', 'active', 'show_in_sales', 'owner_id', 'created_at_ms', 'updated_at_ms',
    ],
    products.map((p) => [
      p.id, p.name, p.sku, p.category, p.unit, p.unitPriceCents, formatBRL(p.unitPriceCents),
      p.costPriceCents ?? '', p.costPriceCents !== undefined ? formatBRL(p.costPriceCents) : '',
      p.recipeYield ?? '', p.recipeCompleted !== undefined ? (p.recipeCompleted ? 'true' : 'false') : '',
      p.recipeNotes ?? '', p.isKit ? 'true' : 'false', p.kitPricingMode ?? '',
      p.active ? 'true' : 'false', p.showInSales !== false ? 'true' : 'false',
      p.ownerId, p.createdAtMs, p.updatedAtMs,
    ]),
    true
  );

  appendCsvSection(
    lines,
    '[CATEGORIAS]',
    ['id', 'name', 'owner_id', 'created_at_ms', 'updated_at_ms'],
    categories.map((cat) => [cat.id, cat.name, cat.ownerId, cat.createdAtMs, cat.updatedAtMs])
  );

  appendCsvSection(
    lines,
    '[UNIDADES_PERSONALIZADAS]',
    ['id', 'code', 'label', 'conversion_quantity', 'conversion_base_unit', 'owner_id', 'created_at_ms', 'updated_at_ms'],
    customUnits.map((u) => [
      u.id, u.code, u.label, u.conversionQuantity ?? '', u.conversionBaseUnit ?? '',
      u.ownerId, u.createdAtMs, u.updatedAtMs,
    ])
  );

  appendCsvSection(
    lines,
    '[FORMAS_PAGAMENTO]',
    ['id', 'code', 'label', 'active', 'owner_id', 'created_at_ms', 'updated_at_ms'],
    paymentMethods.map((pm) => [
      pm.id, pm.code, pm.label, pm.active ? 'true' : 'false', pm.ownerId, pm.createdAtMs, pm.updatedAtMs,
    ])
  );
}
