/**
 * Compõe seleção de cliente, cadastros inline, linhas, totais, persistência e envio do modal de venda.
 */
import { useMemo, useState } from 'react';
import { useSaleCatalogOptions } from '@/src/hooks/saleModal/useSaleCatalogOptions';
import { useSaleCustomerSelection } from '@/src/hooks/saleModal/useSaleCustomerSelection';
import { useSaleInlineCustomer } from '@/src/hooks/saleModal/useSaleInlineCustomer';
import { useSaleInlineProduct } from '@/src/hooks/saleModal/useSaleInlineProduct';
import { useSaleLineRows } from '@/src/hooks/saleModal/useSaleLineRows';
import { useSaleModalFields } from '@/src/hooks/saleModal/useSaleModalFields';
import { useSalePersistence } from '@/src/hooks/saleModal/useSalePersistence';
import { useSaleSubmission } from '@/src/hooks/saleModal/useSaleSubmission';
import type { SaleDraftRow, UseSaleModalFormOptions } from '@/src/types/saleModalForm';
import { computeSaleModalTotals } from '@/src/utils/saleModalCalculations';

export type { SaleDraftRow, UseSaleModalFormOptions };

export function useSaleModalForm(opts: UseSaleModalFormOptions) {
  const {
    open, onClose, balances, products, categories = [], customUnits = [], paymentMethods = [],
    initialCustomerId, lastCustomerId, editingSale, editingSaleItems,
    onCreateSale, onUpdateSale, onDeleteSale, onCreateCustomer, onCreateProduct, onSaleCustomerUsed,
  } = opts;
  const isEditing = Boolean(editingSale);
  const [error, setError] = useState<string | null>(null);
  const [consecutiveSuccess, setConsecutiveSuccess] = useState<string | null>(null);

  const catalog = useSaleCatalogOptions({ balances, products, categories, customUnits, paymentMethods });
  const fields = useSaleModalFields({ editingSale, defaultCashMethod: catalog.defaultCashMethod });
  const lineRows = useSaleLineRows({
    editingSale, editingSaleItems, activeProducts: catalog.activeProducts, mergedProducts: catalog.mergedProducts,
  });
  const customer = useSaleCustomerSelection({
    open, isEditing, mergedBalances: catalog.mergedBalances,
    initialSelectedId: editingSale?.customerId || initialCustomerId || '',
    lastCustomerId, onClearError: () => setError(null),
  });
  const inlineCustomer = useSaleInlineCustomer({
    onCreateCustomer, selectedSummary: customer.selectedSummary, customerQuery: customer.customerQuery,
    onCloseDropdown: () => customer.setCustomerDropdownOpen(false),
    onFocusCustomerInput: () => customer.customerInputRef.current?.focus(),
    onCustomerCreated: (summary) => {
      catalog.setCreatedCustomers((prev) => [...prev, summary]);
      customer.selectCustomer(summary);
    },
    onSuccessMessage: setConsecutiveSuccess,
  });
  const inlineProduct = useSaleInlineProduct({
    onCreateProduct, onSuccessMessage: setConsecutiveSuccess,
    onProductCreated: (product) => {
      catalog.setCreatedProducts((prev) => [...prev, product]);
      lineRows.appendCreatedProductRow(product);
      setError(null);
    },
  });
  const { clearPersisted } = useSalePersistence(
    `contacerta:form:sale:${editingSale?.id ?? 'new'}`, open,
    {
      customerId: customer.customerId, customerQuery: customer.customerQuery,
      showNewCustomerForm: inlineCustomer.showNewCustomerForm, newCustomerName: inlineCustomer.newCustomerName,
      newCustomerPhone: inlineCustomer.newCustomerPhone, newCustomerDocument: inlineCustomer.newCustomerDocument,
      newCustomerCreditLimitText: inlineCustomer.newCustomerCreditLimitText,
      showNewProductForm: inlineProduct.showNewProductForm, newProductName: inlineProduct.newProductName,
      newProductUnit: inlineProduct.newProductUnit, newProductPriceText: inlineProduct.newProductPriceText,
      newProductCategory: inlineProduct.newProductCategory, newProductSku: inlineProduct.newProductSku,
      saleType: fields.saleType, cashMethod: fields.cashMethod, saleDate: fields.saleDate,
      dueDate: fields.dueDate, dueDateEdited: fields.dueDateEdited, discountMode: fields.discountMode,
      discountText: fields.discountText, notes: fields.notes, rowsEdited: lineRows.rowsEdited, rows: lineRows.rows,
    },
    {
      setCustomerId: customer.setCustomerId, setCustomerQuery: customer.setCustomerQuery,
      setShowNewCustomerForm: inlineCustomer.setShowNewCustomerForm, setNewCustomerName: inlineCustomer.setNewCustomerName,
      setNewCustomerPhone: inlineCustomer.setNewCustomerPhone, setNewCustomerDocument: inlineCustomer.setNewCustomerDocument,
      setNewCustomerCreditLimitText: inlineCustomer.setNewCustomerCreditLimitText,
      setShowNewProductForm: inlineProduct.setShowNewProductForm, setNewProductName: inlineProduct.setNewProductName,
      setNewProductUnit: inlineProduct.setNewProductUnit, setNewProductPriceText: inlineProduct.setNewProductPriceText,
      setNewProductCategory: inlineProduct.setNewProductCategory, setNewProductSku: inlineProduct.setNewProductSku,
      setSaleType: fields.setSaleType, setCashMethod: fields.setCashMethod, setSaleDate: fields.setSaleDate,
      setDueDate: fields.setDueDate, setDueDateEdited: fields.setDueDateEdited,
      setDiscountMode: fields.setDiscountMode, setDiscountText: fields.setDiscountText,
      setNotes: fields.setNotes, setRowsEdited: lineRows.setRowsEdited, setRows: lineRows.setRows,
    }
  );
  const isCashSale = !isEditing && fields.saleType === 'cash';
  const totals = useMemo(
    () =>
      computeSaleModalTotals({
        rows: lineRows.rows, mergedProducts: catalog.mergedProducts, discountMode: fields.discountMode,
        discountText: fields.discountText, editingSale, editingSaleItems,
        customerId: customer.customerId, selectedSummary: customer.selectedSummary, isCashSale,
      }),
    [
      lineRows.rows, catalog.mergedProducts, fields.discountMode, fields.discountText,
      editingSale, editingSaleItems, customer.customerId, customer.selectedSummary, isCashSale,
    ]
  );
  const submission = useSaleSubmission({
    isEditing, editingSale, customerId: customer.customerId, selectedSummary: customer.selectedSummary,
    hasInvalidUnitPrice: totals.hasInvalidUnitPrice, discountInvalid: totals.discountInvalid,
    discountMode: fields.discountMode, saleDate: fields.saleDate, dueDate: fields.dueDate,
    isCashSale, cashMethod: fields.cashMethod, parsedDiscountCents: totals.parsedDiscountCents,
    notes: fields.notes, computedItems: totals.computedItems, totalCents: totals.totalCents,
    paymentMethods, onCreateSale, onUpdateSale, onDeleteSale, onSaleCustomerUsed,
    onClearPersisted: clearPersisted, onClose, error, setError, consecutiveSuccess, setConsecutiveSuccess,
    onMissingCustomer: () => { customer.setCustomerDropdownOpen(true); customer.customerInputRef.current?.focus(); },
    onResetAfterConsecutiveSale: () => { lineRows.resetRows(); fields.resetFieldsForNextSale(); },
  });

  return {
    isEditing, ...catalog, selectableProducts: catalog.activeProducts, ...customer,
    selectCustomer: (s: Parameters<typeof customer.selectCustomer>[0]) => {
      customer.selectCustomer(s); inlineCustomer.setShowNewCustomerForm(false);
    },
    ...inlineCustomer, ...inlineProduct, ...fields, ...lineRows, ...totals, isCashSale, ...submission,
    handleClose: () => { clearPersisted(); onClose(); },
  };
}
