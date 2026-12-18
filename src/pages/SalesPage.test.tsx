import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/src/components/SalesAnalyticsCharts', () => ({
  SalesAnalyticsCharts: () => <div>Gráficos mockados</div>,
}));

import { SalesPage } from '@/src/pages/SalesPage';
import type { CustomerBalanceSummary, Sale } from '@/src/types/ledger';

const balances: CustomerBalanceSummary[] = [{
  customer: {
    id: 'c1', ownerId: 'u1', name: 'Ana Paula', phone: '11999990000',
    document: '', address: '', notes: '', creditLimitCents: 0, createdAtMs: 1, updatedAtMs: 1,
  },
  totalPurchasedCents: 5000, totalPaidCents: 0, balanceDueCents: 5000, overdueCents: 0,
  openSalesCount: 1, itemsCount: 1, lastSaleDate: '2026-01-05', lastPaymentDate: null,
  nextDueDate: '2026-01-20', status: 'em_dia', creditLimitExceeded: false,
}];

const sales: Sale[] = [{
  id: 's1', ownerId: 'u1', customerId: 'c1', customerNameSnapshot: 'Ana Paula',
  saleDate: '2026-01-05', dueDate: '2026-01-20', totalCents: 5000, itemCount: 1,
  status: 'open', notes: '', createdAtMs: 1, updatedAtMs: 1,
}];

describe('SalesPage', () => {
  it('exibe KPIs consolidados e alterna entre abas de Vendas, Itens e Pagamentos', async () => {
    const user = userEvent.setup();
    render(
      <SalesPage
        loading={false}
        canEdit
        balances={balances}
        products={[]}
        sales={sales}
        saleItems={[]}
        payments={[]}
        onNewSale={vi.fn()}
        onEditSale={vi.fn()}
        onRecordPayment={vi.fn()}
        onOpenReport={vi.fn()}
        onCancelSale={vi.fn(async () => undefined)}
        onDeleteSale={vi.fn(async () => undefined)}
        onDeletePayment={vi.fn(async () => undefined)}
      />
    );

    expect(screen.getByText('Total a Receber')).toBeInTheDocument();
    expect(screen.getByText('Gráficos mockados')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Pagamentos (0)' }));
    expect(screen.getByText(/Nenhum pagamento/i)).toBeInTheDocument();
  });
});
