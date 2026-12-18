import { useCallback, useEffect, useState } from 'react';
import type { SharePreviewState } from '@/src/hooks/useDebtReportShare';
import {
  formatPhoneForWhatsApp,
  renderStatementToShareBlobs,
} from '@/src/services/reportExportService';
import type {
  CustomerBalanceSummary,
  Payment,
  Sale,
  SaleItem,
  WorkspacePaymentMethod,
} from '@/src/types/ledger';
import {
  buildCustomerStatement,
  buildWhatsAppDebtSummary,
  getTodayISODate,
} from '@/src/utils/ledger';

export interface UseCustomerDebtShareOptions {
  workspaceName: string;
  workspaceLogo: string | null;
  workspacePixKey?: string;
  balances: CustomerBalanceSummary[];
  sales: Sale[];
  saleItems: SaleItem[];
  payments: Payment[];
  paymentMethods?: WorkspacePaymentMethod[];
  onRecordContact?: (customerId: string, contactDate: string, note: string) => Promise<void>;
}

/**
 * Converte o nome do cliente em slug amigável para nomeação do arquivo da imagem.
 */
function getCustomerSlug(name: string): string {
  return (
    name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'cliente'
  );
}

/**
 * Hook reutilizável para gerar imagem do extrato individual e compartilhar via WhatsApp
 * nos atalhos rápidos da Visão Geral, na lista de Clientes e na tela de Relatório.
 * Utiliza o Web Share nativo quando disponível ou exibe modal de cópia e envio direto.
 */
export function useCustomerDebtShare({
  workspaceName,
  workspaceLogo,
  workspacePixKey,
  balances,
  sales,
  saleItems,
  payments,
  paymentMethods = [],
  onRecordContact,
}: UseCustomerDebtShareOptions) {
  const [sharingCustomerId, setSharingCustomerId] = useState<string | null>(null);
  const [shareModal, setShareModal] = useState<SharePreviewState | null>(null);
  const [copiedImage, setCopiedImage] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    return () => {
      if (shareModal?.previewUrl) {
        URL.revokeObjectURL(shareModal.previewUrl);
      }
    };
  }, [shareModal]);

  const closeShareModal = useCallback(() => {
    setShareModal(null);
    setCopiedImage(false);
  }, []);

  /**
   * Constrói o extrato do cliente, renderiza a imagem em alta resolução e aciona o compartilhamento no WhatsApp.
   */
  const shareCustomerDebt = useCallback(
    async (customerId: string) => {
      if (sharingCustomerId) return;
      const item = balances.find((b) => b.customer.id === customerId);
      if (!item || item.balanceDueCents <= 0) return;

      setActionFeedback(null);
      setSharingCustomerId(customerId);

      const statement = buildCustomerStatement(
        item.customer,
        sales,
        saleItems,
        payments,
        getTodayISODate(),
        undefined,
        paymentMethods
      );

      const summaryText = buildWhatsAppDebtSummary(statement, workspaceName, workspacePixKey);
      const filename = `relatorio-${getCustomerSlug(item.customer.name)}.jpg`;

      try {
        const { jpgBlob, pngBlob } = await renderStatementToShareBlobs({
          statement,
          workspaceName,
          workspaceLogo,
          workspacePixKey,
        });
        const jpgFile = new File([jpgBlob], filename, { type: 'image/jpeg' });

        const nav = navigator as Navigator & {
          canShare?: (data?: ShareData) => boolean;
        };

        if (typeof nav.share === 'function' && (!nav.canShare || nav.canShare({ files: [jpgFile] }))) {
          try {
            await nav.share({
              files: [jpgFile],
              title: `Relatório — ${statement.summary.customer.name}`,
              text: summaryText,
            });
            if (onRecordContact) {
              try {
                await onRecordContact(customerId, getTodayISODate(), 'Cobrança WhatsApp');
              } catch {
                // Ignora erro secundário de gravação de contato
              }
            }
            return;
          } catch (shareErr) {
            if (shareErr instanceof Error && shareErr.name === 'AbortError') {
              return;
            }
          }
        }

        if (onRecordContact) {
          try {
            await onRecordContact(customerId, getTodayISODate(), 'Cobrança WhatsApp');
          } catch {
            // Ignora erro secundário de gravação de contato
          }
        }

        const waPhone = formatPhoneForWhatsApp(statement.summary.customer.phone);
        const waUrl = waPhone
          ? `https://wa.me/${waPhone}?text=${encodeURIComponent(summaryText)}`
          : `https://wa.me/?text=${encodeURIComponent(summaryText)}`;

        const previewUrl = URL.createObjectURL(jpgBlob);
        setCopiedImage(false);
        setShareModal({
          previewUrl,
          pngBlob,
          waUrl,
          summaryText,
          customerName: statement.summary.customer.name,
        });
      } catch (err) {
        setActionFeedback({
          type: 'error',
          text: err instanceof Error ? err.message : 'Não foi possível gerar a imagem para compartilhamento.',
        });
      } finally {
        setSharingCustomerId(null);
      }
    },
    [
      sharingCustomerId,
      balances,
      sales,
      saleItems,
      payments,
      paymentMethods,
      workspaceName,
      workspacePixKey,
      workspaceLogo,
      onRecordContact,
    ]
  );

  /**
   * Copia a imagem PNG gerada para a área de transferência ou o texto caso haja restrição do navegador.
   */
  const handleCopyModalImage = useCallback(async () => {
    if (!shareModal) return;
    try {
      if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': shareModal.pngBlob })]);
        setCopiedImage(true);
        setTimeout(() => setCopiedImage(false), 2500);
        return;
      }
    } catch {
      // Fallback para cópia do texto quando permissão de imagem na área de transferência for negada
    }
    try {
      await navigator.clipboard.writeText(shareModal.summaryText);
      setActionFeedback({
        type: 'success',
        text: 'Seu navegador bloqueou a cópia de imagem; copiamos o resumo em texto para colar no WhatsApp.',
      });
    } catch {
      setActionFeedback({
        type: 'error',
        text: 'Não foi possível copiar automaticamente neste navegador.',
      });
    }
  }, [shareModal]);

  return {
    sharingCustomerId,
    shareModal,
    copiedImage,
    actionFeedback,
    shareCustomerDebt,
    handleCopyModalImage,
    closeShareModal,
    setActionFeedback,
  };
}

