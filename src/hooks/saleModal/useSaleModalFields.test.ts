import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useSaleModalFields } from '@/src/hooks/saleModal/useSaleModalFields';

describe('useSaleModalFields', () => {
  it('recalcula vencimento ao mudar data da venda até que o usuário edite o vencimento', () => {
    const { result } = renderHook(() => useSaleModalFields({ defaultCashMethod: 'pix' }));

    act(() => result.current.handleSaleDateChange('2026-03-10'));
    expect(result.current.dueDate).toBe('2026-04-01');

    act(() => result.current.handleDueDateChange('2026-04-15'));
    act(() => result.current.handleSaleDateChange('2026-05-10'));
    expect(result.current.dueDate).toBe('2026-04-15');

    act(() => {
      result.current.setDiscountMode('percent');
      result.current.setDiscountText('10');
      result.current.setNotes('Obs');
      result.current.resetFieldsForNextSale();
    });
    expect(result.current.discountMode).toBe('brl');
    expect(result.current.discountText).toBe('');
    expect(result.current.notes).toBe('');
  });
});
