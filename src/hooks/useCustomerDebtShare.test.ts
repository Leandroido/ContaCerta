import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { CustomerBalanceSummary } from '@/src/types/ledger';

const shareMocks = vi.hoisted(() => ({
  shareStatementViaNavigatorOrPreview: vi.fn(),
  copyShareImageOrFallbackText: vi.fn(),
}));

vi.mock('@/src/utils/share/debtShareActions', () => ({
  shareStatementViaNavigatorOrPreview: shareMocks.shareStatementViaNavigatorOrPreview,
}));

vi.mock('@/src/utils/share/debtShareText', () => ({
  copyShareImageOrFallbackText: shareMocks.copyShareImageOrFallbackText,
}));

import { useCustomerDebtShare } from './useCustomerDebtShare';

const balances: CustomerBalanceSummary[] = [
  {
    customer: {
      id: 'c-1',
      ownerId: 'ws-1',
      name: 'Maria Silva',
      phone: '11999999999',
      document: '',
      address: '',
      notes: '',
      creditLimitCents: 0,
      createdAtMs: 1,
      updatedAtMs: 1,
    },
    totalPurchasedCents: 5000,
    totalPaidCents: 1000,
    balanceDueCents: 4000,
    overdueCents: 0,
    openSalesCount: 1,
    itemsCount: 1,
    lastSaleDate: '2026-03-01',
    lastPaymentDate: null,
    nextDueDate: null,
    status: 'em_dia',
    creditLimitExceeded: false,
  },
];

describe('useCustomerDebtShare', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('URL', { revokeObjectURL: vi.fn(), createObjectURL: vi.fn(() => 'blob:mock') });
  });

  it('abre modal de pré-visualização quando compartilhamento nativo não está disponível e copia imagem', async () => {
    shareMocks.shareStatementViaNavigatorOrPreview.mockResolvedValueOnce({
      previewUrl: 'blob:preview',
      pngBlob: new Blob(['img'], { type: 'image/png' }),
      waUrl: 'https://wa.me/5511999999999',
      summaryText: 'Resumo',
      customerName: 'Maria Silva',
    });
    shareMocks.copyShareImageOrFallbackText.mockResolvedValueOnce({ copiedImage: true });

    const { result } = renderHook(() =>
      useCustomerDebtShare({
        workspaceName: 'Doce Vida',
        workspaceLogo: null,
        balances,
        sales: [],
        saleItems: [],
        payments: [],
      })
    );

    await act(async () => {
      await result.current.shareCustomerDebt('c-1');
    });

    expect(result.current.shareModal?.customerName).toBe('Maria Silva');
    expect(result.current.sharingCustomerId).toBeNull();

    await act(async () => {
      await result.current.handleCopyModalImage();
    });

    expect(result.current.copiedImage).toBe(true);
  });

  it('ignora cliente sem saldo devedor e captura erro na geração', async () => {
    shareMocks.shareStatementViaNavigatorOrPreview.mockRejectedValueOnce(new Error('Falha canvas'));

    const { result } = renderHook(() =>
      useCustomerDebtShare({
        workspaceName: 'Doce Vida',
        workspaceLogo: null,
        balances,
        sales: [],
        saleItems: [],
        payments: [],
      })
    );

    await act(async () => {
      await result.current.shareCustomerDebt('inexistente');
    });
    expect(shareMocks.shareStatementViaNavigatorOrPreview).not.toHaveBeenCalled();

    await act(async () => {
      await result.current.shareCustomerDebt('c-1');
    });
    expect(result.current.actionFeedback).toEqual({ type: 'error', text: 'Falha canvas' });
  });

  it('fecha modal de prévia e propaga feedback de fallback na cópia', async () => {
    shareMocks.shareStatementViaNavigatorOrPreview.mockResolvedValueOnce({
      previewUrl: 'blob:preview',
      pngBlob: new Blob(['img'], { type: 'image/png' }),
      waUrl: 'https://wa.me/5511999999999',
      summaryText: 'Resumo',
      customerName: 'Maria Silva',
    });
    shareMocks.copyShareImageOrFallbackText.mockResolvedValueOnce({
      copiedImage: false,
      feedback: { type: 'info', text: 'Resumo copiado em texto.' },
    });

    const { result } = renderHook(() =>
      useCustomerDebtShare({
        workspaceName: 'Doce Vida',
        workspaceLogo: null,
        balances,
        sales: [],
        saleItems: [],
        payments: [],
      })
    );

    await act(async () => {
      await result.current.shareCustomerDebt('c-1');
    });

    await act(async () => {
      await result.current.handleCopyModalImage();
    });

    expect(result.current.actionFeedback).toEqual({ type: 'info', text: 'Resumo copiado em texto.' });

    act(() => {
      result.current.closeShareModal();
    });
    expect(result.current.shareModal).toBeNull();
    expect(result.current.copiedImage).toBe(false);
  });
});
