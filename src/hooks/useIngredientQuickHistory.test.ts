import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useIngredientQuickHistory } from '@/src/hooks/useIngredientQuickHistory';
import type { Ingredient } from '@/src/types/ledger';

describe('useIngredientQuickHistory', () => {
  it('abre histórico carregando entradas e salva nova cotação válida', async () => {
    const ing: Ingredient = {
      id: 'i1', ownerId: 'u1', name: 'Manteiga', unit: 'kg', packageQuantity: 1,
      packagePriceCents: 3000, notes: '', createdAtMs: 1, updatedAtMs: 1,
    };
    const onLoadIngredientHistory = vi.fn(async () => undefined);
    const onUpdateIngredient = vi.fn(async () => undefined);
    const onClearPersisted = vi.fn();

    const { result } = renderHook(() =>
      useIngredientQuickHistory({
        todayIso: '2026-06-01',
        ingredientsById: new Map([['i1', ing]]),
        historyByIngredientId: new Map(),
        onLoadIngredientHistory,
        onUpdateIngredient,
        onClearPersisted,
      })
    );

    act(() => result.current.openHistoryModal(ing));
    expect(onLoadIngredientHistory).toHaveBeenCalledWith('i1');
    expect(result.current.historyIngredient?.id).toBe('i1');

    act(() => result.current.setQuickHistoryPriceText('35,00'));
    await act(async () => {
      await result.current.handleSaveQuickHistory({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    });

    expect(onUpdateIngredient).toHaveBeenCalledWith(
      'i1',
      expect.objectContaining({ packagePriceCents: 3500, recordedDate: '2026-06-01' }),
      { forceLogHistory: true }
    );
    expect(onClearPersisted).toHaveBeenCalledTimes(1);
  });
});
