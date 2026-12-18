import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useInlineIngredientDraft } from '@/src/hooks/useInlineIngredientDraft';

describe('useInlineIngredientDraft', () => {
  it('valida quantidade e preço antes de chamar onCreateIngredient', async () => {
    const onCreateIngredient = vi.fn(async () => 'new-ing-1');
    const onCreatedRow = vi.fn();

    const { result } = renderHook(() =>
      useInlineIngredientDraft({
        initialOpen: true,
        purchaseDate: '2026-06-01',
        todayIso: '2026-06-01',
        supplierOrNotes: 'Mercado X',
        onCreateIngredient,
        onCreatedRow,
      })
    );

    await act(async () => {
      await result.current.handleSaveInlineIngredient();
    });
    expect(result.current.newIngError).toBe('Informe o valor pago válido (ex.: 18,90).');
    expect(onCreateIngredient).not.toHaveBeenCalled();

    act(() => {
      result.current.setNewIngName('Açúcar');
      result.current.setNewIngQtyText('2');
      result.current.setNewIngPriceText('18,90');
    });

    await act(async () => {
      await result.current.handleSaveInlineIngredient();
    });

    expect(onCreateIngredient).toHaveBeenCalledWith({
      name: 'Açúcar',
      unit: 'kg',
      packageQuantity: 2,
      packagePriceCents: 1890,
      notes: 'Compra — Mercado X',
      recordedDate: '2026-06-01',
    });
    expect(onCreatedRow).toHaveBeenCalledWith(
      expect.objectContaining({ ingredientId: 'new-ing-1', quantityText: '2', priceText: '18,90' })
    );
    expect(result.current.showNewIng).toBe(false);
  });
});
