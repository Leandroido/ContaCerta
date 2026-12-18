import { useState } from 'react';

interface UseSalesRowActionsOptions {
  onCancelSale: (saleId: string) => Promise<void>;
  onDeleteSale: (saleId: string) => Promise<void>;
  onDeletePayment: (paymentId: string) => Promise<void>;
}

/**
 * Gerencia confirmações de exclusão/estorno e captura segura de erros nas ações de Vendas e Recebimentos.
 */
export function useSalesRowActions({
  onCancelSale,
  onDeleteSale,
  onDeletePayment,
}: UseSalesRowActionsOptions) {
  const [confirmDeleteSaleId, setConfirmDeleteSaleId] = useState<string | null>(null);
  const [confirmDeletePaymentId, setConfirmDeletePaymentId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function handleSafeDeleteSale(saleId: string) {
    setActionError(null);
    try {
      await onDeleteSale(saleId);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erro ao excluir venda.');
    } finally {
      setConfirmDeleteSaleId(null);
    }
  }

  async function handleSafeCancelSale(saleId: string) {
    setActionError(null);
    try {
      await onCancelSale(saleId);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erro ao cancelar venda.');
    }
  }

  async function handleSafeDeletePayment(paymentId: string) {
    setActionError(null);
    try {
      await onDeletePayment(paymentId);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erro ao estornar pagamento.');
    } finally {
      setConfirmDeletePaymentId(null);
    }
  }

  return {
    confirmDeleteSaleId,
    setConfirmDeleteSaleId,
    confirmDeletePaymentId,
    setConfirmDeletePaymentId,
    actionError,
    setActionError,
    handleSafeDeleteSale,
    handleSafeCancelSale,
    handleSafeDeletePayment,
  };
}
