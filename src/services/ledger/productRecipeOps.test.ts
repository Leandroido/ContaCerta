import { describe, expect, it, vi } from 'vitest';
import type { Ingredient } from '@/src/types/ledger';
import { buildRecipeLineOps } from '@/src/services/ledger/productRecipeOps';

let seq = 0;
vi.mock('firebase/firestore', () => ({
  collection: vi.fn((...args: unknown[]) => args),
  doc: vi.fn(() => ({ id: `line-${++seq}` })),
  serverTimestamp: vi.fn(() => 'server-ts'),
}));
vi.mock('@/src/services/firebase', () => ({
  db: { mock: true },
}));

describe('productRecipeOps', () => {
  it('monta operações de criação em lote e itens locais com quantidade arredondada', () => {
    const ing: Ingredient = {
      id: 'ing-1',
      ownerId: 'u1',
      name: 'Farinha de Trigo',
      unit: 'g',
      packageQuantity: 1000,
      packagePriceCents: 800,
      notes: '',
      createdAtMs: 1,
      updatedAtMs: 1,
    };

    const { ops, createdLocalRecipeItems } = buildRecipeLineOps({
      basePath: 'workspaces/w1',
      uid: 'u1',
      productId: 'p1',
      lines: [{ ingredientId: 'ing-1', quantity: 123.456789, unit: 'g' }],
      ingredientsById: new Map([['ing-1', ing]]),
      now: 5000,
    });

    expect(ops).toHaveLength(1);
    expect(ops[0].kind).toBe('set');
    expect(createdLocalRecipeItems).toEqual([
      {
        id: 'line-1',
        ownerId: 'u1',
        productId: 'p1',
        ingredientId: 'ing-1',
        ingredientNameSnapshot: 'Farinha de Trigo',
        quantity: 123.4568,
        unit: 'g',
        createdAtMs: 5000,
        updatedAtMs: 5000,
      },
    ]);
  });
});
