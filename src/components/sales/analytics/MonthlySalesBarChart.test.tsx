import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MonthlySalesBarChart } from '@/src/components/sales/analytics/MonthlySalesBarChart';

describe('MonthlySalesBarChart', () => {
  it('renderiza barras mensais e permite selecionar um mês para inspeção', async () => {
    const user = userEvent.setup();
    const onSelectMonth = vi.fn();
    const points = [
      { monthKey: '2026-05', label: 'Mai', fullLabel: 'Maio/2026', totalCents: 10000, salesCount: 2 },
      { monthKey: '2026-06', label: 'Jun', fullLabel: 'Junho/2026', totalCents: 20000, salesCount: 4 },
    ];

    render(
      <MonthlySalesBarChart
        preset="3m"
        monthlySales={points}
        periodTotalSalesCount={6}
        inspectedSalesMonth={points[1]}
        onSelectMonth={onSelectMonth}
      />
    );

    expect(screen.getByText('Junho/2026')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Maio\/2026/ }));
    expect(onSelectMonth).toHaveBeenCalledWith('2026-05');
  });
});
