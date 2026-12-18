import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SalesPeriodSelectorCard } from '@/src/components/sales/analytics/SalesPeriodSelectorCard';

describe('SalesPeriodSelectorCard', () => {
  it('exibe totais do período e aciona troca de atalho', async () => {
    const user = userEvent.setup();
    const onSelectPreset = vi.fn();

    render(
      <SalesPeriodSelectorCard
        preset="current_month"
        effectiveStart="2026-06-01"
        effectiveEnd="2026-06-30"
        periodTotalSalesCents={15000}
        periodTotalSalesCount={3}
        onSelectPreset={onSelectPreset}
        onCustomDateChange={vi.fn()}
      />
    );

    expect(screen.getByText(/150,00/)).toBeInTheDocument();
    expect(screen.getByText('(3 vendas)')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '3 meses' }));
    expect(onSelectPreset).toHaveBeenCalledWith('3m');
  });
});
