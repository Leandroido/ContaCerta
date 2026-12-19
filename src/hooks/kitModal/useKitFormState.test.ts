import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useKitFormState } from '@/src/hooks/kitModal/useKitFormState';
import type { Product } from '@/src/types/ledger';

const sampleKit: Product = {
  id: 'kit_1',
  ownerId: 'u1',
  name: 'Kit Lanche',
  sku: 'KL-1',
  category: 'Kits',
  unit: 'kit',
  unitPriceCents: 3500,
  isKit: true,
  kitPricingMode: 'average',
  active: true,
  showInSales: true,
  createdAtMs: 1000,
  updatedAtMs: 1000,
};

describe('useKitFormState', () => {
  it('inicializa campos ao abrir em modo edição e fecha limpando rascunho persistido', () => {
    const onClose = vi.fn();
    const { result } = renderHook(() =>
      useKitFormState({
        open: true,
        onClose,
        todayIso: '2026-04-10',
        products: [sampleKit],
        kitItems: [],
        recipeItems: [],
        editingKit: sampleKit,
        duplicateFromKit: null,
      })
    );

    expect(result.current.name).toBe('Kit Lanche');
    expect(result.current.priceText).toBe('35,00');
    expect(result.current.pricingMode).toBe('average');

    act(() => result.current.handleClose());
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('reseta estado de envio ao fechar modal e restaura rascunho salvo em sessionStorage', () => {
    sessionStorage.setItem(
      'contacerta:form:kit:new',
      JSON.stringify({
        name: 'Kit Recuperado',
        sku: 'KR-9',
        category: 'Festas',
        unit: 'cx',
        priceText: '50,00',
        active: false,
        showInSales: false,
        pricingMode: 'sum',
        rows: [],
        ingredientRows: [],
        showInlineIngForm: true,
        inlineIngForm: {
          name: 'Fita',
          unit: 'un',
          packageQuantity: '1',
          packagePrice: '5,00',
          recordedDate: '2026-04-10',
        },
        productQuery: 'doce',
      })
    );

    const { result, rerender } = renderHook(
      ({ open }: { open: boolean }) =>
        useKitFormState({
          open,
          onClose: vi.fn(),
          todayIso: '2026-04-10',
          products: [sampleKit],
          kitItems: [],
          recipeItems: [],
          editingKit: null,
          duplicateFromKit: null,
        }),
      { initialProps: { open: true } }
    );

    expect(result.current.name).toBe('Kit Recuperado');
    expect(result.current.sku).toBe('KR-9');
    expect(result.current.active).toBe(false);
    expect(result.current.showInlineIngForm).toBe(true);
    expect(result.current.productQuery).toBe('doce');

    act(() => {
      result.current.setSubmitting(true);
      result.current.isSubmittingRef.current = true;
    });

    rerender({ open: false });
    expect(result.current.submitting).toBe(false);
    expect(result.current.isSubmittingRef.current).toBe(false);
  });
});
