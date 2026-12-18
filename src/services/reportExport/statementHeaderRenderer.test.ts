import { describe, expect, it, vi } from 'vitest';
import { renderStatementHeader } from '@/src/services/reportExport/statementHeaderRenderer';
import type { PreparedStatementLayout } from '@/src/services/reportExport/statementLayoutBuilder';

describe('renderStatementHeader', () => {
  it('desenha iniciais da empresa, Pix, valor devido e retorna próximo Y', () => {
    const fillText = vi.fn();
    const ctx = {
      fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: 'left',
      beginPath: vi.fn(), moveTo: vi.fn(), lineTo: vi.fn(), quadraticCurveTo: vi.fn(),
      closePath: vi.fn(), fill: vi.fn(), stroke: vi.fn(), fillText, drawImage: vi.fn(),
    } as unknown as CanvasRenderingContext2D;
    const layout: PreparedStatementLayout = {
      customerNameLines: ['João'], contactLines: ['Telefone: 11'], preparedRows: [],
      brandingBlockH: 58, headerTotalH: 180, sectionTitleH: 38, tableHeaderH: 42, rowsTotalH: 68, totalHeight: 420,
    };

    const nextY = renderStatementHeader({
      ctx, layout, companyDisplayName: 'Loja Central', companyInitials: 'LC',
      companyPixKey: 'pix@loja.com', logoImage: null, balanceDueCents: 2500,
    });
    expect(nextY).toBe(52 + 180 + 24);
    expect(fillText).toHaveBeenCalledWith('LC', expect.any(Number), expect.any(Number));
    expect(fillText).toHaveBeenCalledWith('Relatório de Conta · Pix: pix@loja.com', expect.any(Number), expect.any(Number));
  });
});
