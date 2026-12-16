import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SaleModal } from '@/src/components/SaleModal';
import { SalesPage } from '@/src/pages/SalesPage';
import type {
  Customer,
  CustomerBalanceSummary,
  Product,
  Sale,
  SaleItem,
  WorkspacePaymentMethod,
} from '@/src/types/ledger';

const sampleCustomers: Customer[] = [
  {
    id: 'cust_1',
    ownerId: 'u1',
    name: 'Mariana Souza',
    phone: '(11) 99999-1111',
    document: '',
    address: '',
    notes: '',
    creditLimitCents: 10000,
    createdAtMs: 1000,
    updatedAtMs: 1000,
  },
];

const sampleBalances: CustomerBalanceSummary[] = [
  {
    customer: sampleCustomers[0],
    totalPurchasedCents: 6000,
    totalPaidCents: 0,
    balanceDueCents: 6000,
    overdueCents: 0,
    openSalesCount: 1,
    itemsCount: 1,
    lastSaleDate: '2026-12-16',
    lastPaymentDate: null,
    nextDueDate: '2026-12-30',
    creditLimitExceeded: false,
    status: 'em_dia',
  },
];

const sampleProducts: Product[] = [
  {
    id: 'prod_1',
    ownerId: 'u1',
    name: 'Bolo de Cenoura',
    sku: 'BOL-1',
    category: 'Confeitaria',
    unit: 'un',
    unitPriceCents: 5000,
    costPriceCents: 2000,
    active: true,
    showInSales: true,
    createdAtMs: 1000,
    updatedAtMs: 1000,
  },
];

const samplePaymentMethods: WorkspacePaymentMethod[] = [
  { id: 'pm_pix', ownerId: 'u1', code: 'pix', label: 'Pix', active: true, createdAtMs: 1, updatedAtMs: 1 },
  { id: 'pm_din', ownerId: 'u1', code: 'dinheiro', label: 'Dinheiro', active: true, createdAtMs: 1, updatedAtMs: 1 },
];

describe('Fluxos principais de Vendas e Gráficos (SaleModal e SalesPage)', () => {
  it('registra venda a prazo com alerta de limite de crédito e desconto percentual', async () => {
    const user = userEvent.setup();
    const onCreateSale = vi.fn().mockResolvedValue('sale_new_1');
    const onClose = vi.fn();

    render(
      <SaleModal
        open={true}
        onClose={onClose}
        balances={sampleBalances}
        products={sampleProducts}
        paymentMethods={samplePaymentMethods}
        onCreateSale={onCreateSale}
      />
    );

    const customerInput = screen.getByLabelText('Buscar cliente');
    await user.click(customerInput);
    await user.click(screen.getByRole('button', { name: /Mariana Souza/i }));

    const productSelect = screen.getByRole('combobox');
    await user.selectOptions(productSelect, 'prod_1');

    // Saldo atual 60,00 + 50,00 = 110,00 > limite 100,00
    expect(screen.getByText(/Atenção ao limite de crédito:/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '%' }));
    await user.type(screen.getByLabelText('Desconto no total'), '10');

    expect(screen.getByText(/R\$\s*45,00/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Registrar Venda' }));

    expect(onCreateSale).toHaveBeenCalledTimes(1);
    const payload = onCreateSale.mock.calls[0][0];
    expect(payload.customerId).toBe('cust_1');
    expect(payload.discountCents).toBe(500);
    expect(payload.items[0].productId).toBe('prod_1');
    expect(payload.cashPayment).toBeUndefined();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('registra venda à vista mantendo o modal aberto ao usar Registrar Venda e Nova', async () => {
    const user = userEvent.setup();
    const onCreateSale = vi.fn().mockResolvedValue('sale_cash_1');
    const onClose = vi.fn();

    render(
      <SaleModal
        open={true}
        onClose={onClose}
        balances={sampleBalances}
        products={sampleProducts}
        paymentMethods={samplePaymentMethods}
        initialCustomerId="cust_1"
        onCreateSale={onCreateSale}
      />
    );

    await user.click(screen.getByRole('button', { name: 'À vista' }));
    expect(screen.getByText(/Baixa automática registrada na data da venda/i)).toBeInTheDocument();

    const comboboxes = screen.getAllByRole('combobox');
    await user.selectOptions(comboboxes[0], 'pix');
    await user.selectOptions(comboboxes[1], 'prod_1');

    await user.click(screen.getByRole('button', { name: 'Registrar Venda e Nova' }));

    expect(onCreateSale).toHaveBeenCalledTimes(1);
    expect(onCreateSale.mock.calls[0][0].cashPayment).toEqual({ method: 'pix' });
    expect(onClose).not.toHaveBeenCalled();
    expect(
      await screen.findByText(/registrada e baixada para Mariana Souza\. Lance a próxima abaixo\./i)
    ).toBeInTheDocument();
  });

  it('permite cadastrar novo cliente inline durante o lançamento da venda', async () => {
    const user = userEvent.setup();
    const onCreateCustomer = vi.fn().mockResolvedValue('cust_created_99');

    render(
      <SaleModal
        open={true}
        onClose={vi.fn()}
        balances={[]}
        products={sampleProducts}
        onCreateSale={vi.fn()}
        onCreateCustomer={onCreateCustomer}
      />
    );

    await user.click(screen.getByRole('button', { name: /Novo cliente/i }));
    await user.type(screen.getByPlaceholderText('Ex.: Maria Oliveira'), 'Carlos Oliveira');
    await user.click(screen.getByRole('button', { name: /Salvar e Selecionar/i }));

    expect(onCreateCustomer).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Carlos Oliveira',
      })
    );
  });

  it('exibe gráfico Total por Item Vendido em R$, botão de registros antigos e sem fila de cobrança rápida', async () => {
    const user = userEvent.setup();
    const onLoadOlderHistory = vi.fn().mockResolvedValue(undefined);
    const today = new Date().toISOString().slice(0, 10);

    const sales: Sale[] = [
      {
        id: 's_1',
        ownerId: 'u1',
        customerId: 'cust_1',
        customerNameSnapshot: 'Mariana Souza',
        saleDate: today,
        dueDate: today,
        totalCents: 15000,
        itemCount: 1,
        status: 'open',
        notes: '',
        createdAtMs: 1000,
        updatedAtMs: 1000,
      },
    ];
    const saleItems: SaleItem[] = [
      {
        id: 'si_1',
        ownerId: 'u1',
        saleId: 's_1',
        customerId: 'cust_1',
        productId: 'prod_1',
        productNameSnapshot: 'Bolo de Cenoura',
        unitSnapshot: 'un',
        quantity: 3,
        unitPriceCents: 5000,
        subtotalCents: 15000,
        saleDate: today,
        dueDate: today,
        createdAtMs: 1000,
      },
    ];

    render(
      <SalesPage
        loading={false}
        canEdit={true}
        balances={sampleBalances}
        products={sampleProducts}
        sales={sales}
        saleItems={saleItems}
        payments={[]}
        paymentMethods={samplePaymentMethods}
        onNewSale={vi.fn()}
        onEditSale={vi.fn()}
        onRecordPayment={vi.fn()}
        onOpenReport={vi.fn()}
        onCancelSale={vi.fn()}
        onDeleteSale={vi.fn()}
        onDeletePayment={vi.fn()}
        hasTruncatedHistory={true}
        loadingOlderHistory={false}
        onLoadOlderHistory={onLoadOlderHistory}
      />
    );

    const chartHeading = screen.getByRole('heading', { name: 'Total por Item Vendido' });
    expect(chartHeading).toBeInTheDocument();
    expect(screen.queryByText(/Quantidade por Item Vendido/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/fila de cobrança rápida/i)).not.toBeInTheDocument();

    const chartCard = chartHeading.closest('div.bg-white') as HTMLElement;
    expect(within(chartCard).getByText(/150,00/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Carregar registros antigos/i }));
    expect(onLoadOlderHistory).toHaveBeenCalledTimes(1);
  });
});
