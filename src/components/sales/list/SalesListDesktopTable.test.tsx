import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SalesListDesktopTable } from '@/src/components/sales/list/SalesListDesktopTable';
import type { Sale } from '@/src/types/ledger';

describe('SalesListDesktopTable', () => {
  it('permite confirmar exclusão de venda na tabela desktop', async () => {
    const user = userEvent.setup();
    const onDeleteSale = vi.fn(async () => undefined);
    const sale: Sale = {
      id: 's1', ownerId: 'u1', customerId: 'c1', customerNameSnapshot: 'Carlos',
      saleDate: '2026-06-01', dueDate: '2026-06-15', totalCents: 5000,
      itemCount: 1, notes: '', status: 'open', createdAtMs: 1, updatedAtMs: 1,
    };

    render(
      <SalesListDesktopTable
        canEdit={true} filteredSales={[sale]} confirmDeleteSaleId="s1"
        setConfirmDeleteSaleId={vi.fn()} onEditSale={vi.fn()}
        onCancelSale={vi.fn(async () => undefined)} onDeleteSale={onDeleteSale}
      />
    );

    expect(screen.getByText('Carlos')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Excluir' }));
    expect(onDeleteSale).toHaveBeenCalledWith('s1');
  });
});
