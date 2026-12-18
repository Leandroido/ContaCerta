import type { CsvSectionParseContext } from '@/src/types/databaseRestore';
import type { MeasureUnit, Product } from '@/src/types/ledger';
import { BLUEPRINT_LIMITS, isValidKitPricingMode } from '@/src/utils/constants';
import { getCsvCol, parseCsvNumber, parseCsvPositiveInt } from '@/src/utils/restore/csvRestoreHelpers';
import { isValidMeasureUnit } from '@/src/utils/unitConversion';
import { isValidId } from '@/src/utils/validators';

/** Faz parse das seções PRODUTOS e INGREDIENTES do CSV. */
export function parseProductCsvSection(section: string, ctx: CsvSectionParseContext): boolean {
  const { headers, cells, rowNum, result, warnings } = ctx;
  const col = (name: string, fallbackIdx = -1) => getCsvCol(headers, cells, name, fallbackIdx);

  if (section === 'PRODUTOS') {
    const id = col('id', 0);
    const name = col('name', 1).slice(0, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX);
    if (!id || !isValidId(id) || !name) {
      warnings.push(`Linha ${rowNum}: produto com dados essenciais ausentes ignorado.`);
      return true;
    }
    const costRaw = col('cost_price_cents', 7);
    const yieldRaw = col('recipe_yield', 9);
    const recipeYield = yieldRaw !== '' ? parseCsvNumber(yieldRaw) : undefined;
    const recipeNotesRaw = col('recipe_notes', 11);
    const kitModeRaw = col('kit_pricing_mode', 13);

    const product: Product = {
      id,
      name,
      sku: col('sku', 2).slice(0, BLUEPRINT_LIMITS.PRODUCT_SKU_MAX),
      category: col('category', 3).slice(0, BLUEPRINT_LIMITS.PRODUCT_CATEGORY_MAX) || 'Geral',
      unit: col('unit', 4).slice(0, BLUEPRINT_LIMITS.PRODUCT_UNIT_MAX) || 'un',
      unitPriceCents: parseCsvPositiveInt(col('unit_price_cents', 5)),
      active: col('active', 14).toLowerCase() !== 'false',
      showInSales: col('show_in_sales', 15).toLowerCase() !== 'false',
      ownerId: col('owner_id', 16),
      createdAtMs: parseCsvPositiveInt(col('created_at_ms', 17)) || Date.now(),
      updatedAtMs: parseCsvPositiveInt(col('updated_at_ms', 18)) || Date.now(),
    };
    if (costRaw !== '') product.costPriceCents = parseCsvPositiveInt(costRaw);
    if (recipeYield !== undefined && recipeYield > 0) product.recipeYield = recipeYield;
    if (col('recipe_completed', 10) === 'true') product.recipeCompleted = true;
    if (recipeNotesRaw) product.recipeNotes = recipeNotesRaw.slice(0, BLUEPRINT_LIMITS.PRODUCT_RECIPE_NOTES_MAX);
    if (col('is_kit', 12) === 'true') product.isKit = true;
    if (isValidKitPricingMode(kitModeRaw)) product.kitPricingMode = kitModeRaw;

    result.products.push(product);
    return true;
  }

  if (section === 'INGREDIENTES') {
    const id = col('id', 0);
    const name = col('name', 1).slice(0, BLUEPRINT_LIMITS.INGREDIENT_NAME_MAX);
    if (!id || !isValidId(id) || !name) {
      warnings.push(`Linha ${rowNum}: ingrediente inválido ignorado.`);
      return true;
    }
    const rawUnit = col('unit', 2);
    const unit: MeasureUnit = isValidMeasureUnit(rawUnit) ? rawUnit : 'un';
    const qty = parseCsvNumber(col('package_quantity', 3), 1);

    result.ingredients.push({
      id,
      name,
      unit,
      packageQuantity: qty > 0 ? qty : 1,
      packagePriceCents: parseCsvPositiveInt(col('package_price_cents', 4)),
      notes: col('notes', 6).slice(0, BLUEPRINT_LIMITS.INGREDIENT_NOTES_MAX),
      ownerId: col('owner_id', 7),
      createdAtMs: parseCsvPositiveInt(col('created_at_ms', 8)) || Date.now(),
      updatedAtMs: parseCsvPositiveInt(col('updated_at_ms', 9)) || Date.now(),
    });
    return true;
  }

  return false;
}
