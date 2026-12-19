import { useEffect, useMemo, useState } from 'react';
import { triggerBlobDownload } from '@/src/services/reportExportService';
import type { DebtShareFeedback, SharePreviewState, UseDebtReportShareOptions } from '@/src/types/debtShare';
import {
  buildCustomerStatement,
  buildStatementCsv,
  buildWhatsAppDebtSummary,
  getReceivableSales,
  getTodayISODate,
} from '@/src/utils/ledger';
import { shareStatementViaNavigatorOrPreview } from '@/src/utils/share/debtShareActions';
import { buildCustomerReportSlug, copyShareImageOrFallbackText } from '@/src/utils/share/debtShareText';

export type { SharePreviewState };

/**
 * Gerencia a geração do extrato individual de cliente, exportação CSV e compartilhamento por imagem/WhatsApp.
 */
export function useDebtReportShare(options: UseDebtReportShareOptions) {
  const { workspaceName, workspaceLogo, workspacePixKey, balances, sales, saleItems, payments } = options;
  const paymentMethods = options.paymentMethods ?? [];
  const [copied, setCopied] = useState(false);
  const [sharingWhatsApp, setSharingWhatsApp] = useState(false);
  const [shareModal, setShareModal] = useState<SharePreviewState | null>(null);
  const [copiedImage, setCopiedImage] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<DebtShareFeedback | null>(null);

  useEffect(() => {
    return () => {
      if (shareModal?.previewUrl) URL.revokeObjectURL(shareModal.previewUrl);
    };
  }, [shareModal]);

  const closeShareModal = () => {
    setShareModal(null);
    setCopiedImage(false);
  };

  const debtorBalances = useMemo(() => balances.filter((b) => b.balanceDueCents > 0), [balances]);
  const effectiveCustomerId =
    options.selectedCustomerId && debtorBalances.some((b) => b.customer.id === options.selectedCustomerId)
      ? options.selectedCustomerId
      : debtorBalances[0]?.customer.id ?? '';
  const selectedCustomer = debtorBalances.find((b) => b.customer.id === effectiveCustomerId)?.customer ?? null;

  const statement = useMemo(() => {
    if (!selectedCustomer) return null;
    return buildCustomerStatement(selectedCustomer, sales, saleItems, payments, getTodayISODate(), undefined, paymentMethods);
  }, [selectedCustomer, sales, saleItems, payments, paymentMethods]);

  const receivableSales = useMemo(() => (statement ? getReceivableSales(statement) : []), [statement]);

  function handleExportCsv() {
    if (!statement) return;
    const csv = buildStatementCsv(statement);
    const slug = buildCustomerReportSlug(statement.summary.customer.name);
    triggerBlobDownload(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), `relatorio-${slug}.csv`);
  }

  async function handleCopyWhatsApp() {
    if (!statement) return;
    try {
      await navigator.clipboard.writeText(buildWhatsAppDebtSummary(statement, workspaceName, workspacePixKey));
      setActionFeedback(null);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setActionFeedback({ type: 'error', text: 'Seu navegador bloqueou a cópia automática para a área de transferência.' });
    }
  }

  async function handleShareWhatsApp() {
    if (!statement || sharingWhatsApp) return;
    setActionFeedback(null);
    setSharingWhatsApp(true);
    try {
      const outcome = await shareStatementViaNavigatorOrPreview({
        statement, workspaceName, workspaceLogo, workspacePixKey, onRecordContact: options.onRecordContact,
      });
      if (typeof outcome === 'object') {
        setCopiedImage(false);
        setShareModal(outcome);
      }
    } catch (err) {
      setActionFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Não foi possível gerar a imagem para compartilhamento.' });
    } finally {
      setSharingWhatsApp(false);
    }
  }

  async function handleCopyModalImage() {
    if (!shareModal) return;
    const result = await copyShareImageOrFallbackText(shareModal);
    if (result.copiedImage) {
      setCopiedImage(true);
      setTimeout(() => setCopiedImage(false), 2500);
    } else if (result.feedback) {
      setActionFeedback(result.feedback);
    }
  }

  return {
    debtorBalances, effectiveCustomerId, statement, receivableSales, copied, sharingWhatsApp,
    shareModal, copiedImage, actionFeedback, closeShareModal, handleExportCsv,
    handleCopyWhatsApp, handleShareWhatsApp, handleCopyModalImage,
  };
}
