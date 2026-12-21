import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useSalesRowActions } from '@/src/hooks/useSalesRowActions';

describe('useSalesRowActions', () => {
  it('executa exclusão/cancelamento/estorno e captura erros com segurança', async () => {
    const onCancelSale = vi.fn(async () => { throw new Error('Falha ao cancelar'); });
    const onDeleteSale = vi.fn(async () => undefined);
    const onDeletePayment = vi.fn(async () => undefined);

    const { result } = renderHook(() => useSalesRowActions({ onCancelSale, onDeleteSale, onDeletePayment }));

    act(() => {
      result.current.setConfirmDeleteSaleId('s1');
      result.current.setConfirmDeletePaymentId('p1');
    });

    await act(async () => {
      await result.current.handleSafeDeleteSale('s1');
      await result.current.handleSafeDeletePayment('p1');
      await result.current.handleSafeCancelSale('s2');
    });

    expect(onDeleteSale).toHaveBeenCalledWith('s1');
    expect(onDeletePayment).toHaveBeenCalledWith('p1');
    expect(result.current.confirmDeleteSaleId).toBeNull();
    expect(result.current.confirmDeletePaymentId).toBeNull();
    expect(result.current.actionError).toBe('Falha ao cancelar');
  });

  it('usa mensagens padrão para rejeições não-Error e limpa erro ao cancelar com sucesso', async () => {
    const onCancelSale = vi.fn(async () => undefined);
    const onDeleteSale = vi.fn(async () => { throw 'erro desconhecido'; });
    const onDeletePayment = vi.fn(async () => { throw 'falha desconhecida'; });

    const { result } = renderHook(() => useSalesRowActions({ onCancelSale, onDeleteSale, onDeletePayment }));

    await act(async () => {
      await result.current.handleSafeDeleteSale('s1');
    });
    expect(result.current.actionError).toBe('Erro ao excluir venda.');

    await act(async () => {
      await result.current.handleSafeDeletePayment('p1');
    });
    expect(result.current.actionError).toBe('Erro ao estornar pagamento.');

    await act(async () => {
      await result.current.handleSafeCancelSale('s2');
    });
    expect(onCancelSale).toHaveBeenCalledWith('s2');
    expect(result.current.actionError).toBeNull();
  });
});
