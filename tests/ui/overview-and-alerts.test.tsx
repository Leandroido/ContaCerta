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

  it('oferece atalhos de Nova Venda e Cobrar no WhatsApp na página de Clientes', async () => {
    const user = userEvent.setup();
    const onNewSale = vi.fn();
    const settledBalance: CustomerBalanceSummary = {
      customer: makeCustomer('c_quitado', 'Diego Quitado', '(11) 96666-3333'),
      totalPurchasedCents: 4000,
      totalPaidCents: 4000,
      balanceDueCents: 0,
      overdueCents: 0,
      openSalesCount: 0,
      itemsCount: 1,
      lastSaleDate: todayIso,
      lastPaymentDate: todayIso,
      nextDueDate: null,
      creditLimitExceeded: false,
      status: 'quitado',
    };

    render(
      <CustomersPage
        loading={false}
        canEdit={true}
        workspaceName="Padaria Central"
        workspacePixKey="pix@padaria.com"
        balances={[overdueBalance, settledBalance]}
        onCreateCustomer={vi.fn().mockResolvedValue('c_new')}
        onUpdateCustomer={vi.fn().mockResolvedValue(undefined)}
        onDeleteCustomer={vi.fn().mockResolvedValue(undefined)}
        onNewSale={onNewSale}
        onOpenReport={vi.fn()}
        onRecordPayment={vi.fn()}
      />
    );

    const newSaleButtons = screen.getAllByRole('button', { name: /Nova venda para Ana Atrasada/i });
    await user.click(newSaleButtons[0]);
    expect(onNewSale).toHaveBeenCalledWith('c_overdue');

    const waLinks = screen.getAllByRole('link', { name: /Cobrar Ana Atrasada no WhatsApp/i });
    expect(waLinks.length).toBeGreaterThan(0);
    const href = decodeURIComponent(waLinks[0].getAttribute('href') ?? '');
    expect(href).toContain('https://wa.me/5511988881111?text=');
    expect(href).toContain('Padaria Central');
    expect(href).toContain('120,00');
    expect(href).toContain('pix@padaria.com');

    expect(screen.queryByRole('link', { name: /Cobrar Diego Quitado no WhatsApp/i })).not.toBeInTheDocument();
  });

  it('aciona onShareWhatsApp para gerar imagem e compartilhar nas páginas de Visão Geral e Clientes', async () => {
    const user = userEvent.setup();
    const onShareOverview = vi.fn();
    const onShareCustomers = vi.fn();

    const { unmount } = render(
      <OverviewPage
        loading={false}
        canEdit={true}
        workspaceName="Padaria Central"
        workspacePixKey="pix@padaria.com"
        balances={[overdueBalance]}
        pendingInvites={[]}
        hasAnyData={true}
        onNavigate={vi.fn()}
        onOpenReport={vi.fn()}
        onNewSale={vi.fn()}
        onRecordPayment={vi.fn()}
        onShareWhatsApp={onShareOverview}
        onCreateCustomer={vi.fn().mockResolvedValue('c_new')}
        onAcceptInvite={vi.fn().mockResolvedValue(undefined)}
        onSeedSampleData={vi.fn().mockResolvedValue(undefined)}
      />
    );

    const overviewButtons = screen.getAllByRole('button', { name: /Cobrar Ana Atrasada no WhatsApp/i });
    expect(overviewButtons.length).toBeGreaterThan(0);
    await user.click(overviewButtons[0]);
    expect(onShareOverview).toHaveBeenCalledWith('c_overdue');
    unmount();

    render(
      <CustomersPage
        loading={false}
        canEdit={true}
        workspaceName="Padaria Central"
        workspacePixKey="pix@padaria.com"
        balances={[overdueBalance]}
        onCreateCustomer={vi.fn().mockResolvedValue('c_new')}
        onUpdateCustomer={vi.fn().mockResolvedValue(undefined)}
        onDeleteCustomer={vi.fn().mockResolvedValue(undefined)}
        onOpenReport={vi.fn()}
        onRecordPayment={vi.fn()}
        onShareWhatsApp={onShareCustomers}
      />
    );

    const customerButtons = screen.getAllByRole('button', { name: /Cobrar Ana Atrasada no WhatsApp/i });
    expect(customerButtons.length).toBeGreaterThan(0);
    await user.click(customerButtons[0]);
    expect(onShareCustomers).toHaveBeenCalledWith('c_overdue');
  });

  it('exibe a data da cobrança na tela principal substituindo o status no mobile e mantendo ambos no desktop', () => {
    const chargedOverdueBalance: CustomerBalanceSummary = {
      ...overdueBalance,
      customer: {
        ...overdueBalance.customer,
        lastContactDate: '2026-12-17',
        lastContactNote: 'Cobrança WhatsApp',
      },
    };
    const chargedOnTimeBalance: CustomerBalanceSummary = {
      ...dueSoonBalance,
      customer: {
        ...dueSoonBalance.customer,
        lastContactDate: '2026-12-16',
        lastContactNote: 'Cobrança WhatsApp',
      },
    };

    render(
      <OverviewPage
        loading={false}
        canEdit={true}
        workspaceName="Padaria Central"
        workspacePixKey="pix@padaria.com"
        balances={[chargedOverdueBalance, chargedOnTimeBalance]}
        pendingInvites={[]}
        hasAnyData={true}
        onNavigate={vi.fn()}
        onOpenReport={vi.fn()}
        onNewSale={vi.fn()}
        onRecordPayment={vi.fn()}
        onCreateCustomer={vi.fn().mockResolvedValue('c_new')}
        onAcceptInvite={vi.fn().mockResolvedValue(undefined)}
        onSeedSampleData={vi.fn().mockResolvedValue(undefined)}
      />
    );

    // Cada cliente cobrado mostra "Cobrado em DD/MM/AAAA" no card mobile e na tabela desktop (2 ocorrências)
    expect(screen.getAllByText('Cobrado em 17/12/2026')).toHaveLength(2);
    expect(screen.getAllByText('Cobrado em 16/12/2026')).toHaveLength(2);

    // No mobile o texto de cobrança substitui "Em atraso" e "Em dia", então esses textos ficam apenas no desktop (1 ocorrência cada)
    expect(screen.getAllByText(/Em atraso \(R\$\s*120,00\)/i)).toHaveLength(1);
    expect(screen.getAllByText('Em dia')).toHaveLength(1);
  });
});

