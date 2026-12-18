import { useEffect, useMemo, useState } from 'react';
import {
  formatPhoneForWhatsApp,
  renderStatementToShareBlobs,
  triggerBlobDownload,
} from '@/src/services/reportExportService';
import {
  buildCustomerStatement,
  buildStatementCsv,
  buildWhatsAppDebtSummary,
  getReceivableSales,
  getTodayISODate,
} from '@/src/utils/ledger';
import type {
  CustomerBalanceSummary,
  Payment,
  Sale,
  SaleItem,
  WorkspacePaymentMethod,
} from '@/src/types/ledger';

export interface SharePreviewState {
  previewUrl: string;
  pngBlob: Blob;
  waUrl: string;
  summaryText: string;
  customerName: string;
}

interface UseDebtReportShareOptions {
  workspaceName: string;
  workspaceLogo: string | null;
  workspacePixKey?: string;
  balances: CustomerBalanceSummary[];
  sales: Sale[];
  saleItems: SaleItem[];
  payments: Payment[];
  paymentMethods?: WorkspacePaymentMethod[];
  selectedCustomerId: string;
  onRecordContact?: (customerId: string, contactDate: string, note: string) => Promise<void>;
}

/**
 * Gerencia a geração do extrato individual de cliente, exportação CSV e compartilhamento por imagem/WhatsApp.
 */
export function useDebtReportShare({
  workspaceName,
  workspaceLogo,
  workspacePixKey,
  balances,
  sales,
  saleItems,
  payments,
  paymentMethods = [],
  selectedCustomerId,
  onRecordContact,
}: UseDebtReportShareOptions) {
  const [copied, setCopied] = useState(false);
  const [sharingWhatsApp, setSharingWhatsApp] = useState(false);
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

  function closeShareModal() {
    setShareModal(null);
    setCopiedImage(false);
  }

  const debtorBalances = useMemo(
    () => balances.filter((b) => b.balanceDueCents > 0),
    [balances]
  );

  const effectiveCustomerId =
    selectedCustomerId && debtorBalances.some((b) => b.customer.id === selectedCustomerId)
      ? selectedCustomerId
      : debtorBalances[0]?.customer.id ?? '';

  const selectedCustomer = debtorBalances.find((b) => b.customer.id === effectiveCustomerId)?.customer ?? null;

  const statement = useMemo(() => {
    if (!selectedCustomer) return null;
    return buildCustomerStatement(
      selectedCustomer,
      sales,
      saleItems,
      payments,
      getTodayISODate(),
      undefined,
      paymentMethods
    );
  }, [selectedCustomer, sales, saleItems, payments, paymentMethods]);

  const receivableSales = useMemo(
    () => (statement ? getReceivableSales(statement) : []),
    [statement]
  );

  function getCustomerSlug(): string {
    if (!statement) return 'cliente';
    return (
      statement.summary.customer.name
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') || 'cliente'
    );
  }

  function handleExportCsv() {
    if (!statement) return;
    const csv = buildStatementCsv(statement);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    triggerBlobDownload(blob, `relatorio-${getCustomerSlug()}.csv`);
  }

  async function handleCopyWhatsApp() {
    if (!statement) return;
    const text = buildWhatsAppDebtSummary(statement, workspaceName, workspacePixKey);
    try {
      await navigator.clipboard.writeText(text);
      setActionFeedback(null);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setActionFeedback({
        type: 'error',
        text: 'Seu navegador bloqueou a cópia automática para a área de transferência.',
      });
    }
  }

  async function handleShareWhatsApp() {
    if (!statement || sharingWhatsApp) return;
    setActionFeedback(null);
    setSharingWhatsApp(true);

    const summaryText = buildWhatsAppDebtSummary(statement, workspaceName, workspacePixKey);
    const filename = `relatorio-${getCustomerSlug()}.jpg`;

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
              await onRecordContact(statement.summary.customer.id, getTodayISODate(), 'Cobrança WhatsApp');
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
          await onRecordContact(statement.summary.customer.id, getTodayISODate(), 'Cobrança WhatsApp');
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
      setSharingWhatsApp(false);
    }
  }

  async function handleCopyModalImage() {
    if (!shareModal) return;
    try {
      if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': shareModal.pngBlob })]);
        setCopiedImage(true);
        setTimeout(() => setCopiedImage(false), 2500);
        return;
      }
    } catch {
      // Fall back to copying text summary if image clipboard write is blocked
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
  }

  return {
    debtorBalances,
    effectiveCustomerId,
    statement,
    receivableSales,
    copied,
    sharingWhatsApp,
    shareModal,
    copiedImage,
    actionFeedback,
    closeShareModal,
    handleExportCsv,
    handleCopyWhatsApp,
    handleShareWhatsApp,
    handleCopyModalImage,
  };
}
