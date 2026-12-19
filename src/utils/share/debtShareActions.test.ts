import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CustomerStatement } from '@/src/types/ledger';

const shareMocks = vi.hoisted(() => ({
  renderStatementToShareBlobs: vi.fn(),
  formatPhoneForWhatsApp: vi.fn((p: string) => (p ? `55${p.replace(/\D/g, '')}` : '')),
}));

vi.mock('@/src/services/reportExportService', () => shareMocks);

import { shareStatementViaNavigatorOrPreview } from './debtShareActions';

const sampleStatement = {
  summary: {
    customer: {
      id: 'c-1',
      ownerId: 'ws-1',
      name: 'João da Silva',
      phone: '11999998888',
      document: '',
      address: '',
      notes: '',
      creditLimitCents: 0,
      createdAtMs: 1,
      updatedAtMs: 1,
    },
    balanceDueCents: 5000,
    totalPurchasedCents: 5000,
    totalPaidCents: 0,
    overdueCents: 0,
    openSalesCount: 1,
  },
  openLines: [],
  recentPayments: [],
} as unknown as CustomerStatement;

describe('debtShareActions', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('retorna estado de modal de pré-visualização quando Web Share API não está disponível', async () => {
    const jpgBlob = new Blob(['jpg'], { type: 'image/jpeg' });
    const pngBlob = new Blob(['png'], { type: 'image/png' });
    shareMocks.renderStatementToShareBlobs.mockResolvedValue({ jpgBlob, pngBlob });
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview-1');
    const onRecordContact = vi.fn().mockResolvedValue(undefined);

    Object.defineProperty(navigator, 'share', { configurable: true, value: undefined });

    const res = await shareStatementViaNavigatorOrPreview({
      statement: sampleStatement,
      workspaceName: 'Padaria',
      workspaceLogo: null,
      onRecordContact,
    });

    expect(typeof res).toBe('object');
    if (typeof res === 'object') {
      expect(res.previewUrl).toBe('blob:preview-1');
      expect(res.customerName).toBe('João da Silva');
    }
    expect(onRecordContact).toHaveBeenCalledTimes(1);
  });

  it('retorna shared ao concluir envio via Web Share API e aborted em AbortError', async () => {
    const jpgBlob = new Blob(['jpg'], { type: 'image/jpeg' });
    const pngBlob = new Blob(['png'], { type: 'image/png' });
    shareMocks.renderStatementToShareBlobs.mockResolvedValue({ jpgBlob, pngBlob });
    const onRecordContact = vi.fn().mockRejectedValue(new Error('falha silenciosa'));

    const shareMock = vi.fn().mockResolvedValueOnce(undefined);
    Object.defineProperty(navigator, 'share', { configurable: true, value: shareMock });
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });

    const shared = await shareStatementViaNavigatorOrPreview({
      statement: sampleStatement,
      workspaceName: 'Padaria',
      workspaceLogo: null,
      onRecordContact,
    });
    expect(shared).toBe('shared');
    expect(shareMock).toHaveBeenCalledTimes(1);

    const abortErr = new Error('cancelado');
    abortErr.name = 'AbortError';
    shareMock.mockRejectedValueOnce(abortErr);

    const aborted = await shareStatementViaNavigatorOrPreview({
      statement: sampleStatement,
      workspaceName: 'Padaria',
      workspaceLogo: null,
    });
    expect(aborted).toBe('aborted');
  });
});
