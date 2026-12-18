import { describe, expect, it, vi } from 'vitest';

let seq = 0;
const commitChunkedOps = vi.fn(async () => undefined);
vi.mock('firebase/firestore', () => ({
  collection: (_db: unknown, ...parts: string[]) => ({ path: parts.join('/') }),
  doc: () => ({ id: `doc-${++seq}` }),
  serverTimestamp: () => 'SERVER_TS',
}));
vi.mock('@/src/services/firebase', () => ({
  db: {},
  OperationType: { CREATE: 'create' },
  handleFirestoreError: (err: unknown) => { throw err; },
}));
vi.mock('@/src/services/firestoreMappers', () => ({
  commitChunkedOps: () => commitChunkedOps(),
}));

import {
  createIngredientRecord,
  createIngredientsBatchRecords,
} from '@/src/services/ledger/ingredients/ingredientCreateService';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';

function makeCtx() {
  return {
    workspaceId: 'w1',
    uid: 'u1',
    maps: { ingredients: new Map(), ingredientPriceHistory: new Map() },
    emitters: { ingredients: vi.fn(), ingredientPriceHistory: vi.fn() },
  } as unknown as LedgerSessionCtx;
}

describe('ingredientCreateService', () => {
  it('cria ingrediente único e lote de ingredientes atualizando mapas e emitters', async () => {
    const ctx = makeCtx();
    const id = await createIngredientRecord(ctx, {
      name: 'Farinha', unit: 'kg', packageQuantity: 1, packagePriceCents: 800, notes: '',
    });
    expect(ctx.maps.ingredients.has(id)).toBe(true);
    expect(ctx.maps.ingredientPriceHistory.size).toBe(1);

    const ids = await createIngredientsBatchRecords(ctx, [
      { name: 'Sal', unit: 'kg', packageQuantity: 1, packagePriceCents: 300, notes: '' },
    ]);
    expect(ids).toHaveLength(1);
    expect(commitChunkedOps).toHaveBeenCalledTimes(2);
    await expect(createIngredientsBatchRecords(ctx, [])).rejects.toThrow(/pelo menos um ingrediente/i);
  });
});
