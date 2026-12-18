/**
 * Orquestra submissão (novo lançamento, contínuo ou edição) e exclusão de venda no modal.
 */
import React, { useState } from 'react';
import type {
  CustomerBalanceSummary,
  PaymentMethod,
  Sale,
  SaleInput,
  SaleLineDraft,
  WorkspacePaymentMethod,
} from '@/src/types/ledger';
import { formatBRL, getPaymentMethodLabel } from '@/src/utils/ledger';

export function useSaleSubmission(opts: {
  isEditing: boolean;
  editingSale?: Sale | null;
  customerId: string;
  selectedSummary: CustomerBalanceSummary | null;
  hasInvalidUnitPrice: boolean;
  discountInvalid: boolean;
  discountMode: 'brl' | 'percent';
  saleDate: string;
  dueDate: string;
  isCashSale: boolean;
  cashMethod: PaymentMethod;
  parsedDiscountCents: number;
  notes: string;
  computedItems: SaleLineDraft[];
  totalCents: number;
  paymentMethods: WorkspacePaymentMethod[];
  error: string | null;
  setError: (msg: string | null) => void;
  consecutiveSuccess: string | null;
  setConsecutiveSuccess: (msg: string | null) => void;
  onCreateSale: (input: SaleInput) => Promise<string>;
  onUpdateSale?: (saleId: string, input: SaleInput) => Promise<void>;
  onDeleteSale?: (saleId: string) => Promise<void>;
  onSaleCustomerUsed?: (customerId: string) => void;
  onClearPersisted: () => void;
  onClose: () => void;
  onMissingCustomer: () => void;
  onResetAfterConsecutiveSale: () => void;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function submitSale(keepOpenForSameCustomer: boolean) {
    opts.setError(null);
    opts.setConsecutiveSuccess(null);

    if (!opts.customerId || !opts.selectedSummary) {
      opts.setError('Busque e selecione um cliente da lista (ou cadastre um novo) antes de salvar a venda.');
      opts.onMissingCustomer();
      return;
    }
    if (opts.hasInvalidUnitPrice) {
      opts.setError('Informe um preço unitário válido para todos os itens selecionados.');
      return;
    }
    if (opts.discountInvalid) {
      opts.setError(
        opts.discountMode === 'percent'
          ? 'Informe um percentual de desconto válido entre 0% e 100%.'
          : 'Informe um valor de desconto válido (ex.: 10,00).'
      );
      return;
    }

    setSubmitting(true);
    try {
      const payload: SaleInput = {
        customerId: opts.selectedSummary.customer.id,
        saleDate: opts.saleDate,
        dueDate: opts.isCashSale ? opts.saleDate : opts.dueDate,
        discountCents: opts.parsedDiscountCents,
        notes: opts.notes,
        items: opts.computedItems,
        cashPayment: opts.isCashSale ? { method: opts.cashMethod } : undefined,
      };
      if (opts.editingSale && opts.onUpdateSale) {
        await opts.onUpdateSale(opts.editingSale.id, payload);
        opts.onClearPersisted();
        opts.onSaleCustomerUsed?.(opts.selectedSummary.customer.id);
        opts.onClose();
        return;
      }

      await opts.onCreateSale(payload);
      opts.onClearPersisted();
      opts.onSaleCustomerUsed?.(opts.selectedSummary.customer.id);
      if (keepOpenForSameCustomer) {
        opts.onResetAfterConsecutiveSale();
        opts.setConsecutiveSuccess(
          opts.isCashSale
            ? `Venda à vista de ${formatBRL(opts.totalCents)} (${getPaymentMethodLabel(opts.cashMethod, opts.paymentMethods)}) registrada e baixada para ${opts.selectedSummary.customer.name}. Lance a próxima abaixo.`
            : `Venda de ${formatBRL(opts.totalCents)} registrada para ${opts.selectedSummary.customer.name}. Lance a próxima abaixo.`
        );
      } else {
        opts.onClose();
      }
    } catch (err) {
      opts.setError(err instanceof Error ? err.message : opts.isEditing ? 'Erro ao atualizar venda.' : opts.isCashSale ? 'Erro ao registrar venda à vista.' : 'Erro ao registrar venda a prazo.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) { e.preventDefault(); await submitSale(false); }
  async function handleDelete() {
    if (!opts.editingSale || !opts.onDeleteSale) return;
    opts.setError(null);
    setSubmitting(true);
    try { await opts.onDeleteSale(opts.editingSale.id); opts.onClearPersisted(); opts.onClose(); }
    catch (err) { opts.setError(err instanceof Error ? err.message : 'Erro ao excluir venda.'); setSubmitting(false); }
  }

  return { submitting, confirmDelete, setConfirmDelete, error: opts.error, setError: opts.setError, consecutiveSuccess: opts.consecutiveSuccess, submitSale, handleSubmit, handleDelete };
}
