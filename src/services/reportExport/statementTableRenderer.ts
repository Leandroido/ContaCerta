/**
 * Renderização da tabela de vendas a receber e itens no canvas do relatório.
 */
import { drawRoundedRect } from '@/src/services/reportExport/canvasPrimitives';
import {
  REPORT_COL_DATE_X, REPORT_COL_DUE_X, REPORT_COL_ITEMS_X, REPORT_COL_TOTAL_RIGHT_X,
  REPORT_CONTENT_WIDTH, REPORT_FONT_MONO, REPORT_FONT_SANS, REPORT_PADDING_X,
  type PreparedStatementLayout,
} from '@/src/services/reportExport/statementLayoutBuilder';

/** Desenha o título da seção, cabeçalho da tabela e linhas de vendas no canvas. */
export function renderStatementSalesTable(
  ctx: CanvasRenderingContext2D,
  layout: PreparedStatementLayout,
  startY: number
): void {
  ctx.fillStyle = '#0f172a';
  ctx.font = `600 18px ${REPORT_FONT_SANS}`;
  ctx.fillText('Vendas a Receber e Itens', REPORT_PADDING_X, startY + 20);

  const tableTop = startY + layout.sectionTitleH;
  const tableTotalH = layout.tableHeaderH + layout.rowsTotalH;

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1;
  drawRoundedRect(ctx, REPORT_PADDING_X, tableTop, REPORT_CONTENT_WIDTH, tableTotalH, 10);
  ctx.stroke();

  ctx.save();
  drawRoundedRect(ctx, REPORT_PADDING_X, tableTop, REPORT_CONTENT_WIDTH, tableTotalH, 10);
  ctx.clip();
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(REPORT_PADDING_X, tableTop, REPORT_CONTENT_WIDTH, layout.tableHeaderH);
  ctx.restore();

  ctx.strokeStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.moveTo(REPORT_PADDING_X, tableTop + layout.tableHeaderH);
  ctx.lineTo(REPORT_PADDING_X + REPORT_CONTENT_WIDTH, tableTop + layout.tableHeaderH);
  ctx.stroke();

  ctx.fillStyle = '#64748b';
  ctx.font = `600 13px ${REPORT_FONT_SANS}`;
  ctx.fillText('Data', REPORT_COL_DATE_X, tableTop + 26);
  ctx.fillText('Itens da Venda', REPORT_COL_ITEMS_X, tableTop + 26);
  ctx.fillText('Vencimento', REPORT_COL_DUE_X, tableTop + 26);
  ctx.textAlign = 'right';
  ctx.fillText('A Receber', REPORT_COL_TOTAL_RIGHT_X, tableTop + 26);
  ctx.textAlign = 'left';

  let rowY = tableTop + layout.tableHeaderH;
  if (layout.preparedRows.length === 0) {
    ctx.fillStyle = '#64748b';
    ctx.font = `400 15px ${REPORT_FONT_SANS}`;
    ctx.fillText('Nenhuma venda em aberto a receber para este cliente.', REPORT_COL_DATE_X, rowY + 40);
    return;
  }

  layout.preparedRows.forEach((row, idx) => {
    if (idx > 0) {
      ctx.strokeStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(REPORT_PADDING_X, rowY);
      ctx.lineTo(REPORT_PADDING_X + REPORT_CONTENT_WIDTH, rowY);
      ctx.stroke();
    }

    ctx.fillStyle = '#475569';
    ctx.font = `400 14px ${REPORT_FONT_MONO}`;
    ctx.fillText(row.saleDate, REPORT_COL_DATE_X, rowY + 32);
    ctx.fillText(row.dueDate, REPORT_COL_DUE_X, rowY + 32);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#0f172a';
    ctx.font = `700 15px ${REPORT_FONT_MONO}`;
    ctx.fillText(row.total, REPORT_COL_TOTAL_RIGHT_X, rowY + 32);
    ctx.textAlign = 'left';

    let iy = rowY + 16;
    row.items.forEach((item) => {
      ctx.fillStyle = '#1e293b';
      ctx.font = `400 15px ${REPORT_FONT_SANS}`;
      item.textLines.forEach((line, lIdx) => ctx.fillText(line, REPORT_COL_ITEMS_X, iy + 16 + lIdx * 21));
      ctx.textAlign = 'right';
      ctx.fillStyle = '#334155';
      ctx.font = `500 14px ${REPORT_FONT_MONO}`;
      ctx.fillText(item.subtotal, REPORT_COL_DUE_X - 24, iy + 16);
      ctx.textAlign = 'left';
      iy += item.height + 6;
    });

    if (row.noteLines.length > 0) {
      iy += 2;
      ctx.fillStyle = '#64748b';
      ctx.font = `400 13px ${REPORT_FONT_SANS}`;
      row.noteLines.forEach((line, lIdx) => ctx.fillText(line, REPORT_COL_ITEMS_X, iy + 14 + lIdx * 18));
    }
    rowY += row.rowHeight;
  });
}
