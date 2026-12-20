import { describe, expect, it } from 'vitest';
import { createEmptyBackupResult } from '@/src/utils/restore/csvRestoreHelpers';
import { parseProductCsvSection } from '@/src/utils/restore/parseProductSections';

describe('parseProductCsvSection', () => {
  it('faz parse de produto com flags de kit/receita e ingrediente', () => {
    const warnings: string[] = [];
    const result = createEmptyBackupResult(warnings);

    parseProductCsvSection('PRODUTOS', {
      headers: [
        'id', 'name', 'sku', 'category', 'unit', 'unit_price_cents', 'unit_price_formatted',
        'cost_price_cents', 'cost_price_formatted', 'recipe_yield', 'recipe_completed',
        'recipe_notes', 'is_kit', 'kit_pricing_mode', 'active', 'show_in_sales', 'owner_id',
        'created_at_ms', 'updated_at_ms',
      ],
      cells: [
        'p_1', 'Kit Festa', 'KIT-1', 'Festas', 'un', '5000', '50,00',
        '2500', '25,00', '2', 'true', 'Obs', 'true', 'sum', 'true', 'false', 'u_1', '10', '20',
      ],
      rowNum: 2,
      result,
      warnings,
    });

    parseProductCsvSection('INGREDIENTES', {
      headers: ['id', 'name', 'unit', 'package_quantity', 'package_price_cents', 'fmt', 'notes', 'owner_id', 'created_at_ms', 'updated_at_ms'],
      cells: ['ing_1', 'Farinha', 'kg', '1', '650', '6,50', 'Tipo 1', 'u_1', '10', '20'],
      rowNum: 3,
      result,
      warnings,
    });

    expect(result.products[0]).toMatchObject({
      id: 'p_1',
      isKit: true,
      recipeCompleted: true,
      kitPricingMode: 'sum',
      showInSales: false,
    });
    expect(result.ingredients[0]).toMatchObject({ id: 'ing_1', name: 'Farinha', packagePriceCents: 650 });
    expect(warnings).toHaveLength(0);
  });

  it('ignora linhas inválidas com aviso, aplica defaults seguros e retorna false para outra seção', () => {
    const warnings: string[] = [];
    const result = createEmptyBackupResult(warnings);

    expect(
      parseProductCsvSection('PRODUTOS', {
        headers: ['id', 'name'],
        cells: ['id inválido!', 'Produto'],
        rowNum: 4,
        result,
        warnings,
      })
    ).toBe(true);

    expect(
      parseProductCsvSection('INGREDIENTES', {
        headers: ['id', 'name'],
        cells: ['ing_bad', ''],
        rowNum: 5,
        result,
        warnings,
      })
    ).toBe(true);

    parseProductCsvSection('PRODUTOS', {
      headers: [
        'id', 'name', 'sku', 'category', 'unit', 'unit_price_cents', 'unit_price_formatted',
        'cost_price_cents', 'cost_price_formatted', 'recipe_yield', 'recipe_completed',
        'recipe_notes', 'is_kit', 'kit_pricing_mode', 'active', 'show_in_sales', 'owner_id',
        'created_at_ms', 'updated_at_ms',
      ],
      cells: ['p_min', 'Bolo Simples', '', '', '', '1000', '', '', '', '0', 'false', '', 'false', 'invalido', 'false', 'true', 'u_1', '', ''],
      rowNum: 6,
      result,
      warnings,
    });

    parseProductCsvSection('INGREDIENTES', {
      headers: ['id', 'name', 'unit', 'package_quantity', 'package_price_cents', 'fmt', 'notes', 'owner_id', 'created_at_ms', 'updated_at_ms'],
      cells: ['ing_min', 'Sal', '', '-2', '300', '', '', 'u_1', '', ''],
      rowNum: 7,
      result,
      warnings,
    });

    expect(
      parseProductCsvSection('CLIENTES', { headers: [], cells: [], rowNum: 8, result, warnings })
    ).toBe(false);

    expect(warnings).toHaveLength(2);
    expect(result.products[0]).toMatchObject({
      id: 'p_min',
      category: 'Geral',
      unit: 'un',
      active: false,
      showInSales: true,
    });
    expect(result.products[0]?.costPriceCents).toBeUndefined();
    expect(result.products[0]?.recipeYield).toBeUndefined();
    expect(result.products[0]?.kitPricingMode).toBeUndefined();
    expect(result.ingredients[0]).toMatchObject({ id: 'ing_min', unit: 'un', packageQuantity: 1 });
  });
});
