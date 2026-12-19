import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useSalePersistence } from '@/src/hooks/saleModal/useSalePersistence';
import type { SaleModalPersistedState } from '@/src/types/saleModalForm';

const baseState: SaleModalPersistedState = {
  customerId: 'c1',
  customerQuery: 'Ana',
  showNewCustomerForm: false,
  newCustomerName: '',
  newCustomerPhone: '',
  newCustomerDocument: '',
  newCustomerCreditLimitText: '',
  showNewProductForm: false,
  newProductName: '',
  newProductUnit: 'un',
  newProductPriceText: '',
  newProductCategory: 'Geral',
  newProductSku: '',
  saleType: 'credit',
  cashMethod: 'pix',
  saleDate: '2026-12-19',
  dueDate: '2027-01-01',
  dueDateEdited: false,
  discountMode: 'brl',
  discountText: '',
  notes: 'Nota',
  rowsEdited: true,
  rows: [{ key: 'r1', productId: 'p1', quantityText: '2', unitPriceText: '10,00' }],
};

describe('useSalePersistence', () => {
  it('restaura estado salvo em sessionStorage ao montar', () => {
    window.sessionStorage.setItem('sale-draft-test', JSON.stringify(baseState));
    const setters = {
      setCustomerId: vi.fn(),
      setCustomerQuery: vi.fn(),
      setShowNewCustomerForm: vi.fn(),
      setNewCustomerName: vi.fn(),
      setNewCustomerPhone: vi.fn(),
      setNewCustomerDocument: vi.fn(),
      setNewCustomerCreditLimitText: vi.fn(),
      setShowNewProductForm: vi.fn(),
      setNewProductName: vi.fn(),
      setNewProductUnit: vi.fn(),
      setNewProductPriceText: vi.fn(),
      setNewProductCategory: vi.fn(),
      setNewProductSku: vi.fn(),
      setSaleType: vi.fn(),
      setCashMethod: vi.fn(),
      setSaleDate: vi.fn(),
      setDueDate: vi.fn(),
      setDueDateEdited: vi.fn(),
      setDiscountMode: vi.fn(),
      setDiscountText: vi.fn(),
      setNotes: vi.fn(),
      setRowsEdited: vi.fn(),
      setRows: vi.fn(),
    };

    const { result } = renderHook(() => useSalePersistence('sale-draft-test', true, baseState, setters));

    expect(setters.setCustomerId).toHaveBeenCalledWith('c1');
    expect(setters.setNotes).toHaveBeenCalledWith('Nota');
    expect(setters.setRows).toHaveBeenCalledWith(baseState.rows);

    act(() => result.current.clearPersisted());
    expect(window.sessionStorage.getItem('sale-draft-test')).toBeNull();
  });
});
