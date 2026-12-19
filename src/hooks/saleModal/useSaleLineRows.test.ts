import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useSaleLineRows } from '@/src/hooks/saleModal/useSaleLineRows';
import type { Product } from '@/src/types/ledger';

const prodA: Product = {
  id: 'p1',
  ownerId: 'u1',
  name: 'Bolo',
  sku: '',
  category: 'Bolos',
  unit: 'un',
  unitPriceCents: 2500,
  active: true,
  createdAtMs: 1,
  updatedAtMs: 1,
};

const prodB: Product = {
  id: 'p2',
  ownerId: 'u1',
  name: 'Torta',
  sku: '',
  category: 'Tortas',
  unit: 'fatia',
  unitPriceCents: 1200,
  active: true,
  createdAtMs: 2,
  updatedAtMs: 2,
};

describe('useSaleLineRows', () => {
  it('adiciona, seleciona produto, atualiza campos e mantém ao menos uma linha ao remover', () => {
    const { result } = renderHook(() =>
      useSaleLineRows({
        activeProducts: [prodA, prodB],
        mergedProducts: [prodA, prodB],
      })
    );

    const initialKey = result.current.rows[0].key;
    expect(result.current.rows).toHaveLength(1);

    act(() => {
      result.current.removeRow(initialKey);
    });
    expect(result.current.rows).toHaveLength(1);

    act(() => {
      result.current.handleSelectProduct(initialKey, 'p2');
      result.current.updateRowField(initialKey, 'quantityText', '3');
    });
    expect(result.current.rows[0].productId).toBe('p2');
    expect(result.current.rows[0].unitPriceText).toBe('12,00');
    expect(result.current.rows[0].quantityText).toBe('3');

    act(() => {
      result.current.addRow();
    });
    expect(result.current.rows).toHaveLength(2);

    const secondKey = result.current.rows[1].key;
    act(() => {
      result.current.removeRow(secondKey);
    });
    expect(result.current.rows).toHaveLength(1);
  });

  it('substitui primeira linha não editada ao criar produto inline e anexa quando já há edição', () => {
    const { result } = renderHook(() =>
      useSaleLineRows({
        activeProducts: [prodA],
        mergedProducts: [prodA, prodB],
      })
    );

    act(() => {
      result.current.appendCreatedProductRow(prodB);
    });
    expect(result.current.rows).toHaveLength(1);
    expect(result.current.rows[0].productId).toBe('p2');
    expect(result.current.rowsEdited).toBe(true);

    act(() => {
      result.current.appendCreatedProductRow(prodA);
    });
    expect(result.current.rows).toHaveLength(2);

    act(() => {
      result.current.resetRows();
    });
    expect(result.current.rows).toHaveLength(1);
    expect(result.current.rowsEdited).toBe(false);
  });
});
