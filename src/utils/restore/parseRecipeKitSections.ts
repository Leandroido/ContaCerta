import type { CsvSectionParseContext } from '@/src/types/databaseRestore';
import type { MeasureUnit } from '@/src/types/ledger';
import { BLUEPRINT_LIMITS } from '@/src/utils/constants';
import { getCsvCol, parseCsvNumber, parseCsvPositiveInt } from '@/src/utils/restore/csvRestoreHelpers';
import { isValidMeasureUnit } from '@/src/utils/unitConversion';
import { isValidId } from '@/src/utils/validators';

/** Faz parse das seções RECEITAS_ITENS, KITS_ITENS e HISTORICO_PRECOS_INGREDIENTES do CSV. */
export function parseRecipeKitCsvSection(section: string, ctx: CsvSectionParseContext): boolean {
  const { headers, cells, rowNum, result, warnings } = ctx;
  const col = (name: string, fallbackIdx = -1) => getCsvCol(headers, cells, name, fallbackIdx);

  if (section === 'RECEITAS_ITENS') {
    const id = col('id', 0);
    const productId = col('product_id', 1);
    const ingredientId = col('ingredient_id', 2);
    if (!id || !isValidId(id) || !productId || !ingredientId) {
      warnings.push(`Linha ${rowNum}: item de receita com referências inválidas ignorado.`);
      return true;
    }
    const qty = parseCsvNumber(col('quantity', 4), 1);
    const rawUnit = col('unit', 5);
    const unit: MeasureUnit = isValidMeasureUnit(rawUnit) ? rawUnit : 'un';
    result.recipeItems.push({
      id,
      productId,
      ingredientId,
      ingredientNameSnapshot: col('ingredient_name_snapshot', 3).slice(0, BLUEPRINT_LIMITS.INGREDIENT_NAME_MAX),
      quantity: qty > 0 ? qty : 1,
      unit,
      ownerId: col('owner_id', 6),
      createdAtMs: parseCsvPositiveInt(col('created_at_ms', 7)) || Date.now(),
      updatedAtMs: parseCsvPositiveInt(col('updated_at_ms', 8)) || Date.now(),
    });
    return true;
  }

  if (section === 'KITS_ITENS') {
    const id = col('id', 0);
    const kitProductId = col('kit_product_id', 1);
    const componentProductId = col('component_product_id', 2);
    if (!id || !isValidId(id) || !kitProductId || !componentProductId) {
      warnings.push(`Linha ${rowNum}: item de kit com referências inválidas ignorado.`);
      return true;
    }
    const qty = parseCsvNumber(col('quantity', 5), 1);
    result.kitItems.push({
      id,
      kitProductId,
      componentProductId,
      componentProductNameSnapshot: col('component_product_name_snapshot', 3).slice(0, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX),
      componentUnitSnapshot: col('component_unit_snapshot', 4).slice(0, BLUEPRINT_LIMITS.PRODUCT_UNIT_MAX) || 'un',
      quantity: qty > 0 ? qty : 1,
      ownerId: col('owner_id', 6),
      createdAtMs: parseCsvPositiveInt(col('created_at_ms', 7)) || Date.now(),
      updatedAtMs: parseCsvPositiveInt(col('updated_at_ms', 8)) || Date.now(),
    });
    return true;
  }

  if (section === 'HISTORICO_PRECOS_INGREDIENTES') {
    const id = col('id', 0);
    const ingredientId = col('ingredient_id', 1);
    if (!id || !isValidId(id) || !ingredientId) {
      warnings.push(`Linha ${rowNum}: registro de histórico de preço inválido ignorado.`);
      return true;
    }
    const rawUnit = col('unit', 3);
    const unit: MeasureUnit = isValidMeasureUnit(rawUnit) ? rawUnit : 'un';
    const qty = parseCsvNumber(col('package_quantity', 4), 1);
    const recordedDate = col('recorded_date', 6);
    result.ingredientPriceHistory.push({
      id,
      ingredientId,
      ingredientNameSnapshot: col('ingredient_name_snapshot', 2).slice(0, BLUEPRINT_LIMITS.INGREDIENT_NAME_MAX),
      unit,
      packageQuantity: qty > 0 ? qty : 1,
      packagePriceCents: parseCsvPositiveInt(col('package_price_cents', 5)),
      recordedDate: BLUEPRINT_LIMITS.ISO_DATE_PATTERN.test(recordedDate) ? recordedDate : '2026-01-01',
      notes: col('notes', 7).slice(0, BLUEPRINT_LIMITS.INGREDIENT_NOTES_MAX),
      ownerId: col('owner_id', 8),
      createdAtMs: parseCsvPositiveInt(col('created_at_ms', 9)) || Date.now(),
    });
    return true;
  }

  return false;
}
