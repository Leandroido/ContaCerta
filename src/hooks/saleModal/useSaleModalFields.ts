/**
 * Gerencia tipo de venda, método à vista, datas, desconto e observações do modal de venda.
 */
import { useState } from 'react';
import type { PaymentMethod, Sale } from '@/src/types/ledger';
import {
  BLUEPRINT_LIMITS,
  centsToInputString,
  getFirstDayOfNextMonthISO,
  getTodayISODate,
} from '@/src/utils/ledger';

export function useSaleModalFields(opts: {
  editingSale?: Sale | null;
  defaultCashMethod: PaymentMethod;
}) {
  const today = getTodayISODate();
  const [saleType, setSaleType] = useState<'credit' | 'cash'>('credit');
  const [cashMethod, setCashMethod] = useState<PaymentMethod>(opts.defaultCashMethod);
  const [saleDate, setSaleDate] = useState(opts.editingSale?.saleDate || today);
  const [dueDate, setDueDate] = useState(opts.editingSale?.dueDate || getFirstDayOfNextMonthISO(today));
  const [dueDateEdited, setDueDateEdited] = useState(Boolean(opts.editingSale));
  const [discountMode, setDiscountMode] = useState<'brl' | 'percent'>('brl');
  const [discountText, setDiscountText] = useState(
    opts.editingSale?.discountCents && opts.editingSale.discountCents > 0
      ? centsToInputString(opts.editingSale.discountCents)
      : ''
  );
  const [notes, setNotes] = useState(opts.editingSale?.notes || '');

  function handleSaleDateChange(nextSaleDate: string) {
    setSaleDate(nextSaleDate);
    if (!dueDateEdited && BLUEPRINT_LIMITS.ISO_DATE_PATTERN.test(nextSaleDate)) {
      setDueDate(getFirstDayOfNextMonthISO(nextSaleDate));
    }
  }

  function handleDueDateChange(nextDueDate: string) {
    setDueDate(nextDueDate);
    setDueDateEdited(true);
  }

  function resetFieldsForNextSale() {
    setDiscountText('');
    setDiscountMode('brl');
    setNotes('');
  }

  return {
    saleType,
    setSaleType,
    cashMethod,
    setCashMethod,
    saleDate,
    setSaleDate,
    handleSaleDateChange,
    dueDate,
    setDueDate,
    dueDateEdited,
    setDueDateEdited,
    handleDueDateChange,
    discountMode,
    setDiscountMode,
    discountText,
    setDiscountText,
    notes,
    setNotes,
    resetFieldsForNextSale,
  };
}
