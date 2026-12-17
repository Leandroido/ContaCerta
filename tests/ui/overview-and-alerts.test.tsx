import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CustomersPage } from '@/src/pages/CustomersPage';
import { DebtReportPage } from '@/src/pages/DebtReportPage';
import { OverviewPage } from '@/src/pages/OverviewPage';
import type { Customer, CustomerBalanceSummary } from '@/src/types/ledger';
import { addDaysISO, getTodayISODate } from '@/src/utils/ledger';

function makeCustomer(id: string, name: string, phone = ''): Customer {
  return {
    id,
    ownerId: 'u1',
    name,
    phone,
    document: '',
    address: '',
    notes: '',
    creditLimitCents: 0,
    createdAtMs: 1000,
    updatedAtMs: 1000,
  };
}

describe('Alertas de histórico parcial e cobrança rápida na Visão Geral', () => {
  const todayIso = getTodayISODate();
  const in3DaysIso = addDaysISO(todayIso, 3);
  const in15DaysIso = addDaysISO(todayIso, 15);
  const pastIso = addDaysISO(todayIso, -4);

  const overdueBalance: CustomerBalanceSummary = {
    customer: makeCustomer('c_overdue', 'Ana Atrasada', '(11) 98888-1111'),
    totalPurchasedCents: 12000,
    totalPaidCents: 0,
    balanceDueCents: 12000,
    overdueCents: 12000,
    openSalesCount: 1,
    itemsCount: 1,
    lastSaleDate: pastIso,
    lastPaymentDate: null,
    nextDueDate: pastIso,
    creditLimitExceeded: false,
    status: 'em_atraso',
  };

  const dueSoonBalance: CustomerBalanceSummary = {
    customer: makeCustomer('c_soon', 'Bruno Vencendo', '(11) 97777-2222'),
    totalPurchasedCents: 8000,
    totalPaidCents: 0,
    balanceDueCents: 8000,
    overdueCents: 0,
    openSalesCount: 1,
    itemsCount: 1,
    lastSaleDate: todayIso,
    lastPaymentDate: null,
    nextDueDate: in3DaysIso,
    creditLimitExceeded: false,
    status: 'em_dia',
  };

  const futureBalance: CustomerBalanceSummary = {
    customer: makeCustomer('c_future', 'Carla Futura'),
    totalPurchasedCents: 5000,
    totalPaidCents: 0,
    balanceDueCents: 5000,
    overdueCents: 0,
    openSalesCount: 1,
    itemsCount: 1,
    lastSaleDate: todayIso,
    lastPaymentDate: null,
    nextDueDate: in15DaysIso,
    creditLimitExceeded: false,
    status: 'em_dia',
  };

  it('filtra clientes por Em atraso e gera link de cobrança WhatsApp com Pix', async () => {
    const user = userEvent.setup();
    const onLoadOlderHistory = vi.fn().mockResolvedValue(undefined);

    render(
      <OverviewPage
        loading={false}
        canEdit={true}
        workspaceName="Padaria Central"
        workspacePixKey="pix@padaria.com"
        balances={[overdueBalance, dueSoonBalance, futureBalance]}
        pendingInvites={[]}
        hasAnyData={true}
        hasTruncatedHistory={true}
        loadingOlderHistory={false}
        onLoadOlderHistory={onLoadOlderHistory}
        onNavigate={vi.fn()}
        onOpenReport={vi.fn()}
        onNewSale={vi.fn()}
        onRecordPayment={vi.fn()}
        onCreateCustomer={vi.fn().mockResolvedValue('c_new')}
        onAcceptInvite={vi.fn().mockResolvedValue(undefined)}
        onSeedSampleData={vi.fn().mockResolvedValue(undefined)}
      />
    );

    await user.click(screen.getByRole('button', { name: /Carregar registros antigos/i }));
    expect(onLoadOlderHistory).toHaveBeenCalledTimes(1);

    expect(screen.getAllByText('Ana Atrasada').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Bruno Vencendo').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Carla Futura').length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: /Vencendo em 7 dias/i })).not.toBeInTheDocument();

    const waLinks = screen.getAllByRole('link', { name: /Cobrar Bruno Vencendo no WhatsApp/i });
    expect(waLinks[0]).toHaveAttribute('target', '_blank');
    expect(waLinks[0]).toHaveAttribute('rel', 'noopener noreferrer');
    const href = decodeURIComponent(waLinks[0].getAttribute('href') ?? '');
    expect(href).toContain('https://wa.me/5511977772222?text=');
    expect(href).toContain('Padaria Central');
    expect(href).toContain('80,00');
    expect(href).toContain('pix@padaria.com');

    await user.click(screen.getByRole('button', { name: /Em atraso \(1\)/i }));
    expect(screen.getAllByText('Ana Atrasada').length).toBeGreaterThan(0);
    expect(screen.queryByText('Bruno Vencendo')).not.toBeInTheDocument();
    expect(screen.queryByText('Carla Futura')).not.toBeInTheDocument();
  });

  it('exibe alerta de histórico parcial também nas páginas de Clientes e Relatório', async () => {
    const user = userEvent.setup();
    const onLoadCustomersOlder = vi.fn().mockResolvedValue(undefined);
    const onLoadReportOlder = vi.fn().mockResolvedValue(undefined);

    const { unmount } = render(
      <CustomersPage
        loading={false}
        canEdit={true}
        balances={[dueSoonBalance]}
        onCreateCustomer={vi.fn().mockResolvedValue('c_new')}
        onUpdateCustomer={vi.fn().mockResolvedValue(undefined)}
        onDeleteCustomer={vi.fn().mockResolvedValue(undefined)}
        onOpenReport={vi.fn()}
        onRecordPayment={vi.fn()}
        hasTruncatedHistory={true}
        loadingOlderHistory={false}
        onLoadOlderHistory={onLoadCustomersOlder}
      />
    );

    await user.click(screen.getByRole('button', { name: /Carregar registros antigos/i }));
    expect(onLoadCustomersOlder).toHaveBeenCalledTimes(1);
    unmount();

    render(
      <DebtReportPage
        loading={false}
        canEdit={true}
        workspaceName="Padaria Central"
        workspaceLogo={null}
        balances={[dueSoonBalance]}
        sales={[]}
        saleItems={[]}
        payments={[]}
        selectedCustomerId="c_soon"
        onSelectCustomer={vi.fn()}
        onRecordPayment={vi.fn()}
        onEditSale={vi.fn()}
        hasTruncatedHistory={true}
        loadingOlderHistory={false}
        onLoadOlderHistory={onLoadReportOlder}
      />
    );

    await user.click(screen.getByRole('button', { name: /Carregar registros antigos/i }));
    expect(onLoadReportOlder).toHaveBeenCalledTimes(1);
  });
});
