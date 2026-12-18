/**
 * Cálculo de métricas, quebra de texto e dimensões de layout do relatório em imagem.
 */
import { wrapTextLines } from '@/src/services/reportExport/canvasPrimitives';
import type { CustomerStatement } from '@/src/types/ledger';
import { formatBRL, formatDateBR, getReceivableSales } from '@/src/utils/ledger';

export const REPORT_FONT_SANS = '"DM Sans", "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
export const REPORT_FONT_MONO = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
export const REPORT_WIDTH = 1080;
export const REPORT_PADDING_X = 56;
export const REPORT_PADDING_Y = 52;
export const REPORT_CONTENT_WIDTH = REPORT_WIDTH - REPORT_PADDING_X * 2;
export const REPORT_COL_DATE_X = REPORT_PADDING_X + 16;
export const REPORT_COL_ITEMS_X = REPORT_PADDING_X + 140;
export const REPORT_COL_DUE_X = REPORT_PADDING_X + REPORT_CONTENT_WIDTH - 250;
export const REPORT_COL_TOTAL_RIGHT_X = REPORT_PADDING_X + REPORT_CONTENT_WIDTH - 16;

export interface PreparedItemLine {
  textLines: string[];
  subtotal: string;
  height: number;
}
export interface PreparedSaleRow {
  saleDate: string; dueDate: string; total: string;
  items: PreparedItemLine[]; noteLines: string[]; rowHeight: number;
}
export interface PreparedStatementLayout {
  customerNameLines: string[]; contactLines: string[]; preparedRows: PreparedSaleRow[];
  brandingBlockH: number; headerTotalH: number; sectionTitleH: number;
  tableHeaderH: number; rowsTotalH: number; totalHeight: number;
}

/** Mede textos e calcula alturas totais do cabeçalho e das linhas de venda do relatório. */
export function prepareStatementLayout(
  mCtx: CanvasRenderingContext2D,
  statement: CustomerStatement
): PreparedStatementLayout {
  const customer = statement.summary.customer;
  const contactParts: string[] = [];
  if (customer.document) contactParts.push(`CPF/CNPJ: ${customer.document}`);
  if (customer.phone) contactParts.push(`Telefone: ${customer.phone}`);
  if (customer.address) contactParts.push(customer.address);

  mCtx.font = `700 28px ${REPORT_FONT_SANS}`;
  const customerNameLines = wrapTextLines(mCtx, customer.name, REPORT_CONTENT_WIDTH - 260);
  mCtx.font = `400 14px ${REPORT_FONT_SANS}`;
  const contactLines = contactParts.length > 0
    ? wrapTextLines(mCtx, contactParts.join('  ·  '), REPORT_CONTENT_WIDTH - 260)
    : [];

  const itemTextMaxWidth = REPORT_COL_DUE_X - REPORT_COL_ITEMS_X - 120;
  const preparedRows: PreparedSaleRow[] = getReceivableSales(statement).map((sale) => {
    mCtx.font = `400 15px ${REPORT_FONT_SANS}`;
    const items: PreparedItemLine[] = sale.items.length > 0
      ? sale.items.map((item) => {
          const label = `${item.quantity} ${item.unitSnapshot} × ${item.productNameSnapshot} (${formatBRL(item.unitPriceCents)})`;
          const textLines = wrapTextLines(mCtx, label, itemTextMaxWidth);
          return { textLines, subtotal: formatBRL(item.subtotalCents), height: Math.max(24, textLines.length * 21) };
        })
      : [{ textLines: [`${sale.itemCount} ${sale.itemCount === 1 ? 'item' : 'itens'}`], subtotal: formatBRL(sale.totalCents), height: 24 }];

    const extraNotes: string[] = [];
    if ((sale.discountCents ?? 0) > 0) extraNotes.push(`Desconto: -${formatBRL(sale.discountCents!)}`);
    if (sale.unpaidPortionCents < sale.totalCents) extraNotes.push(`Saldo restante de ${formatBRL(sale.totalCents)}`);
    if (sale.notes) extraNotes.push(sale.notes);

    mCtx.font = `400 13px ${REPORT_FONT_SANS}`;
    const noteLines = extraNotes.length > 0 ? wrapTextLines(mCtx, extraNotes.join(' · '), itemTextMaxWidth + 80) : [];
    const itemsTotalH = items.reduce((acc, it) => acc + it.height, 0) + Math.max(0, items.length - 1) * 6;
    const notesH = noteLines.length > 0 ? 8 + noteLines.length * 18 : 0;

    return {
      saleDate: formatDateBR(sale.saleDate),
      dueDate: formatDateBR(sale.dueDate),
      total: formatBRL(sale.unpaidPortionCents),
      items,
      noteLines,
      rowHeight: Math.max(54, 16 + itemsTotalH + notesH + 16),
    };
  });

  const brandingBlockH = 58;
  const customerBlockH = Math.max(74, customerNameLines.length * 36 + (contactLines.length > 0 ? 8 + contactLines.length * 20 : 0));
  const headerTotalH = brandingBlockH + 22 + customerBlockH + 28;
  const sectionTitleH = 38;
  const tableHeaderH = 42;
  const rowsTotalH = preparedRows.length > 0 ? preparedRows.reduce((acc, r) => acc + r.rowHeight, 0) : 68;
  const totalHeight = REPORT_PADDING_Y * 2 + headerTotalH + 24 + sectionTitleH + tableHeaderH + rowsTotalH;

  return { customerNameLines, contactLines, preparedRows, brandingBlockH, headerTotalH, sectionTitleH, tableHeaderH, rowsTotalH, totalHeight };
}
