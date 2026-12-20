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

  it('ignora campos com tipos inválidos, rows vazias e snapshot nulo ao restaurar', () => {
    const makeSetters = () => ({
      setCustomerId: vi.fn(), setCustomerQuery: vi.fn(), setShowNewCustomerForm: vi.fn(),
      setNewCustomerName: vi.fn(), setNewCustomerPhone: vi.fn(), setNewCustomerDocument: vi.fn(),
      setNewCustomerCreditLimitText: vi.fn(), setShowNewProductForm: vi.fn(), setNewProductName: vi.fn(),
      setNewProductUnit: vi.fn(), setNewProductPriceText: vi.fn(), setNewProductCategory: vi.fn(),
      setNewProductSku: vi.fn(), setSaleType: vi.fn(), setCashMethod: vi.fn(),
      setSaleDate: vi.fn(), setDueDate: vi.fn(), setDueDateEdited: vi.fn(),
      setDiscountMode: vi.fn(), setDiscountText: vi.fn(), setNotes: vi.fn(),
      setRowsEdited: vi.fn(), setRows: vi.fn(),
    });

    window.sessionStorage.setItem(
      'sale-draft-invalid',
      JSON.stringify({
        customerId: 123,
        showNewCustomerForm: 'no',
        saleType: 'invalid',
        discountMode: 'invalid',
        rows: [],
      })
    );
    const invalidSetters = makeSetters();
    renderHook(() => useSalePersistence('sale-draft-invalid', true, baseState, invalidSetters));
    expect(invalidSetters.setCustomerId).not.toHaveBeenCalled();
    expect(invalidSetters.setShowNewCustomerForm).not.toHaveBeenCalled();
    expect(invalidSetters.setSaleType).not.toHaveBeenCalled();
    expect(invalidSetters.setDiscountMode).not.toHaveBeenCalled();
    expect(invalidSetters.setRows).not.toHaveBeenCalled();

    window.sessionStorage.setItem(
      'sale-draft-cash',
      JSON.stringify({ ...baseState, saleType: 'cash', discountMode: 'percent' })
    );
    const cashSetters = makeSetters();
    renderHook(() => useSalePersistence('sale-draft-cash', true, baseState, cashSetters));
    expect(cashSetters.setSaleType).toHaveBeenCalledWith('cash');
    expect(cashSetters.setDiscountMode).toHaveBeenCalledWith('percent');

    window.sessionStorage.setItem('sale-draft-null', JSON.stringify(null));
    const nullSetters = makeSetters();
    renderHook(() => useSalePersistence('sale-draft-null', true, baseState, nullSetters));
    expect(nullSetters.setCustomerId).not.toHaveBeenCalled();
  });
});
