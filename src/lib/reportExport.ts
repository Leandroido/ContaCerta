import { formatBRL, formatDateBR, getReceivableSales, getTodayISODate } from '@/src/lib/ledger';
import { getCompanyInitials } from '@/src/lib/workspaceLogo';
import type { CustomerStatement } from '@/src/types/ledger';

interface RenderReportJpgOptions {
  statement: CustomerStatement;
  workspaceName: string;
  workspaceLogo: string | null;
  workspacePixKey?: string;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const cleaned = text.trim();
  if (!cleaned) return [];
  const words = cleaned.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        current = word;
      } else {
        // Hard-break a single overly long token
        let slice = '';
        for (const ch of word) {
          if (ctx.measureText(slice + ch).width <= maxWidth) {
            slice += ch;
          } else {
            if (slice) lines.push(slice);
            slice = ch;
          }
        }
        current = slice;
      }
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function formatPhoneForWhatsApp(rawPhone: string): string | null {
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) return null;
  if (digits.length === 10 || digits.length === 11) {
    return `55${digits}`;
  }
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55')) {
    return digits;
  }
  if (digits.length >= 8) {
    return digits;
  }
  return null;
}

function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error(`Falha ao gerar imagem (${mimeType}) do relatório.`));
        }
      },
      mimeType,
      quality
    );
  });
}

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

export async function renderStatementToJpgBlob(options: RenderReportJpgOptions): Promise<Blob> {
  const canvas = await renderStatementCanvas(options);
  return canvasToBlob(canvas, 'image/jpeg', 0.94);
}

async function renderStatementCanvas({
  statement,
  workspaceName,
  workspaceLogo,
  workspacePixKey,
}: RenderReportJpgOptions): Promise<HTMLCanvasElement> {
  const width = 1080;
  const paddingX = 56;
  const paddingY = 52;
  const contentWidth = width - paddingX * 2;
  const scale = 2;

  const companyDisplayName = workspaceName.trim() || 'Minha Empresa';
  const companyPixKey = workspacePixKey?.trim() || '';
  const companyInitials = getCompanyInitials(companyDisplayName);
  const logoImage = workspaceLogo ? await loadImage(workspaceLogo) : null;

  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d');
  if (!mCtx) {
    throw new Error('Não foi possível inicializar a geração de imagem.');
  }

  const fontSans = '"DM Sans", "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
  const fontMono = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';

  // Customer contact line
  const customer = statement.summary.customer;
  const contactParts: string[] = [];
  if (customer.document) contactParts.push(`CPF/CNPJ: ${customer.document}`);
  if (customer.phone) contactParts.push(`Telefone: ${customer.phone}`);
  if (customer.address) contactParts.push(customer.address);
  const contactLine = contactParts.join('  ·  ');

  mCtx.font = `700 28px ${fontSans}`;
  const customerNameLines = wrapTextLines(mCtx, customer.name, contentWidth - 260);
  mCtx.font = `400 14px ${fontSans}`;
  const contactLines = contactLine ? wrapTextLines(mCtx, contactLine, contentWidth - 260) : [];

  // Pre-layout table rows
  const colDateX = paddingX + 16;
  const colItemsX = paddingX + 140;
  const colDueX = paddingX + contentWidth - 250;
  const colTotalRightX = paddingX + contentWidth - 16;
  const itemTextMaxWidth = colDueX - colItemsX - 120;

  interface PreparedItemLine {
    textLines: string[];
    subtotal: string;
    height: number;
  }

  interface PreparedSaleRow {
    saleDate: string;
    dueDate: string;
    total: string;
    items: PreparedItemLine[];
    noteLines: string[];
    rowHeight: number;
  }

  const receivableSales = getReceivableSales(statement);

  const preparedRows: PreparedSaleRow[] = receivableSales.map((sale) => {
    mCtx.font = `400 15px ${fontSans}`;
    const items: PreparedItemLine[] =
      sale.items.length > 0
        ? sale.items.map((item) => {
            const label = `${item.quantity} ${item.unitSnapshot} × ${item.productNameSnapshot} (${formatBRL(
              item.unitPriceCents
            )})`;
            const textLines = wrapTextLines(mCtx, label, itemTextMaxWidth);
            const lineH = Math.max(24, textLines.length * 21);
            return {
              textLines,
              subtotal: formatBRL(item.subtotalCents),
              height: lineH,
            };
          })
        : [
            {
              textLines: [`${sale.itemCount} ${sale.itemCount === 1 ? 'item' : 'itens'}`],
              subtotal: formatBRL(sale.totalCents),
              height: 24,
            },
          ];

    const extraNotes: string[] = [];
    if ((sale.discountCents ?? 0) > 0) {
      extraNotes.push(`Desconto: -${formatBRL(sale.discountCents!)}`);
    }
    if (sale.unpaidPortionCents < sale.totalCents) {
      extraNotes.push(`Saldo restante de ${formatBRL(sale.totalCents)}`);
    }
    if (sale.notes) {
      extraNotes.push(sale.notes);
    }

    mCtx.font = `400 13px ${fontSans}`;
    const noteLines =
      extraNotes.length > 0 ? wrapTextLines(mCtx, extraNotes.join(' · '), itemTextMaxWidth + 80) : [];

    const itemsTotalH = items.reduce((acc, it) => acc + it.height, 0) + Math.max(0, items.length - 1) * 6;
    const notesH = noteLines.length > 0 ? 8 + noteLines.length * 18 : 0;
    const rowHeight = Math.max(54, 16 + itemsTotalH + notesH + 16);

    return {
      saleDate: formatDateBR(sale.saleDate),
      dueDate: formatDateBR(sale.dueDate),
      total: formatBRL(sale.unpaidPortionCents),
      items,
      noteLines,
      rowHeight,
    };
  });

  // Compute total height
  const brandingBlockH = 58;
  const customerBlockH = Math.max(
    74,
    customerNameLines.length * 36 + (contactLines.length > 0 ? 8 + contactLines.length * 20 : 0)
  );
  const headerTotalH = brandingBlockH + 22 + customerBlockH + 28;
  const sectionTitleH = 38;
  const tableHeaderH = 42;
  const rowsTotalH =
    preparedRows.length > 0
      ? preparedRows.reduce((acc, r) => acc + r.rowHeight, 0)
      : 68;

  const totalHeight = paddingY * 2 + headerTotalH + 24 + sectionTitleH + tableHeaderH + rowsTotalH;

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = totalHeight * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Não foi possível renderizar a imagem do relatório.');
  }
  ctx.scale(scale, scale);

  // White background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, totalHeight);

  let y = paddingY;

  // Company Logo + Name
  const subtitleText = companyPixKey ? `Relatório de Conta · Pix: ${companyPixKey}` : 'Relatório de Conta';
  if (logoImage && logoImage.width > 0 && logoImage.height > 0) {
    const maxLogoW = 160;
    const maxLogoH = 52;
    const ratio = Math.min(maxLogoW / logoImage.width, maxLogoH / logoImage.height);
    const drawW = logoImage.width * ratio;
    const drawH = logoImage.height * ratio;
    ctx.drawImage(logoImage, paddingX, y + (52 - drawH) / 2, drawW, drawH);

    const textX = paddingX + drawW + 16;
    ctx.fillStyle = '#0f172a';
    ctx.font = `700 20px ${fontSans}`;
    ctx.fillText(companyDisplayName, textX, y + 24);
    ctx.fillStyle = '#64748b';
    ctx.font = `400 13px ${fontSans}`;
    ctx.fillText(subtitleText, textX, y + 44);
  } else {
    ctx.fillStyle = '#0f172a';
    drawRoundedRect(ctx, paddingX, y + 4, 46, 46, 10);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = `700 17px ${fontSans}`;
    ctx.textAlign = 'center';
    ctx.fillText(companyInitials, paddingX + 23, y + 33);
    ctx.textAlign = 'left';

    const textX = paddingX + 60;
    ctx.fillStyle = '#0f172a';
    ctx.font = `700 20px ${fontSans}`;
    ctx.fillText(companyDisplayName, textX, y + 24);
    ctx.fillStyle = '#64748b';
    ctx.font = `400 13px ${fontSans}`;
    ctx.fillText(subtitleText, textX, y + 44);
  }

  // Right header: Issue Date + Valor Devido
  ctx.textAlign = 'right';
  ctx.fillStyle = '#64748b';
  ctx.font = `400 13px ${fontSans}`;
  ctx.fillText(`Emitido em ${formatDateBR(getTodayISODate())}`, paddingX + contentWidth, y + 20);

  ctx.fillStyle = '#64748b';
  ctx.font = `500 13px ${fontSans}`;
  ctx.fillText('Valor Devido', paddingX + contentWidth, y + 74);

  ctx.fillStyle = '#0f172a';
  ctx.font = `700 30px ${fontMono}`;
  ctx.fillText(formatBRL(Math.max(0, statement.summary.balanceDueCents)), paddingX + contentWidth, y + 108);
  ctx.textAlign = 'left';

  // Customer Name & Details
  let cy = y + brandingBlockH + 22;
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 28px ${fontSans}`;
  for (const line of customerNameLines) {
    ctx.fillText(line, paddingX, cy + 26);
    cy += 36;
  }

  if (contactLines.length > 0) {
    cy += 4;
    ctx.fillStyle = '#475569';
    ctx.font = `400 14px ${fontSans}`;
    for (const line of contactLines) {
      ctx.fillText(line, paddingX, cy + 14);
      cy += 20;
    }
  }

  y += headerTotalH;

  // Header divider
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(paddingX, y);
  ctx.lineTo(paddingX + contentWidth, y);
  ctx.stroke();

  y += 24;

  // Section Title
  ctx.fillStyle = '#0f172a';
  ctx.font = `600 18px ${fontSans}`;
  ctx.fillText('Vendas a Receber e Itens', paddingX, y + 20);
  y += sectionTitleH;

  // Table Box
  const tableTop = y;
  const tableTotalH = tableHeaderH + rowsTotalH;

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1;
  drawRoundedRect(ctx, paddingX, tableTop, contentWidth, tableTotalH, 10);
  ctx.stroke();

  // Table Header BG
  ctx.save();
  drawRoundedRect(ctx, paddingX, tableTop, contentWidth, tableTotalH, 10);
  ctx.clip();
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(paddingX, tableTop, contentWidth, tableHeaderH);
  ctx.restore();

  // Header divider line
  ctx.strokeStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.moveTo(paddingX, tableTop + tableHeaderH);
  ctx.lineTo(paddingX + contentWidth, tableTop + tableHeaderH);
  ctx.stroke();

  // Table column titles
  ctx.fillStyle = '#64748b';
  ctx.font = `600 13px ${fontSans}`;
  ctx.fillText('Data', colDateX, tableTop + 26);
  ctx.fillText('Itens da Venda', colItemsX, tableTop + 26);
  ctx.fillText('Vencimento', colDueX, tableTop + 26);
  ctx.textAlign = 'right';
  ctx.fillText('A Receber', colTotalRightX, tableTop + 26);
  ctx.textAlign = 'left';

  let rowY = tableTop + tableHeaderH;

  if (preparedRows.length === 0) {
    ctx.fillStyle = '#64748b';
    ctx.font = `400 15px ${fontSans}`;
    ctx.fillText('Nenhuma venda em aberto a receber para este cliente.', colDateX, rowY + 40);
  } else {
    preparedRows.forEach((row, idx) => {
      if (idx > 0) {
        ctx.strokeStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.moveTo(paddingX, rowY);
        ctx.lineTo(paddingX + contentWidth, rowY);
        ctx.stroke();
      }

      // Sale date
      ctx.fillStyle = '#475569';
      ctx.font = `400 14px ${fontMono}`;
      ctx.fillText(row.saleDate, colDateX, rowY + 32);

      // Due date
      ctx.fillText(row.dueDate, colDueX, rowY + 32);

      // Sale total
      ctx.textAlign = 'right';
      ctx.fillStyle = '#0f172a';
      ctx.font = `700 15px ${fontMono}`;
      ctx.fillText(row.total, colTotalRightX, rowY + 32);
      ctx.textAlign = 'left';

      // Sale items
      let iy = rowY + 16;
      row.items.forEach((item) => {
        ctx.fillStyle = '#1e293b';
        ctx.font = `400 15px ${fontSans}`;
        item.textLines.forEach((line, lIdx) => {
          ctx.fillText(line, colItemsX, iy + 16 + lIdx * 21);
        });

        ctx.textAlign = 'right';
        ctx.fillStyle = '#334155';
        ctx.font = `500 14px ${fontMono}`;
        ctx.fillText(item.subtotal, colDueX - 24, iy + 16);
        ctx.textAlign = 'left';

        iy += item.height + 6;
      });

      if (row.noteLines.length > 0) {
        iy += 2;
        ctx.fillStyle = '#64748b';
        ctx.font = `400 13px ${fontSans}`;
        row.noteLines.forEach((line, lIdx) => {
          ctx.fillText(line, colItemsX, iy + 14 + lIdx * 18);
        });
      }

      rowY += row.rowHeight;
    });
  }

  return canvas;
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
