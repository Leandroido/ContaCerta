import { describe, expect, it, vi } from 'vitest';

let seq = 0;
vi.mock('firebase/firestore', () => ({
  collection: (_db: unknown, ...parts: string[]) => ({ path: parts.join('/') }),
  doc: (refOrDb: unknown, ...parts: string[]) =>
    parts.length > 0 ? { id: `id-${++seq}`, path: parts.join('/') } : { id: `auto-${++seq}`, path: String(refOrDb) },
  serverTimestamp: () => 'SERVER_TS',
}));
vi.mock('@/src/services/firebase', () => ({ db: {} }));
vi.mock('@/src/services/ledger/kitCostCascade', () => ({
  applyKitCascadeToMaps: vi.fn(),
}));

import {
  applyIngredientRecalcToCtx,
  buildIngredientCreationPayload,
  buildIngredientHistoryOp,
} from '@/src/services/ledger/ingredients/ingredientPayloadBuilders';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';

describe('ingredientPayloadBuilders', () => {
  it('constrói payload de criação, histórico e aplica cascata nos mapas e emitters', () => {
    const built = buildIngredientCreationPayload(
      'workspaces/w1',
      'u1',
      { name: 'Açúcar', unit: 'kg', packageQuantity: 1, packagePriceCents: 600, notes: '', recordedDate: '2026-01-01' },
      100
    );
    expect(built.ops).toHaveLength(2);
    expect(built.localHistory.notes).toBe('Cadastro inicial');

    const hist = buildIngredientHistoryOp({
      basePath: 'workspaces/w1', uid: 'u1', ingredientId: 'i1', ingredientNameSnapshot: 'Açúcar',
      unit: 'kg', packageQuantity: 1, packagePriceCents: 700, recordedDate: '2026-01-02', notes: 'Compra', now: 200,
    });
    expect(hist.localHistory.packagePriceCents).toBe(700);

    const emitters = { products: vi.fn(), kitItems: vi.fn() };
    const ctx = { maps: { products: new Map() }, emitters } as unknown as LedgerSessionCtx;
    applyIngredientRecalcToCtx(ctx, {
      ops: [],
      updatedProductsLocal: [{ id: 'p1', ownerId: 'u1', name: 'Bolo', sku: '', category: '', unit: 'un', unitPriceCents: 1000, active: true, createdAtMs: 1, updatedAtMs: 2 }],
      kitCascade: { ops: [], updatedKitProducts: [], updatedKitItems: [] },
    });
    expect(ctx.maps.products.has('p1')).toBe(true);
    expect(emitters.products).toHaveBeenCalledTimes(1);
    expect(emitters.kitItems).not.toHaveBeenCalled();
  });
});
