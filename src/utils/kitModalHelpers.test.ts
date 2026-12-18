import { describe, expect, it } from 'vitest';
import type { KitItem, Product, RecipeItem } from '@/src/types/ledger';
import {
  buildKitInitialValues,
  createEmptyKitInlineIngredientForm,
  filterAvailableKitProducts,
  formatKitQtyText,
} from '@/src/utils/kitModalHelpers';

const baseProduct = (overrides: Partial<Product>): Product => ({
  id: 'p1',
  ownerId: 'u1',
  name: 'Pão de Mel',
  sku: 'PM-01',
  category: 'Doces',
  unit: 'un',
  unitPriceCents: 1000,
  active: true,
  showInSales: true,
  createdAtMs: 1000,
  updatedAtMs: 1000,
  ...overrides,
});

describe('kitModalHelpers', () => {
  it('cria formulário inline vazio e formata quantidades com vírgula', () => {
    expect(formatKitQtyText(1.5)).toBe('1,5');
    expect(createEmptyKitInlineIngredientForm('2026-04-10')).toMatchObject({
      unit: 'kg',
      packageQuantityText: '1',
      recordedDate: '2026-04-10',
    });
  });

  it('monta valores iniciais para criação, edição e duplicação de kit', () => {
    const kit = baseProduct({ id: 'kit_1', name: 'Cesta Café', isKit: true, unit: 'kit', unitPriceCents: 5000 });
    const comp = baseProduct({ id: 'p2', name: 'Bolo' });
    const kitItems: KitItem[] = [
      {
        id: 'ki_1',
        ownerId: 'u1',
        kitProductId: 'kit_1',
        componentProductId: 'p2',
        componentProductNameSnapshot: 'Bolo',
        componentUnitSnapshot: 'un',
        quantity: 2,
        createdAtMs: 1,
        updatedAtMs: 1,
      },
    ];
    const recipeItems: RecipeItem[] = [
      {
        id: 'ri_1',
        ownerId: 'u1',
        productId: 'kit_1',
        ingredientId: 'ing_1',
        ingredientNameSnapshot: 'Fita',
        quantity: 0.5,
        unit: 'm',
        createdAtMs: 1,
        updatedAtMs: 1,
      },
    ];

    const empty = buildKitInitialValues({
      editingKit: null,
      duplicateFromKit: null,
      products: [kit, comp],
      kitItems,
      recipeItems,
    });
    expect(empty.category).toBe('Kits');
    expect(empty.rows).toEqual([]);

    const dup = buildKitInitialValues({
      editingKit: null,
      duplicateFromKit: kit,
      products: [kit, comp],
      kitItems,
      recipeItems,
    });
    expect(dup.name).toContain('Cesta Café');
    expect(dup.name).not.toBe('Cesta Café');
    expect(dup.rows).toHaveLength(1);
    expect(dup.rows[0].quantityText).toBe('2');
    expect(dup.ingredientRows[0].quantityText).toBe('0,5');
  });

  it('filtra produtos disponíveis excluindo o próprio kit e inativos não selecionados', () => {
    const kit = baseProduct({ id: 'kit_1', name: 'Kit Festa', isKit: true });
    const active = baseProduct({ id: 'p2', name: 'Coxinha', sku: 'CX-1', category: 'Salgados', active: true });
    const inactiveUnused = baseProduct({ id: 'p3', name: 'Descontinuado', active: false });
    const inactiveSelected = baseProduct({ id: 'p4', name: 'Antigo', active: false });

    const result = filterAvailableKitProducts(
      [kit, active, inactiveUnused, inactiveSelected],
      kit,
      new Set(['p4']),
      ''
    );
    expect(result.map((p) => p.id)).toEqual(['p2', 'p4']);

    const bySku = filterAvailableKitProducts([kit, active, inactiveSelected], kit, new Set(['p4']), 'cx-1');
    expect(bySku.map((p) => p.id)).toEqual(['p2']);
  });
});
