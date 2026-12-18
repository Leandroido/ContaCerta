import { describe, expect, it } from 'vitest';
import { createEmptyBackupResult } from '@/src/utils/restore/csvRestoreHelpers';
import { parseRecipeKitCsvSection } from '@/src/utils/restore/parseRecipeKitSections';

describe('parseRecipeKitCsvSection', () => {
  it('faz parse de itens de receita, itens de kit e histórico de preço de ingrediente', () => {
    const warnings: string[] = [];
    const result = createEmptyBackupResult(warnings);

    parseRecipeKitCsvSection('RECEITAS_ITENS', {
      headers: ['id', 'product_id', 'ingredient_id', 'ingredient_name_snapshot', 'quantity', 'unit', 'owner_id', 'created_at_ms', 'updated_at_ms'],
      cells: ['ri_1', 'p_1', 'ing_1', 'Farinha', '200', 'g', 'u_1', '10', '20'],
      rowNum: 2,
      result,
      warnings,
    });
    parseRecipeKitCsvSection('KITS_ITENS', {
      headers: ['id', 'kit_product_id', 'component_product_id', 'component_product_name_snapshot', 'component_unit_snapshot', 'quantity', 'owner_id', 'created_at_ms', 'updated_at_ms'],
      cells: ['ki_1', 'p_kit', 'p_1', 'Brigadeiro', 'un', '10', 'u_1', '10', '20'],
      rowNum: 3,
      result,
      warnings,
    });
    parseRecipeKitCsvSection('HISTORICO_PRECOS_INGREDIENTES', {
      headers: ['id', 'ingredient_id', 'ingredient_name_snapshot', 'unit', 'package_quantity', 'package_price_cents', 'recorded_date', 'notes', 'owner_id', 'created_at_ms'],
      cells: ['ih_1', 'ing_1', 'Farinha', 'kg', '1', '700', '2026-03-01', 'Reajuste', 'u_1', '10'],
      rowNum: 4,
      result,
      warnings,
    });

    expect(result.recipeItems[0]?.quantity).toBe(200);
    expect(result.kitItems[0]?.componentProductId).toBe('p_1');
    expect(result.ingredientPriceHistory[0]?.recordedDate).toBe('2026-03-01');
    expect(warnings).toHaveLength(0);
  });
});
