import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SalesItemsFiltersBar } from '@/src/components/sales/items/SalesItemsFiltersBar';

describe('SalesItemsFiltersBar', () => {
  it('exibe totais, permite selecionar produto e limpar filtros', async () => {
    const user = userEvent.setup();
    const setItemsStartDate = vi.fn();
    const setItemsEndDate = vi.fn();
    const setSelectedItemFilter = vi.fn();

    render(
      <SalesItemsFiltersBar
        itemsStartDate="2026-01-01"
        setItemsStartDate={setItemsStartDate}
        itemsEndDate=""
        setItemsEndDate={setItemsEndDate}
        selectedItemFilter="all"
        setSelectedItemFilter={setSelectedItemFilter}
        distinctProductNames={['Bolo', 'Pão']}
        filteredItemsTotals={{ totalQuantity: 3, totalCents: 4500, distinctUnits: ['un'] }}
      />
    );

    expect(screen.getByText(/3 un/)).toBeInTheDocument();
    expect(screen.getByText(/45,00/)).toBeInTheDocument();
    await user.selectOptions(screen.getByRole('combobox'), 'Bolo');
    expect(setSelectedItemFilter).toHaveBeenCalledWith('Bolo');
    await user.click(screen.getByRole('button', { name: 'Limpar filtros' }));
    expect(setItemsStartDate).toHaveBeenCalledWith('');
    expect(setItemsEndDate).toHaveBeenCalledWith('');
  });
});
