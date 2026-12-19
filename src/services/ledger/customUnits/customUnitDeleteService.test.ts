import { describe, expect, it, vi } from 'vitest';

const deleteDoc = vi.fn(async () => undefined);
vi.mock('firebase/firestore', () => ({
  doc: (_db: unknown, ...parts: string[]) => ({ path: parts.join('/') }),
  deleteDoc: (...args: unknown[]) => deleteDoc(...(args as [])),
}));
vi.mock('@/src/services/firebase', () => ({
  db: {},
  OperationType: { DELETE: 'delete' },
  handleFirestoreError: (err: unknown) => { throw err; },
}));

import { deleteCustomUnitRecord } from '@/src/services/ledger/customUnits/customUnitDeleteService';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import type { CustomUnit, Ingredient, Product, RecipeItem } from '@/src/types/ledger';

describe('customUnitDeleteService', () => {
  it('retorna silenciosamente quando a unidade não existe no mapa', async () => {
    deleteDoc.mockClear();
    const ctx = {
      workspaceId: 'w1',
      maps: {
        customUnits: new Map(),
        products: new Map(),
        ingredients: new Map(),
        recipeItems: new Map(),
      },
      emitters: { customUnits: vi.fn() },
    } as unknown as LedgerSessionCtx;

    await deleteCustomUnitRecord(ctx, 'missing');
    expect(deleteDoc).not.toHaveBeenCalled();
    expect(ctx.emitters.customUnits).not.toHaveBeenCalled();
  });

  it('bloqueia exclusão quando a unidade está em uso em produtos', async () => {
    deleteDoc.mockClear();
    const unit: CustomUnit = { id: 'cu1', ownerId: 'u1', code: 'cx', label: 'Caixa', createdAtMs: 1, updatedAtMs: 1 };
    const ctx = {
      workspaceId: 'w1',
      maps: {
        customUnits: new Map([['cu1', unit]]),
        products: new Map([['p1', { id: 'p1', unit: 'CX' } as Product]]),
        ingredients: new Map(),
        recipeItems: new Map(),
      },
      emitters: { customUnits: vi.fn() },
    } as unknown as LedgerSessionCtx;

    await expect(deleteCustomUnitRecord(ctx, 'cu1')).rejects.toThrow(/em uso/i);
    expect(deleteDoc).not.toHaveBeenCalled();
  });

  it('bloqueia exclusão quando a unidade está em uso em ingredientes, receitas ou conversões', async () => {
    deleteDoc.mockClear();
    const unit: CustomUnit = { id: 'cu1', ownerId: 'u1', code: 'g', label: 'Grama', createdAtMs: 1, updatedAtMs: 1 };
    const other: CustomUnit = {
      id: 'cu2',
      ownerId: 'u1',
      code: 'kg',
      label: 'Quilo',
      conversionBaseUnit: 'G',
      conversionQuantity: 1000,
      createdAtMs: 1,
      updatedAtMs: 1,
    };
    const ctx = {
      workspaceId: 'w1',
      maps: {
        customUnits: new Map([['cu1', unit], ['cu2', other]]),
        products: new Map(),
        ingredients: new Map([['i1', { id: 'i1', unit: 'g' } as Ingredient]]),
        recipeItems: new Map([['r1', { id: 'r1', unit: 'G' } as RecipeItem]]),
      },
      emitters: { customUnits: vi.fn() },
    } as unknown as LedgerSessionCtx;

    await expect(deleteCustomUnitRecord(ctx, 'cu1')).rejects.toThrow(/3 registro\(s\)/i);
    expect(deleteDoc).not.toHaveBeenCalled();
  });

  it('exclui unidade sem vínculos e atualiza mapa e emitter', async () => {
    deleteDoc.mockClear();
    const unit: CustomUnit = { id: 'cu1', ownerId: 'u1', code: 'cx', label: 'Caixa', createdAtMs: 1, updatedAtMs: 1 };
    const ctx = {
      workspaceId: 'w1',
      maps: {
        customUnits: new Map([['cu1', unit]]),
        products: new Map(),
        ingredients: new Map(),
        recipeItems: new Map(),
      },
      emitters: { customUnits: vi.fn() },
    } as unknown as LedgerSessionCtx;

    await deleteCustomUnitRecord(ctx, 'cu1');

    expect(deleteDoc).toHaveBeenCalledTimes(1);
    expect(ctx.maps.customUnits.has('cu1')).toBe(false);
    expect(ctx.emitters.customUnits).toHaveBeenCalledTimes(1);
  });

  it('propaga erro do Firestore ao falhar deleteDoc sem remover do mapa local', async () => {
    deleteDoc.mockRejectedValueOnce(new Error('permission-denied'));
    const unit: CustomUnit = { id: 'cu1', ownerId: 'u1', code: 'cx', label: 'Caixa', createdAtMs: 1, updatedAtMs: 1 };
    const ctx = {
      workspaceId: 'w1',
      maps: {
        customUnits: new Map([['cu1', unit]]),
        products: new Map(),
        ingredients: new Map(),
        recipeItems: new Map(),
      },
      emitters: { customUnits: vi.fn() },
    } as unknown as LedgerSessionCtx;

    await expect(deleteCustomUnitRecord(ctx, 'cu1')).rejects.toThrow('permission-denied');
    expect(ctx.maps.customUnits.has('cu1')).toBe(true);
    expect(ctx.emitters.customUnits).not.toHaveBeenCalled();
  });
});
