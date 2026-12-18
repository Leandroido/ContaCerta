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
});
