import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useKitInlineIngredient } from '@/src/hooks/kitModal/useKitInlineIngredient';
import type { InlineIngredientDraft, KitIngredientDraftRow } from '@/src/types/kitModalForm';

describe('useKitInlineIngredient', () => {
  it('valida entrada e cadastra novo ingrediente adicionando-o à lista do kit', async () => {
    let form: InlineIngredientDraft = {
      name: 'Fita Cetim',
      unit: 'm',
      packageQuantityText: '10',
      packagePriceText: '',
      notes: '',
      recordedDate: '2026-04-10',
    };
    const setInlineIngForm = vi.fn((updater) => {
      form = typeof updater === 'function' ? updater(form) : updater;
    });
    const setShowInlineIngForm = vi.fn();
    let rows: KitIngredientDraftRow[] = [];
    const setIngredientRows = vi.fn((updater) => {
      rows = typeof updater === 'function' ? updater(rows) : updater;
    });
    const setFormError = vi.fn();
    const onCreateIngredient = vi.fn().mockResolvedValueOnce('ing_new');

    const { result, rerender } = renderHook(
      ({ inlineIngForm }: { inlineIngForm: InlineIngredientDraft }) =>
        useKitInlineIngredient({
          open: true,
          todayIso: '2026-04-10',
          inlineIngForm,
          setInlineIngForm,
          setShowInlineIngForm,
          setIngredientRows,
          setFormError,
          onCreateIngredient,
        }),
      { initialProps: { inlineIngForm: form } }
    );

    await act(async () => {
      await result.current.handleSaveInlineIngredient();
    });
    expect(result.current.inlineIngError).toBe('Informe um preço válido (ex.: 18,90).');
    expect(onCreateIngredient).not.toHaveBeenCalled();

    form = { ...form, packagePriceText: '15,00' };
    rerender({ inlineIngForm: form });

    await act(async () => {
      await result.current.handleSaveInlineIngredient();
    });

    expect(onCreateIngredient).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Fita Cetim',
        unit: 'm',
        packageQuantity: 10,
        packagePriceCents: 1500,
      })
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].ingredientId).toBe('ing_new');
    expect(setShowInlineIngForm).toHaveBeenCalledWith(false);
  });
});
