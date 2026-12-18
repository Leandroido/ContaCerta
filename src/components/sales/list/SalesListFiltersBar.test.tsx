import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SalesListFiltersBar } from '@/src/components/sales/list/SalesListFiltersBar';

describe('SalesListFiltersBar', () => {
  it('exibe total de vendas e limpa filtro de período', async () => {
    const user = userEvent.setup();
    const setSalesStartDate = vi.fn();
    const setSalesEndDate = vi.fn();

    render(
      <SalesListFiltersBar
        salesStartDate="2026-06-01"
        setSalesStartDate={setSalesStartDate}
        salesEndDate="2026-06-30"
        setSalesEndDate={setSalesEndDate}
        filteredSalesTotals={{ activeCount: 2, totalCents: 12000 }}
      />
    );

    expect(screen.getByText(/120,00/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Limpar período' }));
    expect(setSalesStartDate).toHaveBeenCalledWith('');
    expect(setSalesEndDate).toHaveBeenCalledWith('');
  });
});
