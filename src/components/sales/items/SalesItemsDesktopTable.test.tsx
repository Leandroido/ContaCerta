import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SalesItemsDesktopTable } from '@/src/components/sales/items/SalesItemsDesktopTable';
import type { CustomerBalanceSummary, SaleItem } from '@/src/types/ledger';

describe('SalesItemsDesktopTable', () => {
  it('permite abrir cliente e confirmar exclusão de venda na tabela', async () => {
    const user = userEvent.setup();
    const onSelectCustomer = vi.fn();
    const onDeleteSale = vi.fn(async () => undefined);
    const item: SaleItem = {
      id: 'si1', ownerId: 'u1', saleId: 's1', customerId: 'c1', productId: 'p1',
      productNameSnapshot: 'Pão', unitSnapshot: 'un', quantity: 1, unitPriceCents: 1000,
      subtotalCents: 1000, saleDate: '2026-01-01', dueDate: '2026-01-20', createdAtMs: 1,
    };
    const customerMap = new Map<string, CustomerBalanceSummary>([
      ['c1', {
        customer: { id: 'c1', ownerId: 'u1', name: 'Carlos', phone: '', address: '', document: '', notes: '', creditLimitCents: 0, createdAtMs: 1, updatedAtMs: 1 },
        totalPurchasedCents: 1000, totalPaidCents: 0, balanceDueCents: 1000, overdueCents: 0,
        openSalesCount: 1, itemsCount: 1, lastSaleDate: '2026-01-01', lastPaymentDate: null,
        nextDueDate: '2026-01-20', status: 'em_dia', creditLimitExceeded: false,
      }],
    ]);

    render(
      <SalesItemsDesktopTable
        filteredItems={[item]} customerMap={customerMap} todayIso="2026-01-10" canEdit={true}
        confirmDeleteSaleId="item-si1" setConfirmDeleteSaleId={vi.fn()}
        onSelectCustomer={onSelectCustomer} onEditSale={vi.fn()} onDeleteSale={onDeleteSale}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Carlos' }));
    expect(onSelectCustomer).toHaveBeenCalledWith('c1');
    await user.click(screen.getByRole('button', { name: 'Excluir venda' }));
    expect(onDeleteSale).toHaveBeenCalledWith('s1');
  });
});
