import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useSaleModalForm } from '@/src/hooks/useSaleModalForm';

describe('useSaleModalForm', () => {
  it('compõe catálogo, seleção de cliente, totais e fechamento limpo', () => {
    const onClose = vi.fn();
    const { result } = renderHook(() =>
      useSaleModalForm({
        open: true,
        onClose,
        balances: [],
        products: [],
        onCreateSale: vi.fn(async () => 's1'),
      })
    );

    expect(result.current.isEditing).toBe(false);
    expect(result.current.isCashSale).toBe(false);
    expect(result.current.totalCents).toBe(0);

    act(() => result.current.setSaleType('cash'));
    expect(result.current.isCashSale).toBe(true);

    act(() => result.current.handleClose());
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
