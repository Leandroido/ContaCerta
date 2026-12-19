import { useCallback, useEffect, useState } from 'react';
import type { DebtShareFeedback, SharePreviewState, UseCustomerDebtShareOptions } from '@/src/types/debtShare';
import { buildCustomerStatement, getTodayISODate } from '@/src/utils/ledger';
import { shareStatementViaNavigatorOrPreview } from '@/src/utils/share/debtShareActions';
import { copyShareImageOrFallbackText } from '@/src/utils/share/debtShareText';

export type { UseCustomerDebtShareOptions };

/**
 * Hook reutilizável para gerar imagem do extrato individual e compartilhar via WhatsApp
 * nos atalhos rápidos da Visão Geral, na lista de Clientes e na tela de Relatório.
 */
export function useCustomerDebtShare({
  workspaceName, workspaceLogo, workspacePixKey,
  balances, sales, saleItems, payments, paymentMethods = [], onRecordContact,
}: UseCustomerDebtShareOptions) {
  const [sharingCustomerId, setSharingCustomerId] = useState<string | null>(null);
  const [shareModal, setShareModal] = useState<SharePreviewState | null>(null);
  const [copiedImage, setCopiedImage] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<DebtShareFeedback | null>(null);

  useEffect(() => {
    return () => {
      if (shareModal?.previewUrl) URL.revokeObjectURL(shareModal.previewUrl);
    };
  }, [shareModal]);

  const closeShareModal = useCallback(() => {
    setShareModal(null);
    setCopiedImage(false);
  }, []);

  /** Constrói o extrato do cliente e delega o compartilhamento via Web Share ou prévia. */
  const shareCustomerDebt = useCallback(
    async (customerId: string) => {
      if (sharingCustomerId) return;
      const item = balances.find((b) => b.customer.id === customerId);
      if (!item || item.balanceDueCents <= 0) return;

      setActionFeedback(null);
      setSharingCustomerId(customerId);
      const statement = buildCustomerStatement(
        item.customer, sales, saleItems, payments, getTodayISODate(), undefined, paymentMethods
      );

      try {
        const outcome = await shareStatementViaNavigatorOrPreview({
          statement, workspaceName, workspaceLogo, workspacePixKey, onRecordContact,
        });
        if (typeof outcome === 'object') {
          setCopiedImage(false);
          setShareModal(outcome);
        }
      } catch (err) {
        setActionFeedback({
          type: 'error',
          text: err instanceof Error ? err.message : 'Não foi possível gerar a imagem para compartilhamento.',
        });
      } finally {
        setSharingCustomerId(null);
      }
    },
    [sharingCustomerId, balances, sales, saleItems, payments, paymentMethods, workspaceName, workspacePixKey, workspaceLogo, onRecordContact]
  );

  /** Copia a imagem PNG gerada ou o resumo em texto como fallback. */
  const handleCopyModalImage = useCallback(async () => {
    if (!shareModal) return;
    const result = await copyShareImageOrFallbackText(shareModal);
    if (result.copiedImage) {
      setCopiedImage(true);
      setTimeout(() => setCopiedImage(false), 2500);
    } else if (result.feedback) {
      setActionFeedback(result.feedback);
    }
  }, [shareModal]);

  return {
    sharingCustomerId, shareModal, copiedImage, actionFeedback,
    shareCustomerDebt, handleCopyModalImage, closeShareModal, setActionFeedback,
  };
}
