/**
 * Orquestração de exportação do extrato do cliente para imagem (JPG/PNG) e download.
 */
import {
  canvasToBlob,
  loadImage,
  triggerBlobDownload,
} from '@/src/services/reportExport/canvasPrimitives';
import { renderStatementHeader } from '@/src/services/reportExport/statementHeaderRenderer';
import {
  prepareStatementLayout,
  REPORT_WIDTH,
} from '@/src/services/reportExport/statementLayoutBuilder';
import { renderStatementSalesTable } from '@/src/services/reportExport/statementTableRenderer';
import type { CustomerStatement } from '@/src/types/ledger';
import { getCompanyInitials } from '@/src/utils/logoValidation';
import { formatPhoneForWhatsApp } from '@/src/utils/whatsapp';

export { formatPhoneForWhatsApp, triggerBlobDownload };

interface RenderReportJpgOptions {
  statement: CustomerStatement;
  workspaceName: string;
  workspaceLogo: string | null;
  workspacePixKey?: string;
}

async function renderStatementCanvas({
  statement, workspaceName, workspaceLogo, workspacePixKey,
}: RenderReportJpgOptions): Promise<HTMLCanvasElement> {
  const scale = 2;
  const companyDisplayName = workspaceName.trim() || 'Minha Empresa';
  const companyPixKey = workspacePixKey?.trim() || '';
  const companyInitials = getCompanyInitials(companyDisplayName);
  const logoImage = workspaceLogo ? await loadImage(workspaceLogo) : null;

  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d');
  if (!mCtx) throw new Error('Não foi possível inicializar a geração de imagem.');

  const layout = prepareStatementLayout(mCtx, statement);
  const canvas = document.createElement('canvas');
  canvas.width = REPORT_WIDTH * scale;
  canvas.height = layout.totalHeight * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Não foi possível renderizar a imagem do relatório.');

  ctx.scale(scale, scale);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, REPORT_WIDTH, layout.totalHeight);

  const tableStartY = renderStatementHeader({
    ctx, layout, companyDisplayName, companyInitials, companyPixKey,
    logoImage, balanceDueCents: statement.summary.balanceDueCents,
  });
  renderStatementSalesTable(ctx, layout, tableStartY);
  return canvas;
}

/** Gera simultaneamente os blobs JPG e PNG do extrato para compartilhamento. */
export async function renderStatementToShareBlobs(options: RenderReportJpgOptions): Promise<{
  jpgBlob: Blob;
  pngBlob: Blob;
}> {
  const canvas = await renderStatementCanvas(options);
  const [jpgBlob, pngBlob] = await Promise.all([
    canvasToBlob(canvas, 'image/jpeg', 0.94),
    canvasToBlob(canvas, 'image/png'),
  ]);
  return { jpgBlob, pngBlob };
}

/** Gera o blob JPG do extrato do cliente. */
export async function renderStatementToJpgBlob(options: RenderReportJpgOptions): Promise<Blob> {
  const canvas = await renderStatementCanvas(options);
  return canvasToBlob(canvas, 'image/jpeg', 0.94);
}
