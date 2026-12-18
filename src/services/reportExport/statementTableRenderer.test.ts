import { describe, expect, it, vi } from 'vitest';
import { renderStatementSalesTable } from '@/src/services/reportExport/statementTableRenderer';
import type { PreparedStatementLayout } from '@/src/services/reportExport/statementLayoutBuilder';

function makeMockCtx() {
  const fillText = vi.fn();
  const ctx = {
    fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: 'left',
    beginPath: vi.fn(), moveTo: vi.fn(), lineTo: vi.fn(), quadraticCurveTo: vi.fn(),
    closePath: vi.fn(), fill: vi.fn(), stroke: vi.fn(), fillRect: vi.fn(),
    save: vi.fn(), restore: vi.fn(), clip: vi.fn(), fillText,
  } as unknown as CanvasRenderingContext2D;
  return { ctx, fillText };
}

describe('renderStatementSalesTable', () => {
  it('renderiza mensagem de vazio e também linhas de venda com itens e notas', () => {
    const empty = makeMockCtx();
    const emptyLayout: PreparedStatementLayout = {
      customerNameLines: [], contactLines: [], preparedRows: [],
      brandingBlockH: 58, headerTotalH: 180, sectionTitleH: 38, tableHeaderH: 42, rowsTotalH: 68, totalHeight: 420,
    };
    renderStatementSalesTable(empty.ctx, emptyLayout, 250);
    expect(empty.fillText).toHaveBeenCalledWith(
      'Nenhuma venda em aberto a receber para este cliente.',
      expect.any(Number),
      expect.any(Number)
    );

    const filled = makeMockCtx();
    renderStatementSalesTable(filled.ctx, {
      ...emptyLayout,
      preparedRows: [{
        saleDate: '05/01/2026', dueDate: '20/01/2026', total: 'R$ 50,00',
        items: [{ textLines: ['1 un × Café'], subtotal: 'R$ 50,00', height: 24 }],
        noteLines: ['Obs'], rowHeight: 72,
      }],
    }, 250);
    expect(filled.fillText).toHaveBeenCalledWith('1 un × Café', expect.any(Number), expect.any(Number));
    expect(filled.fillText).toHaveBeenCalledWith('Obs', expect.any(Number), expect.any(Number));
  });
});
