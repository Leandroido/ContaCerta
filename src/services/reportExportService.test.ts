import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CustomerStatement } from '@/src/types/ledger';

const primitivesMocks = vi.hoisted(() => ({
  canvasToBlob: vi.fn(),
  loadImage: vi.fn(),
  triggerBlobDownload: vi.fn(),
}));

const layoutMocks = vi.hoisted(() => ({
  REPORT_WIDTH: 800,
  prepareStatementLayout: vi.fn(() => ({ totalHeight: 600 })),
}));

const headerMocks = vi.hoisted(() => ({
  renderStatementHeader: vi.fn(() => 180),
}));

const tableMocks = vi.hoisted(() => ({
  renderStatementSalesTable: vi.fn(),
}));

vi.mock('@/src/services/reportExport/canvasPrimitives', () => primitivesMocks);
vi.mock('@/src/services/reportExport/statementLayoutBuilder', () => layoutMocks);
vi.mock('@/src/services/reportExport/statementHeaderRenderer', () => headerMocks);
vi.mock('@/src/services/reportExport/statementTableRenderer', () => tableMocks);

import {
  renderStatementToJpgBlob,
  renderStatementToShareBlobs,
} from '@/src/services/reportExportService';

const fakeStatement = {
  summary: {
    customer: { id: 'c1', name: 'Maria' },
    balanceDueCents: 15000,
  },
  sales: [],
  saleItems: [],
  payments: [],
  ledgerEntries: [],
  generatedAtIso: '2026-03-10T00:00:00.000Z',
} as unknown as CustomerStatement;

describe('reportExportService', () => {
  let fakeCtx: { scale: ReturnType<typeof vi.fn>; fillRect: ReturnType<typeof vi.fn>; fillStyle: string };

  beforeEach(() => {
    vi.clearAllMocks();
    fakeCtx = { scale: vi.fn(), fillRect: vi.fn(), fillStyle: '' };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      fakeCtx as unknown as CanvasRenderingContext2D
    );
    primitivesMocks.canvasToBlob.mockImplementation(async (_canvas: HTMLCanvasElement, mime: string) =>
      new Blob(['img'], { type: mime })
    );
    primitivesMocks.loadImage.mockResolvedValue({ width: 100, height: 100 });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('gera blobs JPG e PNG simultaneamente com logo e fallback de nome', async () => {
    const result = await renderStatementToShareBlobs({
      statement: fakeStatement,
      workspaceName: '   ',
      workspaceLogo: 'data:image/png;base64,abc',
      workspacePixKey: '  pix@empresa.com  ',
    });

    expect(primitivesMocks.loadImage).toHaveBeenCalledWith('data:image/png;base64,abc');
    expect(headerMocks.renderStatementHeader).toHaveBeenCalledWith(
      expect.objectContaining({
        companyDisplayName: 'Minha Empresa',
        companyPixKey: 'pix@empresa.com',
        balanceDueCents: 15000,
      })
    );
    expect(tableMocks.renderStatementSalesTable).toHaveBeenCalledTimes(1);
    expect(result.jpgBlob.type).toBe('image/jpeg');
    expect(result.pngBlob.type).toBe('image/png');
  });

  it('gera blob JPG sem carregar logo quando workspaceLogo é null', async () => {
    const blob = await renderStatementToJpgBlob({
      statement: fakeStatement,
      workspaceName: 'Doce Sabor',
      workspaceLogo: null,
    });

    expect(primitivesMocks.loadImage).not.toHaveBeenCalled();
    expect(blob.type).toBe('image/jpeg');
  });

  it('lança erro quando o contexto 2D do canvas não está disponível', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);

    await expect(
      renderStatementToJpgBlob({
        statement: fakeStatement,
        workspaceName: 'Doce Sabor',
        workspaceLogo: null,
      })
    ).rejects.toThrow('Não foi possível inicializar a geração de imagem.');
  });
});
