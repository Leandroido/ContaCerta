import { describe, expect, it, vi } from 'vitest';

vi.mock('firebase/firestore', () => ({
  collection: (_db: unknown, ...parts: string[]) => ({ path: parts.join('/') }),
  doc: (_db: unknown, ...parts: string[]) => ({ id: parts[parts.length - 1] ?? 'new-prod', path: parts.join('/') }),
  deleteField: () => 'DELETE_FIELD',
  serverTimestamp: () => 'SERVER_TS',
}));
vi.mock('@/src/services/firebase', () => ({ db: {} }));

import { prepareProductWithRecipeDraft } from '@/src/services/ledger/products/productRecipePayload';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import type { Ingredient } from '@/src/types/ledger';

describe('productRecipePayload', () => {
  it('calcula custo unitário da receita e monta operação set para novo produto', () => {
    const ing = { id: 'i1', name: 'Farinha', unit: 'kg', packageQuantity: 1, packagePriceCents: 1000 } as Ingredient;
    const ctx = {
      workspaceId: 'w1',
      uid: 'u1',
      maps: {
        products: new Map(),
        ingredients: new Map([['i1', ing]]),
        customUnits: new Map(),
      },
    } as unknown as LedgerSessionCtx;

    const draft = prepareProductWithRecipeDraft(
      ctx,
      {
        product: { name: 'Massa', sku: 'MAS-1', category: 'Base', unit: 'un', unitPriceCents: 2000, active: true },
        recipeItems: [{ ingredientId: 'i1', quantity: 500, unit: 'g' }],
        recipeYield: 2,
      },
      100
    );

    expect(draft.isEditing).toBe(false);
    expect(draft.productOp.kind).toBe('set');
    expect(draft.nextLocalProduct.costPriceCents).toBe(250);
    expect(draft.nextLocalProduct.recipeYield).toBe(2);
  });

  it('monta update para edição, lida com produto sem receita e rejeita entradas inválidas', () => {
    const ing = { id: 'i1', name: 'Farinha', unit: 'kg', packageQuantity: 1, packagePriceCents: 1000 } as Ingredient;
    const ctx = {
      workspaceId: 'w1',
      uid: 'u1',
      maps: {
        products: new Map([
          [
            'p1',
            {
              id: 'p1', ownerId: 'u_orig', name: 'Massa', sku: 'M1', category: 'Base', unit: 'un',
              unitPriceCents: 2000, active: true, showInSales: false, createdAtMs: 50, updatedAtMs: 60,
            },
          ],
        ]),
        ingredients: new Map([['i1', ing]]),
        customUnits: new Map(),
      },
    } as unknown as LedgerSessionCtx;

    const editWithRecipe = prepareProductWithRecipeDraft(
      ctx,
      {
        productId: 'p1',
        product: { name: 'Massa Pro', sku: 'M1', category: 'Base', unit: 'un', unitPriceCents: 2500, active: true },
        recipeItems: [{ ingredientId: 'i1', quantity: 1, unit: 'kg' }],
        recipeYield: 2,
        recipeNotes: 'Descansar 30m',
        recipeCompleted: true,
      },
      200
    );
    expect(editWithRecipe.isEditing).toBe(true);
    expect(editWithRecipe.productOp.kind).toBe('update');
    expect(editWithRecipe.nextLocalProduct.ownerId).toBe('u_orig');
    expect(editWithRecipe.nextLocalProduct.showInSales).toBe(false);
    expect(editWithRecipe.nextLocalProduct.recipeNotes).toBe('Descansar 30m');
    expect(editWithRecipe.nextLocalProduct.recipeCompleted).toBe(true);

    const editNoRecipe = prepareProductWithRecipeDraft(
      ctx,
      {
        productId: 'p1',
        product: { name: 'Simples', sku: 'M1', category: 'Base', unit: 'un', unitPriceCents: 1000, active: true },
        recipeItems: [],
        recipeYield: 1,
      },
      250
    );
    expect(editNoRecipe.productOp.kind).toBe('update');
    expect(editNoRecipe.nextLocalProduct.recipeYield).toBeUndefined();

    expect(() =>
      prepareProductWithRecipeDraft(
        ctx,
        {
          product: { name: '', sku: '', category: 'Base', unit: 'un', unitPriceCents: 100, active: true },
          recipeItems: [],
          recipeYield: 1,
        },
        300
      )
    ).toThrow();

    expect(() =>
      prepareProductWithRecipeDraft(
        ctx,
        {
          product: { name: 'Massa', sku: '', category: 'Base', unit: 'un', unitPriceCents: 100, active: true },
          recipeItems: [{ ingredientId: 'missing', quantity: 1, unit: 'kg' }],
          recipeYield: 1,
        },
        300
      )
    ).toThrow();

    expect(() =>
      prepareProductWithRecipeDraft(
        ctx,
        {
          product: { name: 'Massa', sku: '', category: 'Base', unit: 'un', unitPriceCents: 100, active: true },
          recipeItems: [{ ingredientId: 'i1', quantity: 1, unit: 'l' }],
          recipeYield: 1,
        },
        300
      )
    ).toThrow();
  });
});
