import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SalesItemsMobileList } from '@/src/components/sales/items/SalesItemsMobileList';
import type { CustomerBalanceSummary, SaleItem } from '@/src/types/ledger';

describe('SalesItemsMobileList', () => {
  it('renderiza item vencido e aciona edição/exclusão', async () => {
    const user = userEvent.setup();
    const onEditSale = vi.fn();
    const setConfirmDeleteSaleId = vi.fn();
    const item: SaleItem = {
      id: 'si1', ownerId: 'u1', saleId: 's1', customerId: 'c1', productId: 'p1',
      productNameSnapshot: 'Torta', unitSnapshot: 'un', quantity: 2, unitPriceCents: 1500,
      subtotalCents: 3000, saleDate: '2026-01-01', dueDate: '2026-01-05', createdAtMs: 1,
    };
    const customerMap = new Map<string, CustomerBalanceSummary>([
      ['c1', {
        customer: { id: 'c1', ownerId: 'u1', name: 'Ana', phone: '', address: '', document: '', notes: '', creditLimitCents: 0, createdAtMs: 1, updatedAtMs: 1 },
        totalPurchasedCents: 3000, totalPaidCents: 0, balanceDueCents: 3000, overdueCents: 3000,
        openSalesCount: 1, itemsCount: 1, lastSaleDate: '2026-01-01', lastPaymentDate: null,
        nextDueDate: '2026-01-05', status: 'em_atraso', creditLimitExceeded: false,
      }],
    ]);

    render(
      <SalesItemsMobileList
        filteredItems={[item]} customerMap={customerMap} todayIso="2026-01-10" canEdit={true}
        confirmDeleteSaleId={null} setConfirmDeleteSaleId={setConfirmDeleteSaleId}
        onSelectCustomer={vi.fn()} onEditSale={onEditSale} onDeleteSale={vi.fn(async () => undefined)}
      />
    );

    expect(screen.getByText('Torta')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Editar venda' }));
    expect(onEditSale).toHaveBeenCalledWith('s1');
    await user.click(screen.getByRole('button', { name: 'Excluir venda' }));
    expect(setConfirmDeleteSaleId).toHaveBeenCalledWith('item-si1');
  });
});
