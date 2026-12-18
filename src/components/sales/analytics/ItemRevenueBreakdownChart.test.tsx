import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ItemRevenueBreakdownChart } from '@/src/components/sales/analytics/ItemRevenueBreakdownChart';

describe('ItemRevenueBreakdownChart', () => {
  it('exibe ranking de itens vendidos e alterna escopo temporal', async () => {
    const user = userEvent.setup();
    const setItemChartScope = vi.fn();

    render(
      <ItemRevenueBreakdownChart
        itemChartScope="period"
        setItemChartScope={setItemChartScope}
        currentMonthRange={{ startDate: '2026-06-01', endDate: '2026-06-30' }}
        effectiveStart="2026-04-01"
        effectiveEnd="2026-06-30"
        itemRevenues={[{ key: 'bolo|un', name: 'Bolo', unit: 'un', totalQuantity: 5, totalCents: 25000, linesCount: 1 }]}
      />
    );

    expect(screen.getByText('Bolo')).toBeInTheDocument();
    expect(screen.getByText(/250,00/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Mês atual' }));
    expect(setItemChartScope).toHaveBeenCalledWith('current_month');
  });
});
