/**
 * Renderização do cabeçalho institucional, dados do cliente e valor devido no canvas.
 */
import { drawRoundedRect } from '@/src/services/reportExport/canvasPrimitives';
import {
  REPORT_CONTENT_WIDTH,
  REPORT_FONT_MONO,
  REPORT_FONT_SANS,
  REPORT_PADDING_X,
  REPORT_PADDING_Y,
  type PreparedStatementLayout,
} from '@/src/services/reportExport/statementLayoutBuilder';
import { formatBRL, formatDateBR, getTodayISODate } from '@/src/utils/ledger';

/** Desenha o topo do relatório no canvas e retorna a coordenada Y após a divisória. */
export function renderStatementHeader(params: {
  ctx: CanvasRenderingContext2D;
  layout: PreparedStatementLayout;
  companyDisplayName: string;
  companyInitials: string;
  companyPixKey: string;
  logoImage: HTMLImageElement | null;
  balanceDueCents: number;
}): number {
  const { ctx, layout, companyDisplayName, companyInitials, companyPixKey, logoImage, balanceDueCents } = params;
  const y = REPORT_PADDING_Y;
  const subtitleText = companyPixKey ? `Relatório de Conta · Pix: ${companyPixKey}` : 'Relatório de Conta';

  if (logoImage && logoImage.width > 0 && logoImage.height > 0) {
    const ratio = Math.min(160 / logoImage.width, 52 / logoImage.height);
    const drawW = logoImage.width * ratio;
    const drawH = logoImage.height * ratio;
    ctx.drawImage(logoImage, REPORT_PADDING_X, y + (52 - drawH) / 2, drawW, drawH);
    const textX = REPORT_PADDING_X + drawW + 16;
    ctx.fillStyle = '#0f172a';
    ctx.font = `700 20px ${REPORT_FONT_SANS}`;
    ctx.fillText(companyDisplayName, textX, y + 24);
    ctx.fillStyle = '#64748b';
    ctx.font = `400 13px ${REPORT_FONT_SANS}`;
    ctx.fillText(subtitleText, textX, y + 44);
  } else {
    ctx.fillStyle = '#0f172a';
    drawRoundedRect(ctx, REPORT_PADDING_X, y + 4, 46, 46, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 17px ${REPORT_FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.fillText(companyInitials, REPORT_PADDING_X + 23, y + 33);
    ctx.textAlign = 'left';

    const textX = REPORT_PADDING_X + 60;
    ctx.fillStyle = '#0f172a';
    ctx.font = `700 20px ${REPORT_FONT_SANS}`;
    ctx.fillText(companyDisplayName, textX, y + 24);
    ctx.fillStyle = '#64748b';
    ctx.font = `400 13px ${REPORT_FONT_SANS}`;
    ctx.fillText(subtitleText, textX, y + 44);
  }

  ctx.textAlign = 'right';
  ctx.fillStyle = '#64748b';
  ctx.font = `400 13px ${REPORT_FONT_SANS}`;
  ctx.fillText(`Emitido em ${formatDateBR(getTodayISODate())}`, REPORT_PADDING_X + REPORT_CONTENT_WIDTH, y + 20);
  ctx.font = `500 13px ${REPORT_FONT_SANS}`;
  ctx.fillText('Valor Devido', REPORT_PADDING_X + REPORT_CONTENT_WIDTH, y + 74);
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 30px ${REPORT_FONT_MONO}`;
  ctx.fillText(formatBRL(Math.max(0, balanceDueCents)), REPORT_PADDING_X + REPORT_CONTENT_WIDTH, y + 108);
  ctx.textAlign = 'left';

  let cy = y + layout.brandingBlockH + 22;
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 28px ${REPORT_FONT_SANS}`;
  for (const line of layout.customerNameLines) {
    ctx.fillText(line, REPORT_PADDING_X, cy + 26);
    cy += 36;
  }
  if (layout.contactLines.length > 0) {
    cy += 4;
    ctx.fillStyle = '#475569';
    ctx.font = `400 14px ${REPORT_FONT_SANS}`;
    for (const line of layout.contactLines) {
      ctx.fillText(line, REPORT_PADDING_X, cy + 14);
      cy += 20;
    }
  }

  const nextY = y + layout.headerTotalH;
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(REPORT_PADDING_X, nextY);
  ctx.lineTo(REPORT_PADDING_X + REPORT_CONTENT_WIDTH, nextY);
  ctx.stroke();
  return nextY + 24;
}
