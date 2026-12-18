/**
 * Persiste e restaura o rascunho completo do modal de venda em `sessionStorage` via `usePersistOnHide`.
 */
import { useCallback, useMemo } from 'react';
import { usePersistOnHide } from '@/src/hooks/usePersistOnHide';
import type { PaymentMethod } from '@/src/types/ledger';
import type { SaleDraftRow, SaleModalPersistedState } from '@/src/types/saleModalForm';

interface SalePersistenceSetters {
  setCustomerId: (v: string) => void;
  setCustomerQuery: (v: string) => void;
  setShowNewCustomerForm: (v: boolean) => void;
  setNewCustomerName: (v: string) => void;
  setNewCustomerPhone: (v: string) => void;
  setNewCustomerDocument: (v: string) => void;
  setNewCustomerCreditLimitText: (v: string) => void;
  setShowNewProductForm: (v: boolean) => void;
  setNewProductName: (v: string) => void;
  setNewProductUnit: (v: string) => void;
  setNewProductPriceText: (v: string) => void;
  setNewProductCategory: (v: string) => void;
  setNewProductSku: (v: string) => void;
  setSaleType: (v: 'credit' | 'cash') => void;
  setCashMethod: (v: PaymentMethod) => void;
  setSaleDate: (v: string) => void;
  setDueDate: (v: string) => void;
  setDueDateEdited: (v: boolean) => void;
  setDiscountMode: (v: 'brl' | 'percent') => void;
  setDiscountText: (v: string) => void;
  setNotes: (v: string) => void;
  setRowsEdited: (v: boolean) => void;
  setRows: (v: SaleDraftRow[]) => void;
}

export function useSalePersistence(
  storageKey: string,
  enabled: boolean,
  state: SaleModalPersistedState,
  setters: SalePersistenceSetters
) {
  const persistedState = useMemo(() => state, [
    state.customerId, state.customerQuery, state.showNewCustomerForm,
    state.newCustomerName, state.newCustomerPhone, state.newCustomerDocument,
    state.newCustomerCreditLimitText, state.showNewProductForm, state.newProductName,
    state.newProductUnit, state.newProductPriceText, state.newProductCategory,
    state.newProductSku, state.saleType, state.cashMethod, state.saleDate,
    state.dueDate, state.dueDateEdited, state.discountMode, state.discountText,
    state.notes, state.rowsEdited, state.rows,
  ]);

  const restoreSaleState = useCallback((saved: SaleModalPersistedState) => {
    if (!saved || typeof saved !== 'object') return;
    if (typeof saved.customerId === 'string') setters.setCustomerId(saved.customerId);
    if (typeof saved.customerQuery === 'string') setters.setCustomerQuery(saved.customerQuery);
    if (typeof saved.showNewCustomerForm === 'boolean') setters.setShowNewCustomerForm(saved.showNewCustomerForm);
    if (typeof saved.newCustomerName === 'string') setters.setNewCustomerName(saved.newCustomerName);
    if (typeof saved.newCustomerPhone === 'string') setters.setNewCustomerPhone(saved.newCustomerPhone);
    if (typeof saved.newCustomerDocument === 'string') setters.setNewCustomerDocument(saved.newCustomerDocument);
    if (typeof saved.newCustomerCreditLimitText === 'string') setters.setNewCustomerCreditLimitText(saved.newCustomerCreditLimitText);
    if (typeof saved.showNewProductForm === 'boolean') setters.setShowNewProductForm(saved.showNewProductForm);
    if (typeof saved.newProductName === 'string') setters.setNewProductName(saved.newProductName);
    if (typeof saved.newProductUnit === 'string') setters.setNewProductUnit(saved.newProductUnit);
    if (typeof saved.newProductPriceText === 'string') setters.setNewProductPriceText(saved.newProductPriceText);
    if (typeof saved.newProductCategory === 'string') setters.setNewProductCategory(saved.newProductCategory);
    if (typeof saved.newProductSku === 'string') setters.setNewProductSku(saved.newProductSku);
    if (saved.saleType === 'credit' || saved.saleType === 'cash') setters.setSaleType(saved.saleType);
    if (typeof saved.cashMethod === 'string') setters.setCashMethod(saved.cashMethod);
    if (typeof saved.saleDate === 'string') setters.setSaleDate(saved.saleDate);
    if (typeof saved.dueDate === 'string') setters.setDueDate(saved.dueDate);
    if (typeof saved.dueDateEdited === 'boolean') setters.setDueDateEdited(saved.dueDateEdited);
    if (saved.discountMode === 'brl' || saved.discountMode === 'percent') setters.setDiscountMode(saved.discountMode);
    if (typeof saved.discountText === 'string') setters.setDiscountText(saved.discountText);
    if (typeof saved.notes === 'string') setters.setNotes(saved.notes);
    if (typeof saved.rowsEdited === 'boolean') setters.setRowsEdited(saved.rowsEdited);
    if (Array.isArray(saved.rows) && saved.rows.length > 0) setters.setRows(saved.rows);
  }, []);

  return usePersistOnHide(storageKey, persistedState, restoreSaleState, { enabled });
}
