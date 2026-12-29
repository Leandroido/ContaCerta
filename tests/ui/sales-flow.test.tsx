import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PaymentModal } from '@/src/components/PaymentModal';
import { SaleModal } from '@/src/components/SaleModal';
import { SalesPage } from '@/src/pages/SalesPage';
import type {
  Customer,
  CustomerBalanceSummary,
  Payment,
  Product,
  Sale,
  SaleItem,
  WorkspacePaymentMethod,
} from '@/src/types/ledger';
import { addDaysISO, getTodayISODate } from '@/src/utils/ledger';

function getFieldByLabel<T extends HTMLElement = HTMLInputElement>(labelText: string | RegExp): T {
  const label = screen.getByText(labelText, { selector: 'label' });
  const field = label.parentElement?.querySelector('input, select, textarea');
  if (!field) {
    throw new Error(`Campo não encontrado para o rótulo: ${String(labelText)}`);
  }
  return field as T;
}

function getAllFieldsByLabel<T extends HTMLElement = HTMLInputElement>(labelText: string | RegExp): T[] {
  return screen.getAllByText(labelText, { selector: 'label' }).map((label) => {
    const field = label.parentElement?.querySelector('input, select, textarea');
    if (!field) {
      throw new Error(`Campo não encontrado para o rótulo: ${String(labelText)}`);
    }
    return field as T;
  });
}

const sampleCustomers: Customer[] = [
  {
    id: 'cust_1',
    ownerId: 'u1',
    name: 'Mariana Souza',
    phone: '(11) 99999-1111',
    document: '123.456.789-00',
    address: '',
    notes: '',
    creditLimitCents: 10000,
    createdAtMs: 1000,
    updatedAtMs: 1000,
  },
  {
    id: 'cust_2',
    ownerId: 'u1',
    name: 'João Pereira',
    phone: '(11) 98888-2222',
    document: '',
    address: '',
    notes: '',
    creditLimitCents: 0,
    createdAtMs: 1100,
    updatedAtMs: 1100,
  },
  {
    id: 'cust_3',
    ownerId: 'u1',
    name: 'Ana Costa',
    phone: '',
    document: '',
    address: '',
    notes: '',
    creditLimitCents: 0,
    createdAtMs: 1200,
    updatedAtMs: 1200,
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
  {
    customer: sampleCustomers[1],
    totalPurchasedCents: 12500,
    totalPaidCents: 0,
    balanceDueCents: 12500,
    overdueCents: 12500,
    openSalesCount: 1,
    itemsCount: 1,
    lastSaleDate: '2026-11-10',
    lastPaymentDate: null,
    nextDueDate: '2026-11-20',
    creditLimitExceeded: false,
    status: 'em_atraso',
  },
  {
    customer: sampleCustomers[2],
    totalPurchasedCents: 5000,
    totalPaidCents: 5000,
    balanceDueCents: 0,
    overdueCents: 0,
    openSalesCount: 0,
    itemsCount: 1,
    lastSaleDate: '2026-11-01',
    lastPaymentDate: '2026-11-05',
    nextDueDate: null,
    creditLimitExceeded: false,
    status: 'quitado',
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
  {
    id: 'prod_2',
    ownerId: 'u1',
    name: 'Trufa Tradicional',
    sku: 'TRU-1',
    category: 'Doces',
    unit: 'un',
    unitPriceCents: 0,
    costPriceCents: 200,
    active: true,
    showInSales: true,
    createdAtMs: 1100,
    updatedAtMs: 1100,
  },
  {
    id: 'prod_hidden',
    ownerId: 'u1',
    name: 'Insumo Interno',
    sku: 'INS-1',
    category: 'Geral',
    unit: 'kg',
    unitPriceCents: 2000,
    active: true,
    showInSales: false,
    createdAtMs: 1200,
    updatedAtMs: 1200,
  },
  {
    id: 'prod_inactive',
    ownerId: 'u1',
    name: 'Item Descontinuado',
    sku: 'OLD-1',
    category: 'Geral',
    unit: 'un',
    unitPriceCents: 1500,
    active: false,
    showInSales: true,
    createdAtMs: 1300,
    updatedAtMs: 1300,
  },
];

const samplePaymentMethods: WorkspacePaymentMethod[] = [
  { id: 'pm_pix', ownerId: 'u1', code: 'pix', label: 'Pix', active: true, createdAtMs: 1, updatedAtMs: 1 },
  { id: 'pm_din', ownerId: 'u1', code: 'dinheiro', label: 'Dinheiro', active: true, createdAtMs: 1, updatedAtMs: 1 },
];

beforeEach(() => {
  window.sessionStorage.clear();
  vi.restoreAllMocks();
});

describe('Fluxos de Vendas (SaleModal)', () => {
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
    expect(onCreateSale.mock.calls[0][0].dueDate).toBe(onCreateSale.mock.calls[0][0].saleDate);
    expect(onCreateSale.mock.calls[0][0].cashPayment).toEqual({ method: 'pix' });
    expect(onClose).not.toHaveBeenCalled();
    expect(
      await screen.findByText(/registrada e baixada para Mariana Souza\. Lance a próxima abaixo\./i)
    ).toBeInTheDocument();
  });

  it('navega clientes pelo teclado, usa último cliente, limpa seleção e filtra produtos vendáveis', async () => {
    const user = userEvent.setup();

    render(
      <SaleModal
        open={true}
        onClose={vi.fn()}
        balances={sampleBalances}
        products={sampleProducts}
        lastCustomerId="cust_2"
        onCreateSale={vi.fn().mockResolvedValue('sale_1')}
      />
    );

    // Atalho "Usar último"
    await user.click(screen.getByRole('button', { name: /Usar último: João Pereira/i }));
    expect(screen.getByText(/Selecionado: João Pereira/i)).toBeInTheDocument();

    // Limpar cliente selecionado
    await user.click(screen.getByRole('button', { name: 'Limpar cliente selecionado' }));
    expect(screen.queryByText(/Selecionado: João Pereira/i)).not.toBeInTheDocument();

    // Busca e navegação por teclado (ArrowDown + Enter)
    const customerInput = screen.getByLabelText('Buscar cliente');
    await user.type(customerInput, 'Mariana');
    await user.keyboard('{ArrowDown}{Enter}');
    expect(screen.getByText(/Selecionado: Mariana Souza/i)).toBeInTheDocument();

    // Produtos inativos ou showInSales=false não aparecem nas opções de venda
    const productSelect = getFieldByLabel<HTMLSelectElement>('Produto');
    const optionTexts = Array.from(productSelect.options).map((o) => o.text);
    expect(optionTexts).toContain('Bolo de Cenoura (un)');
    expect(optionTexts).toContain('Trufa Tradicional (un)');
    expect(optionTexts).not.toContain('Insumo Interno (kg)');
    expect(optionTexts).not.toContain('Item Descontinuado (un)');
  });

  it('cadastra novo cliente inline, valida limite de crédito e aceita Enter no nome', async () => {
    const user = userEvent.setup();
    const onCreateCustomer = vi
      .fn()
      .mockRejectedValueOnce(new Error('Falha ao salvar cliente'))
      .mockResolvedValueOnce('cust_created_99');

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
    await user.type(screen.getByPlaceholderText('Ex.: (11) 99999-0000'), '11999991111');
    await user.type(screen.getByPlaceholderText('Ex.: 500,00 (opcional)'), 'abc');
    await user.click(screen.getByRole('button', { name: /Salvar e Selecionar/i }));

    expect(
      screen.getByText('Informe um limite de crédito válido (ex.: 500,00) ou deixe em branco.')
    ).toBeInTheDocument();
    expect(onCreateCustomer).not.toHaveBeenCalled();

    const creditInput = screen.getByPlaceholderText('Ex.: 500,00 (opcional)');
    await user.clear(creditInput);
    await user.type(creditInput, '500,00');

    // Primeira tentativa falha na API e exibe erro inline
    await user.click(screen.getByRole('button', { name: /Salvar e Selecionar/i }));
    expect(await screen.findByText('Falha ao salvar cliente')).toBeInTheDocument();

    // Segunda tentativa via Enter cria e seleciona o cliente
    const nameInput = screen.getByPlaceholderText('Ex.: Maria Oliveira');
    await user.click(nameInput);
    await user.keyboard('{Enter}');

    expect(onCreateCustomer).toHaveBeenLastCalledWith(
      expect.objectContaining({
        name: 'Carlos Oliveira',
        phone: '11999991111',
        creditLimitCents: 50000,
      })
    );
    expect(await screen.findByText(/Selecionado: Carlos Oliveira/i)).toBeInTheDocument();
  });

  it('cadastra novo produto inline, valida preço inválido e vincula produto criado às linhas', async () => {
    const user = userEvent.setup();
    const onCreateProduct = vi.fn().mockResolvedValue('prod_inline_1');

    render(
      <SaleModal
        open={true}
        onClose={vi.fn()}
        balances={sampleBalances}
        products={[]}
        initialCustomerId="cust_1"
        onCreateSale={vi.fn()}
        onCreateProduct={onCreateProduct}
      />
    );

    await user.click(screen.getByRole('button', { name: /Cadastrar produto/i }));
    await user.type(screen.getByPlaceholderText('Ex.: Café Torrado 500g'), '  Bolo Especial  ');
    const priceInput = screen.getByPlaceholderText('Ex.: 19,90 ou 0,00');
    await user.type(priceInput, 'abc');
    await user.click(screen.getByRole('button', { name: 'Salvar Produto' }));

    expect(screen.getByText('Informe um preço válido (ex.: 29,90 ou 0,00).')).toBeInTheDocument();
    expect(onCreateProduct).not.toHaveBeenCalled();

    await user.clear(priceInput);
    await user.type(priceInput, '25,50');
    await user.keyboard('{Enter}');

    expect(onCreateProduct).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Bolo Especial',
        unit: 'un',
        unitPriceCents: 2550,
        active: true,
        showInSales: true,
      })
    );
    expect((await screen.findAllByText(/R\$\s*25,50/)).length).toBeGreaterThan(0);
  });

  it('gerencia múltiplas linhas, ajusta vencimento até edição manual e valida erros de envio', async () => {
    const user = userEvent.setup();
    const onCreateSale = vi
      .fn()
      .mockRejectedValueOnce('raw-credit-error')
      .mockRejectedValueOnce('raw-cash-error');

    render(
      <SaleModal
        open={true}
        onClose={vi.fn()}
        balances={sampleBalances}
        products={sampleProducts}
        paymentMethods={samplePaymentMethods}
        onCreateSale={onCreateSale}
      />
    );

    // Sem cliente selecionado
    await user.click(screen.getByRole('button', { name: 'Registrar Venda' }));
    expect(screen.getByText(/Busque e selecione um cliente/i)).toBeInTheDocument();

    // Seleciona cliente
    await user.click(screen.getByLabelText('Buscar cliente'));
    await user.click(screen.getByRole('button', { name: /Mariana Souza/i }));

    // Recálculo automático de vencimento (+30 dias) até edição manual
    const saleDateInput = getFieldByLabel('Data da venda *');
    const dueDateInput = getFieldByLabel('Vencimento combinado *');
    fireEvent.change(saleDateInput, { target: { value: '2026-04-01' } });
    expect(dueDateInput).toHaveValue('2026-05-01');

    fireEvent.change(dueDateInput, { target: { value: '2026-05-10' } });
    fireEvent.change(saleDateInput, { target: { value: '2026-04-05' } });
    expect(dueDateInput).toHaveValue('2026-05-10');

    // Múltiplas linhas de itens e remoção preservando ao menos 1 linha
    const removeButtonsInitial = screen.getAllByRole('button', { name: 'Remover item' });
    expect(removeButtonsInitial[0]).toBeDisabled();

    await user.click(screen.getByRole('button', { name: /Adicionar item/i }));
    const productSelects = getAllFieldsByLabel<HTMLSelectElement>('Produto');
    expect(productSelects).toHaveLength(2);

    await user.selectOptions(productSelects[0], 'prod_1'); // 50,00
    await user.selectOptions(productSelects[1], 'prod_2'); // unitPriceCents=0 -> preenche 0,00
    const priceInputs = getAllFieldsByLabel('Unit. (R$)');
    expect(priceInputs[1]).toHaveValue('0,00');

    // Preço inválido na linha 2 dispara erro de validação
    await user.clear(priceInputs[1]);
    await user.type(priceInputs[1], 'abc');
    await user.click(screen.getByRole('button', { name: 'Registrar Venda' }));
    expect(screen.getByText(/preço unitário válido/i)).toBeInTheDocument();

    // Remove linha 2 e volta a ter 1 linha
    await user.click(screen.getAllByRole('button', { name: 'Remover item' })[1]);
    expect(getAllFieldsByLabel('Produto')).toHaveLength(1);

    // Edita quantidade e preço unitário
    const qtyInput = getFieldByLabel(/Qtd/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '2');
    expect(screen.getAllByText(/R\$\s*100,00/).length).toBeGreaterThan(0);

    // Desconto BRL e % inválidos
    const discountInput = screen.getByLabelText('Desconto no total');
    await user.type(discountInput, 'invalido');
    await user.click(screen.getByRole('button', { name: 'Registrar Venda' }));
    expect(screen.getByText('Informe um valor de desconto válido (ex.: 10,00).')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '%' }));
    await user.clear(discountInput);
    await user.type(discountInput, '150');
    await user.click(screen.getByRole('button', { name: 'Registrar Venda' }));
    expect(screen.getByText(/percentual de desconto válido/i)).toBeInTheDocument();

    // Limpa desconto e testa fallback de erro bruto a prazo e à vista
    await user.clear(discountInput);
    await user.click(screen.getByRole('button', { name: 'Registrar Venda' }));
    expect(await screen.findByText('Erro ao registrar venda a prazo.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'À vista' }));
    await user.click(screen.getByRole('button', { name: 'Registrar Venda' }));
    expect(await screen.findByText('Erro ao registrar venda à vista.')).toBeInTheDocument();
  });

  it('edita venda existente com produto inativo em fallback e permite exclusão em duas etapas', async () => {
    const user = userEvent.setup();
    const onUpdateSale = vi.fn().mockResolvedValue(undefined);
    const onDeleteSale = vi
      .fn()
      .mockRejectedValueOnce(new Error('Sem permissão'))
      .mockResolvedValueOnce(undefined);
    const onClose = vi.fn();

    const editingSale: Sale = {
      id: 'sale_edit_1',
      ownerId: 'u1',
      customerId: 'cust_1',
      customerNameSnapshot: 'Mariana Souza',
      saleDate: '2026-12-01',
      dueDate: '2026-12-15',
      totalCents: 2500,
      discountCents: 500,
      itemCount: 1,
      notes: 'Entrega combinada',
      status: 'open',
      createdAtMs: 1000,
      updatedAtMs: 1000,
    };
    const editingSaleItems: SaleItem[] = [
      {
        id: 'si_edit_1',
        ownerId: 'u1',
        saleId: 'sale_edit_1',
        customerId: 'cust_1',
        productId: 'prod_inactive',
        productNameSnapshot: 'Item Descontinuado',
        unitSnapshot: 'un',
        quantity: 2,
        unitPriceCents: 1500,
        subtotalCents: 3000,
        saleDate: '2026-12-01',
        dueDate: '2026-12-15',
        createdAtMs: 1000,
      },
    ];

    render(
      <SaleModal
        open={true}
        onClose={onClose}
        balances={sampleBalances}
        products={sampleProducts}
        editingSale={editingSale}
        editingSaleItems={editingSaleItems}
        onCreateSale={vi.fn()}
        onUpdateSale={onUpdateSale}
        onDeleteSale={onDeleteSale}
      />
    );

    expect(screen.getByText('Editar Venda para Pagamento Futuro')).toBeInTheDocument();
    const productSelect = getFieldByLabel<HTMLSelectElement>('Produto');
    expect(productSelect.value).toBe('prod_inactive');
    expect(screen.getByPlaceholderText(/Retirado pelo portador/i)).toHaveValue('Entrega combinada');

    await user.click(screen.getByRole('button', { name: 'Salvar Alterações' }));
    expect(onUpdateSale).toHaveBeenCalledWith(
      'sale_edit_1',
      expect.objectContaining({
        customerId: 'cust_1',
        discountCents: 500,
        notes: 'Entrega combinada',
      })
    );
    expect(onClose).toHaveBeenCalledTimes(1);

    // Exclusão em duas etapas: erro mantém aberto, sucesso fecha
    await user.click(screen.getByRole('button', { name: /Excluir Venda/i }));
    await user.click(screen.getByRole('button', { name: 'Confirmar Exclusão' }));
    expect(await screen.findByText('Sem permissão')).toBeInTheDocument();
    expect(onClose).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Confirmar Exclusão' }));
    expect(onDeleteSale).toHaveBeenLastCalledWith('sale_edit_1');
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('restaura rascunho de venda à vista com desconto % e ignora campos inválidos ao montar', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    window.sessionStorage.setItem(
      'contacerta:form:sale:new',
      JSON.stringify({
        customerId: 'cust_1',
        customerQuery: 'Mariana Souza',
        saleType: 'cash',
        cashMethod: 'dinheiro',
        discountMode: 'percent',
        discountText: '20',
        notes: 'Rascunho recuperado',
        rowsEdited: true,
        rows: [{ key: 'r1', productId: 'prod_1', quantityText: '1', unitPriceText: '50,00' }],
      })
    );

    const { unmount } = render(
      <SaleModal
        open={true}
        onClose={onClose}
        balances={sampleBalances}
        products={sampleProducts}
        paymentMethods={samplePaymentMethods}
        onCreateSale={vi.fn()}
      />
    );

    expect(screen.getByText(/Baixa automática \(Dinheiro\): -R\$\s*40,00/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Retirado pelo portador/i)).toHaveValue('Rascunho recuperado');

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(window.sessionStorage.getItem('contacerta:form:sale:new')).toBeNull();

    unmount();

    // Snapshot inválido não quebra o formulário
    window.sessionStorage.setItem(
      'contacerta:form:sale:new',
      JSON.stringify({
        customerId: 123,
        saleType: 'invalid',
        discountMode: 'invalid',
        rows: [],
      })
    );

    render(
      <SaleModal
        open={true}
        onClose={vi.fn()}
        balances={sampleBalances}
        products={sampleProducts}
        onCreateSale={vi.fn()}
      />
    );
    expect(screen.getByLabelText('Buscar cliente')).toHaveValue('');
  });
});

describe('Fluxos de Pagamentos (PaymentModal)', () => {
  it('preenche saldo inicial, atualiza valor ao trocar de cliente, usa fallback de forma ativa e registra baixa', async () => {
    const user = userEvent.setup();
    const onCreatePayment = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    const customMethods: WorkspacePaymentMethod[] = [
      { id: 'pm_card', ownerId: 'u1', code: 'cartao_debito', label: 'Cartão Débito', active: true, createdAtMs: 1, updatedAtMs: 1 },
      { id: 'pm_off', ownerId: 'u1', code: 'pix', label: 'Pix Inativo', active: false, createdAtMs: 1, updatedAtMs: 1 },
    ];

    render(
      <PaymentModal
        open={true}
        onClose={onClose}
        balances={sampleBalances}
        paymentMethods={customMethods}
        initialCustomerId="cust_1"
        onCreatePayment={onCreatePayment}
      />
    );

    const amountInput = screen.getByPlaceholderText('Ex.: 100,00');
    const customerSelect = getFieldByLabel<HTMLSelectElement>('Cliente *');
    const methodSelect = getFieldByLabel<HTMLSelectElement>('Forma de pagamento *');

    // Saldo inicial de cust_1 (60,00) e fallback quando pix não está ativo
    expect(amountInput).toHaveValue('60,00');
    expect(methodSelect.value).toBe('cartao_debito');

    // Troca para cliente quitado (saldo 0) limpa o campo de valor
    await user.selectOptions(customerSelect, 'cust_3');
    expect(amountInput).toHaveValue('');

    // Troca para João Pereira (125,00) preenche automaticamente
    await user.selectOptions(customerSelect, 'cust_2');
    expect(amountInput).toHaveValue('125,00');

    await user.type(screen.getByPlaceholderText('Ex.: Abatimento parcial via Pix'), 'Quitado no balcão');
    await user.click(screen.getByRole('button', { name: /Confirmar Recebimento/i }));

    expect(onCreatePayment).toHaveBeenCalledWith(
      expect.objectContaining({
        customerId: 'cust_2',
        amountCents: 12500,
        method: 'cartao_debito',
        notes: 'Quitado no balcão',
      })
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('valida valor inválido/zerado, exibe erros da API mantendo modal aberto e limpa rascunho ao cancelar', async () => {
    const user = userEvent.setup();
    const onCreatePayment = vi
      .fn()
      .mockRejectedValueOnce(new Error('Falha na rede'))
      .mockRejectedValueOnce('raw-failure');
    const onClose = vi.fn();

    render(
      <PaymentModal
        open={true}
        onClose={onClose}
        balances={sampleBalances}
        paymentMethods={samplePaymentMethods}
        initialCustomerId="cust_3"
        onCreatePayment={onCreatePayment}
      />
    );

    const amountInput = screen.getByPlaceholderText('Ex.: 100,00');
    await user.type(amountInput, '0');
    await user.click(screen.getByRole('button', { name: /Confirmar Recebimento/i }));

    expect(screen.getByText('Informe um valor recebido válido maior que zero.')).toBeInTheDocument();
    expect(onCreatePayment).not.toHaveBeenCalled();

    await user.clear(amountInput);
    await user.type(amountInput, '30,00');
    await user.click(screen.getByRole('button', { name: /Confirmar Recebimento/i }));
    expect(await screen.findByText('Falha na rede')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: /Confirmar Recebimento/i }));
    expect(await screen.findByText('Erro ao registrar pagamento.')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();

    window.sessionStorage.setItem('contacerta:form:payment', JSON.stringify({ notes: 'rascunho' }));
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(window.sessionStorage.getItem('contacerta:form:payment')).toBeNull();
  });
});

describe('Fluxos da Página de Vendas e Análises (SalesPage)', () => {
  const today = getTodayISODate();
  const pastDueDate = addDaysISO(today, -10);

  const sampleSales: Sale[] = [
    {
      id: 's_1',
      ownerId: 'u1',
      customerId: 'cust_1',
      customerNameSnapshot: 'Mariana Souza',
      saleDate: today,
      dueDate: today,
      totalCents: 14000,
      discountCents: 1000,
      itemCount: 1,
      status: 'open',
      notes: 'Entrega hoje',
      createdAtMs: 1000,
      updatedAtMs: 1000,
    },
    {
      id: 's_2',
      ownerId: 'u1',
      customerId: 'cust_2',
      customerNameSnapshot: 'João Pereira',
      saleDate: pastDueDate,
      dueDate: pastDueDate,
      totalCents: 5000,
      itemCount: 1,
      status: 'cancelled',
      notes: 'Cancelada pelo cliente',
      createdAtMs: 900,
      updatedAtMs: 900,
    },
  ];

  const sampleItems: SaleItem[] = [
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
    {
      id: 'si_2',
      ownerId: 'u1',
      saleId: 's_1',
      customerId: 'cust_2',
      productId: 'prod_2',
      productNameSnapshot: 'Trufa Tradicional',
      unitSnapshot: 'un',
      quantity: 2,
      unitPriceCents: 1000,
      subtotalCents: 2000,
      saleDate: pastDueDate,
      dueDate: pastDueDate,
      createdAtMs: 950,
    },
  ];

  const samplePayments: Payment[] = [
    {
      id: 'pay_1',
      ownerId: 'u1',
      customerId: 'cust_1',
      amountCents: 3500,
      paymentDate: today,
      method: 'pix',
      notes: 'Sinal via Pix',
      createdAtMs: 1000,
    },
  ];

  it('exibe gráfico Total por Item Vendido em R$, botão de registros antigos e sem fila de cobrança rápida', async () => {
    const user = userEvent.setup();
    const onLoadOlderHistory = vi.fn().mockResolvedValue(undefined);

    render(
      <SalesPage
        loading={false}
        canEdit={true}
        balances={sampleBalances}
        products={sampleProducts}
        sales={[sampleSales[0]]}
        saleItems={[sampleItems[0]]}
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

  it('filtra por período e cliente, ajusta datas invertidas, inspeciona gráfico e alterna escopo de itens', async () => {
    const user = userEvent.setup();
    const onOpenReport = vi.fn();

    render(
      <SalesPage
        loading={false}
        canEdit={true}
        balances={sampleBalances}
        products={sampleProducts}
        sales={sampleSales}
        saleItems={sampleItems}
        payments={samplePayments}
        paymentMethods={samplePaymentMethods}
        onNewSale={vi.fn()}
        onEditSale={vi.fn()}
        onRecordPayment={vi.fn()}
        onOpenReport={onOpenReport}
        onCancelSale={vi.fn()}
        onDeleteSale={vi.fn()}
        onDeletePayment={vi.fn()}
      />
    );

    // Seleciona preset de 3 meses e troca escopo do gráfico de itens para Mês atual
    await user.click(screen.getByRole('button', { name: '3 meses' }));
    const chartHeading = screen.getByRole('heading', { name: 'Total por Item Vendido' });
    const itemsChartCard = chartHeading.closest('div.bg-white') as HTMLElement;
    await user.click(within(itemsChartCard).getByRole('button', { name: 'Mês atual' }));

    // Seleciona barra mensal no gráfico Vendas por Mês
    const monthBars = screen.getAllByRole('button', { name: /:\s*R\$/i });
    expect(monthBars.length).toBeGreaterThan(0);
    await user.click(monthBars[0]);

    // Auto-clamping de datas customizadas (start > end)
    const startDateInput = getFieldByLabel('Data inicial');
    const endDateInput = getFieldByLabel('Data final');
    fireEvent.change(endDateInput, { target: { value: '2026-06-10' } });
    fireEvent.change(startDateInput, { target: { value: '2026-06-20' } });
    expect(endDateInput).toHaveValue('2026-06-20');

    // Filtra por cliente no dropdown e abre relatório do cliente
    const customerFilter = screen.getByLabelText('Buscar cliente para filtro');
    await user.click(customerFilter);
    await user.click(screen.getByRole('button', { name: /Mariana Souza.*A receber:/i }));

    await user.click(screen.getByRole('button', { name: /Relatório do Cliente/i }));
    expect(onOpenReport).toHaveBeenCalledWith('cust_1');

    // Limpa filtro de cliente
    await user.click(screen.getByRole('button', { name: 'Limpar filtro de cliente' }));
    expect(screen.queryByRole('button', { name: /Relatório do Cliente/i })).not.toBeInTheDocument();
  });

  it('navega entre abas Vendas, Itens e Pagamentos com filtros, ações em duas etapas e banners de erro', async () => {
    const user = userEvent.setup();
    const onEditSale = vi.fn();
    const onCancelSale = vi
      .fn()
      .mockRejectedValueOnce(new Error('Falha ao cancelar'))
      .mockResolvedValue(undefined);
    const onDeleteSale = vi
      .fn()
      .mockRejectedValueOnce('raw-delete-error')
      .mockResolvedValue(undefined);
    const onDeletePayment = vi
      .fn()
      .mockRejectedValueOnce(new Error('Erro no estorno'))
      .mockResolvedValue(undefined);

    render(
      <SalesPage
        loading={false}
        canEdit={true}
        balances={sampleBalances}
        products={sampleProducts}
        sales={sampleSales}
        saleItems={sampleItems}
        payments={samplePayments}
        paymentMethods={samplePaymentMethods}
        onNewSale={vi.fn()}
        onEditSale={onEditSale}
        onRecordPayment={vi.fn()}
        onOpenReport={vi.fn()}
        onCancelSale={onCancelSale}
        onDeleteSale={onDeleteSale}
        onDeletePayment={onDeletePayment}
      />
    );

    // Aba Vendas: busca, filtro de período, erro ao cancelar e exclusão em 2 etapas
    expect(screen.getAllByText(/Desc\.: -R\$\s*10,00/).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Cancelada').length).toBeGreaterThan(0);

    const searchInput = screen.getByPlaceholderText('Buscar produto, cliente ou observação...');
    await user.type(searchInput, 'Entrega');
    expect(screen.getByRole('button', { name: 'Vendas (1)' })).toBeInTheDocument();
    await user.clear(searchInput);

    const salesStartInput = getFieldByLabel('De');
    fireEvent.change(salesStartInput, { target: { value: today } });
    await user.click(screen.getByRole('button', { name: 'Limpar período' }));
    expect(salesStartInput).toHaveValue('');

    // Erro em cancelar venda exibe banner e botão de fechar
    await user.click(screen.getAllByRole('button', { name: 'Cancelar venda' })[0]);
    expect(await screen.findByText('Falha ao cancelar')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Fechar aviso' }));
    expect(screen.queryByText('Falha ao cancelar')).not.toBeInTheDocument();

    // Sucesso ao editar e cancelar
    await user.click(screen.getAllByRole('button', { name: 'Editar venda' })[0]);
    expect(onEditSale).toHaveBeenCalledWith('s_1');

    // Exclusão em 2 etapas (primeiro erro genérico, depois sucesso)
    await user.click(screen.getAllByRole('button', { name: 'Excluir venda' })[0]);
    await user.click(screen.getAllByRole('button', { name: 'Excluir' })[0]);
    expect(await screen.findByText('Erro ao excluir venda.')).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: 'Excluir venda' })[0]);
    await user.click(screen.getAllByRole('button', { name: 'Excluir' })[0]);
    expect(onDeleteSale).toHaveBeenCalledWith('s_1');

    // Aba Itens: filtra por produto, limpa filtros, seleciona cliente e aciona ações
    await user.click(screen.getByRole('button', { name: /Itens \(2\)/i }));
    const itemSelect = getFieldByLabel<HTMLSelectElement>('Item / Produto');
    await user.selectOptions(itemSelect, 'Bolo de Cenoura');
    expect(screen.getByRole('button', { name: /Itens \(1\)/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Limpar filtros' }));
    expect(screen.getByRole('button', { name: /Itens \(2\)/i })).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: 'Editar venda' })[0]);
    expect(onEditSale).toHaveBeenCalledTimes(2);

    // Clica no cliente na tabela de itens para filtrar por ele
    await user.click(screen.getAllByRole('button', { name: 'Mariana Souza' })[0]);
    expect(screen.getByRole('button', { name: 'Limpar filtro de cliente' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Limpar filtro de cliente' }));

    // Aba Pagamentos: exibe pagamento, trata erro de estorno, estorna em duas etapas e valida estado vazio
    await user.click(screen.getByRole('button', { name: /Pagamentos \(1\)/i }));
    expect(screen.getAllByText('Sinal via Pix').length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: 'Estornar' }));
    await user.click(screen.getByRole('button', { name: 'Confirmar Estorno' }));
    expect(await screen.findByText('Erro no estorno')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Estornar' }));
    await user.click(screen.getByRole('button', { name: 'Confirmar Estorno' }));
    expect(onDeletePayment).toHaveBeenCalledWith('pay_1');

    await user.type(searchInput, 'termo-inexistente');
    expect(screen.getByText('Nenhum pagamento registrado.')).toBeInTheDocument();
  });

  it('restaura filtros salvos em sessionStorage e ignora snapshot corrompido', () => {
    window.sessionStorage.setItem(
      'contacerta:nav:sales_filters',
      JSON.stringify({
        tab: 'payments',
        periodPreset: '6m',
        search: 'Pix',
      })
    );

    const { unmount } = render(
      <SalesPage
        loading={false}
        canEdit={true}
        balances={sampleBalances}
        products={sampleProducts}
        sales={sampleSales}
        saleItems={sampleItems}
        payments={samplePayments}
        paymentMethods={samplePaymentMethods}
        onNewSale={vi.fn()}
        onEditSale={vi.fn()}
        onRecordPayment={vi.fn()}
        onOpenReport={vi.fn()}
        onCancelSale={vi.fn()}
        onDeleteSale={vi.fn()}
        onDeletePayment={vi.fn()}
      />
    );

    expect(screen.getByPlaceholderText('Buscar produto, cliente ou observação...')).toHaveValue('Pix');
    expect(screen.getByRole('button', { name: /Pagamentos \(1\)/i })).toHaveClass('bg-white');
    unmount();

    window.sessionStorage.setItem('contacerta:nav:sales_filters', '{corrompido');
    render(
      <SalesPage
        loading={false}
        canEdit={true}
        balances={sampleBalances}
        products={sampleProducts}
        sales={sampleSales}
        saleItems={sampleItems}
        payments={samplePayments}
        onNewSale={vi.fn()}
        onEditSale={vi.fn()}
        onRecordPayment={vi.fn()}
        onOpenReport={vi.fn()}
        onCancelSale={vi.fn()}
        onDeleteSale={vi.fn()}
        onDeletePayment={vi.fn()}
      />
    );

    expect(screen.getByPlaceholderText('Buscar produto, cliente ou observação...')).toHaveValue('');
    expect(screen.getByRole('button', { name: /Vendas \(2\)/i })).toHaveClass('bg-white');
  });
});
