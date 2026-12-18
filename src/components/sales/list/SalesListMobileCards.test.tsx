import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SalesListMobileCards } from '@/src/components/sales/list/SalesListMobileCards';
import type { Sale } from '@/src/types/ledger';

describe('SalesListMobileCards', () => {
  it('exibe desconto da venda e aciona edição e cancelamento', async () => {
    const user = userEvent.setup();
    const onEditSale = vi.fn();
    const onCancelSale = vi.fn(async () => undefined);
    const sale: Sale = {
      id: 's1', ownerId: 'u1', customerId: 'c1', customerNameSnapshot: 'Ana',
      saleDate: '2026-06-01', dueDate: '2026-06-15', totalCents: 9000, discountCents: 1000,
      itemCount: 2, notes: 'Entrega rápida', status: 'open', createdAtMs: 1, updatedAtMs: 1,
    };

    render(
      <SalesListMobileCards
        canEdit={true} filteredSales={[sale]} confirmDeleteSaleId={null}
        setConfirmDeleteSaleId={vi.fn()} onEditSale={onEditSale}
        onCancelSale={onCancelSale} onDeleteSale={vi.fn(async () => undefined)}
      />
    );

    expect(screen.getByText(/Desc\.:/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Editar' }));
    expect(onEditSale).toHaveBeenCalledWith('s1');
    await user.click(screen.getByRole('button', { name: 'Cancelar venda' }));
    expect(onCancelSale).toHaveBeenCalledWith('s1');
  });
});
