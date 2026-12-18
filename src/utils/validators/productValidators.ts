/**
 * Validadores e utilitários de nome para cadastro e duplicação de produtos.
 */
import type { ProductInput } from '@/src/types/ledger';
import { BLUEPRINT_LIMITS, isValidKitPricingMode } from '@/src/utils/constants';
import { isValidMeasureUnit } from '@/src/utils/unitConversion';

/** Valida e sanitiza os campos de criação/edição de um produto. */
export function validateProductInput(input: ProductInput): { valid: boolean; errors: string[]; sanitized: ProductInput } {
  const errors: string[] = [];
  const name = input.name.trim().slice(0, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX);
  const sku = input.sku.trim().slice(0, BLUEPRINT_LIMITS.PRODUCT_SKU_MAX);
  const category = (input.category.trim() || 'Geral').slice(0, BLUEPRINT_LIMITS.PRODUCT_CATEGORY_MAX);
  const unit = (input.unit.trim() || 'un').slice(0, BLUEPRINT_LIMITS.PRODUCT_UNIT_MAX);
  const unitPriceCents = Math.round(input.unitPriceCents);

  if (!name) errors.push('Informe o nome do produto.');
  if (!isValidMeasureUnit(unit)) errors.push('Selecione uma unidade de medida válida.');
  if (!Number.isInteger(unitPriceCents) || unitPriceCents < 0 || unitPriceCents > BLUEPRINT_LIMITS.UNIT_PRICE_CENTS_MAX) {
    errors.push('Preço unitário inválido.');
  }

  let costPriceCents: number | undefined;
  if (input.costPriceCents !== undefined) {
    const roundedCost = Math.round(input.costPriceCents);
    if (!Number.isInteger(roundedCost) || roundedCost < 0 || roundedCost > BLUEPRINT_LIMITS.UNIT_PRICE_CENTS_MAX) {
      errors.push('Preço de custo inválido.');
    } else {
      costPriceCents = roundedCost;
    }
  }

  let recipeYield: number | undefined;
  if (input.recipeYield !== undefined) {
    if (!Number.isFinite(input.recipeYield) || input.recipeYield <= 0 || input.recipeYield > BLUEPRINT_LIMITS.SALE_QTY_MAX) {
      errors.push('Rendimento da receita inválido.');
    } else {
      recipeYield = Math.round(input.recipeYield * 10000) / 10000;
    }
  }

  const recipeNotesTrimmed =
    typeof input.recipeNotes === 'string'
      ? input.recipeNotes.trim().slice(0, BLUEPRINT_LIMITS.PRODUCT_RECIPE_NOTES_MAX)
      : '';

  if (input.kitPricingMode !== undefined && !isValidKitPricingMode(input.kitPricingMode)) {
    errors.push('Modo de cálculo de custo do kit inválido.');
  }

  const sanitized: ProductInput = {
    name, sku, category, unit, unitPriceCents, active: Boolean(input.active),
  };
  if (costPriceCents !== undefined) sanitized.costPriceCents = costPriceCents;
  if (recipeYield !== undefined) sanitized.recipeYield = recipeYield;
  if (recipeNotesTrimmed) sanitized.recipeNotes = recipeNotesTrimmed;
  if (typeof input.recipeCompleted === 'boolean') sanitized.recipeCompleted = input.recipeCompleted;
  if (typeof input.isKit === 'boolean') sanitized.isKit = input.isKit;
  if (isValidKitPricingMode(input.kitPricingMode)) sanitized.kitPricingMode = input.kitPricingMode;
  if (typeof input.showInSales === 'boolean') sanitized.showInSales = input.showInSales;

  return { valid: errors.length === 0, errors, sanitized };
}

/** Gera um nome único com sufixo `(cópia)` ao duplicar um produto existente. */
export function buildDuplicateProductName(sourceName: string, existingNames: string[] = []): string {
  const trimmed = sourceName.trim() || 'Produto';
  const base = trimmed.replace(/\s+\(cópia(?:\s+\d+)?\)$/i, '').trim() || trimmed;
  const taken = new Set(existingNames.map((n) => n.trim().toLowerCase()).filter(Boolean));

  const firstSuffix = ' (cópia)';
  const firstCandidate = `${base.slice(0, Math.max(1, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX - firstSuffix.length))}${firstSuffix}`;
  if (!taken.has(firstCandidate.toLowerCase())) {
    return firstCandidate;
  }

  for (let i = 2; i < 1000; i += 1) {
    const suffix = ` (cópia ${i})`;
    const candidate = `${base.slice(0, Math.max(1, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX - suffix.length))}${suffix}`;
    if (!taken.has(candidate.toLowerCase())) {
      return candidate;
    }
  }

  return firstCandidate;
}
