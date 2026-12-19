import { formatPhoneForWhatsApp } from '@/src/services/reportExportService';
import type { DebtShareFeedback, SharePreviewState } from '@/src/types/debtShare';

/** Gera slug seguro para nome de arquivo a partir do nome do cliente. */
export function buildCustomerReportSlug(customerName: string): string {
  return (
    customerName
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'cliente'
  );
}

/** Monta a URL `wa.me` com telefone normalizado (quando disponível) e texto pré-preenchido. */
export function buildWhatsAppShareUrl(phone: string, summaryText: string): string {
  const waPhone = formatPhoneForWhatsApp(phone);
  const encoded = encodeURIComponent(summaryText);
  return waPhone ? `https://wa.me/${waPhone}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

/**
 * Tenta copiar a imagem PNG do extrato para a área de transferência; se bloqueado, copia o resumo em texto.
 */
export async function copyShareImageOrFallbackText(
  shareModal: SharePreviewState
): Promise<{ copiedImage: boolean; feedback?: DebtShareFeedback }> {
  try {
    if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': shareModal.pngBlob })]);
      return { copiedImage: true };
    }
  } catch {
    // Recua para cópia de texto quando cópia de imagem é bloqueada
  }

  try {
    await navigator.clipboard.writeText(shareModal.summaryText);
    return {
      copiedImage: false,
      feedback: {
        type: 'success',
        text: 'Seu navegador bloqueou a cópia de imagem; copiamos o resumo em texto para colar no WhatsApp.',
      },
    };
  } catch {
    return {
      copiedImage: false,
      feedback: { type: 'error', text: 'Não foi possível copiar automaticamente neste navegador.' },
    };
  }
}
