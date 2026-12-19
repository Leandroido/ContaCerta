import { renderStatementToShareBlobs } from '@/src/services/reportExportService';
import type { SharePreviewState } from '@/src/types/debtShare';
import type { CustomerStatement } from '@/src/types/ledger';
import { buildWhatsAppDebtSummary, getTodayISODate } from '@/src/utils/ledger';
import { buildCustomerReportSlug, buildWhatsAppShareUrl } from '@/src/utils/share/debtShareText';

async function recordWhatsAppContactBestEffort(
  customerId: string,
  onRecordContact?: (customerId: string, contactDate: string, note: string) => Promise<void>
): Promise<void> {
  if (!onRecordContact) return;
  try {
    await onRecordContact(customerId, getTodayISODate(), 'Cobrança WhatsApp');
  } catch {
    // Ignora falha secundária de registro de contato
  }
}

/**
 * Renderiza o extrato em imagem e tenta compartilhar via Web Share API.
 * Caso o navegador não suporte envio de arquivo, devolve o estado do modal de pré-visualização.
 */
export async function shareStatementViaNavigatorOrPreview(opts: {
  statement: CustomerStatement;
  workspaceName: string;
  workspaceLogo: string | null;
  workspacePixKey?: string;
  onRecordContact?: (customerId: string, contactDate: string, note: string) => Promise<void>;
}): Promise<'shared' | 'aborted' | SharePreviewState> {
  const customer = opts.statement.summary.customer;
  const summaryText = buildWhatsAppDebtSummary(opts.statement, opts.workspaceName, opts.workspacePixKey);
  const filename = `relatorio-${buildCustomerReportSlug(customer.name)}.jpg`;

  const { jpgBlob, pngBlob } = await renderStatementToShareBlobs({
    statement: opts.statement,
    workspaceName: opts.workspaceName,
    workspaceLogo: opts.workspaceLogo,
    workspacePixKey: opts.workspacePixKey,
  });
  const jpgFile = new File([jpgBlob], filename, { type: 'image/jpeg' });
  const nav = navigator as Navigator & { canShare?: (data?: ShareData) => boolean };

  if (typeof nav.share === 'function' && (!nav.canShare || nav.canShare({ files: [jpgFile] }))) {
    try {
      await nav.share({ files: [jpgFile], title: `Relatório — ${customer.name}`, text: summaryText });
      await recordWhatsAppContactBestEffort(customer.id, opts.onRecordContact);
      return 'shared';
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return 'aborted';
    }
  }

  await recordWhatsAppContactBestEffort(customer.id, opts.onRecordContact);
  return {
    previewUrl: URL.createObjectURL(jpgBlob),
    pngBlob,
    waUrl: buildWhatsAppShareUrl(customer.phone, summaryText),
    summaryText,
    customerName: customer.name,
  };
}
