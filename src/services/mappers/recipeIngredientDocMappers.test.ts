import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/src/services/mappers/firestoreBatchHelpers', () => ({
  timestampToMs: () => 1000,
}));

import {
  mapIngredientDoc,
  mapIngredientPriceHistoryDoc,
  mapKitItemDoc,
  mapRecipeItemDoc,
} from '@/src/services/mappers/recipeIngredientDocMappers';

const snap = (id: string, data: Record<string, unknown>) =>
  ({ id, data: () => data }) as unknown as QueryDocumentSnapshot<DocumentData>;

describe('recipeIngredientDocMappers', () => {
  it('mapeia ingredientes, histórico de preços, itens de receita e itens de kit com fallback de unidade', () => {
    expect(mapIngredientDoc(snap('i1', { name: 'Sal', unit: 'kg' })).unit).toBe('kg');
    expect(mapIngredientDoc(snap('i2', { name: 'X', unit: 'unidade invalida' })).unit).toBe('un');
    expect(mapIngredientPriceHistoryDoc(snap('h1', { ingredientId: 'i1', recordedDate: '2026-01-01' })).recordedDate).toBe('2026-01-01');
    expect(mapRecipeItemDoc(snap('r1', { productId: 'p1', ingredientId: 'i1', quantity: 2 })).quantity).toBe(2);
    expect(mapKitItemDoc(snap('k1', { kitProductId: 'pk', componentProductId: 'p1' })).componentUnitSnapshot).toBe('un');
  });
});
