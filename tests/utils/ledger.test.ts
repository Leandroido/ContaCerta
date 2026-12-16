import { describe, expect, it } from 'vitest';
import {
  addDaysISO,
  BLUEPRINT_LIMITS,
  buildCashSalePaymentNotes,
  buildCustomerStatement,
  buildStatementCsv,
  buildWhatsAppDebtSummary,
  calculateLineSubtotalCents,
  canEditWorkspaceData,
  collectProductCategories,
  computeCustomerBalances,
  DEFAULT_CATEGORY_NAMES,
  DEFAULT_PAYMENT_METHODS,
  filterCustomerBalancesByName,
  filterCustomerBalancesByQuery,
  formatBRL,
  formatDateBR,
  getFirstDayOfNextMonthISO,
  getGreetingByHour,
  getPaymentMethodLabel,
  getReceivableSales,
  isAdminRole,
  isMasterEmail,
  isValidPaymentMethodCode,
  mergePaymentMethodOptions,
  normalizePaymentMethodCode,
  parseBRLToCents,
  validateCategoryInput,
  validateCustomerInput,
  validateInviteEmail,
  validatePaymentInput,
  validatePaymentMethodInput,
  validatePlatformAdminInput,
  validateProductInput,
  validateSaleInput,
} from '@/src/utils/ledger';
import type {
  Customer,
  Payment,
  PlatformAdmin,
  ProductCategory,
  Sale,
  SaleItem,
  WorkspacePaymentMethod,
} from '@/src/types/ledger';

describe('Controle de acesso, usuário Master e convites', () => {
  it('identifica o e-mail Master independente de maiúsculas ou espaços', () => {
    expect(isMasterEmail('leandrocarvalhojulio@gmail.com')).toBe(true);
    expect(isMasterEmail('  LEANDROCARVALHOJULIO@GMAIL.COM  ')).toBe(true);
    expect(isMasterEmail('outro@gmail.com')).toBe(false);
    expect(isMasterEmail(null)).toBe(false);
  });

  it('aplica permissões corretas para admin, operator e viewer', () => {
    expect(canEditWorkspaceData('admin')).toBe(true);
    expect(canEditWorkspaceData('operator')).toBe(true);
    expect(canEditWorkspaceData('viewer')).toBe(false);
    expect(isAdminRole('admin')).toBe(true);
    expect(isAdminRole('operator')).toBe(false);
    expect(isAdminRole('viewer')).toBe(false);
  });

  it('valida e normaliza e-mails de convite para minúsculas', () => {
    const ok = validateInviteEmail('  Colega.Teste@Gmail.com ');
    expect(ok.valid).toBe(true);
    expect(ok.normalized).toBe('colega.teste@gmail.com');

    expect(validateInviteEmail('sem-arroba.com').valid).toBe(false);
    expect(validateInviteEmail('').valid).toBe(false);
  });
});

describe('Formatação e conversão monetária (BRL)', () => {
  it('converte entradas em formato brasileiro e decimal para centavos inteiros', () => {
    expect(parseBRLToCents('28,90')).toBe(2890);
    expect(parseBRLToCents('1.250,50')).toBe(125050);
    expect(parseBRLToCents('R$ 45,00')).toBe(4500);
    expect(parseBRLToCents('100')).toBe(10000);
    expect(parseBRLToCents('99.95')).toBe(9995);
    expect(parseBRLToCents('0,00')).toBe(0);
  });

  it('rejeita valores monetários inválidos ou negativos', () => {
    expect(parseBRLToCents('')).toBeNull();
    expect(parseBRLToCents('-10,00')).toBeNull();
    expect(parseBRLToCents('abc')).toBeNull();
    expect(parseBRLToCents('12,345')).toBeNull();
  });

  it('formata centavos em moeda brasileira corretamente', () => {
    expect(formatBRL(2890)).toMatch(/28,90/);
    expect(formatBRL(0)).toMatch(/0,00/);
  });

  it('calcula subtotal por item com quantidade fracionada sem erro de ponto flutuante', () => {
    expect(calculateLineSubtotalCents(1.5, 6200)).toBe(9300);
    expect(calculateLineSubtotalCents(3, 1999)).toBe(5997);
    expect(calculateLineSubtotalCents(0, 1000)).toBe(0);
    expect(calculateLineSubtotalCents(-2, 1000)).toBe(0);
  });

  it('manipula e formata datas ISO corretamente', () => {
    expect(addDaysISO('2026-05-10', 15)).toBe('2026-05-25');
    expect(addDaysISO('2026-12-20', 15)).toBe('2027-01-04');
    expect(getFirstDayOfNextMonthISO('2026-05-01')).toBe('2026-06-01');
    expect(getFirstDayOfNextMonthISO('2026-05-31')).toBe('2026-06-01');
    expect(getFirstDayOfNextMonthISO('2026-12-09')).toBe('2027-01-01');
    expect(formatDateBR('2026-05-10')).toBe('10/05/2026');
    expect(formatDateBR(null)).toBe('—');
  });
});

describe('Validação de cadastros e lançamentos', () => {
  it('valida produto dentro dos limites do blueprint', () => {
    const ok = validateProductInput({
      name: '  Café Torrado 500g  ',
      sku: 'CAF-01',
      category: 'Mercearia',
      unit: 'pct',
      unitPriceCents: 2890,
      active: true,
    });
    expect(ok.valid).toBe(true);
    expect(ok.sanitized.name).toBe('Café Torrado 500g');

    const bad = validateProductInput({
      name: '   ',
      sku: '',
      category: 'Mercearia',
      unit: 'un',
      unitPriceCents: -100,
      active: true,
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors).toHaveLength(2);
  });

  it('valida cliente e limite de crédito', () => {
    const ok = validateCustomerInput({
      name: 'Mariana Souza',
      phone: '(11) 98412-3309',
      document: '123.456.789-00',
      address: 'Rua A, 10',
      notes: '',
      creditLimitCents: 50000,
    });
    expect(ok.valid).toBe(true);

    const bad = validateCustomerInput({
      name: '',
      phone: '',
      document: '',
      address: '',
      notes: '',
      creditLimitCents: -1,
    });
    expect(bad.valid).toBe(false);
  });

  it('valida venda a prazo com itens, desconto e impede vencimento anterior à venda', () => {
    const ok = validateSaleInput({
      customerId: 'cust_1',
      saleDate: '2026-05-01',
      dueDate: '2026-05-15',
      notes: '',
      items: [
        {
          productId: 'prod_1',
          productNameSnapshot: 'Café',
          unitSnapshot: 'pct',
          quantity: 2,
          unitPriceCents: 2500,
        },
      ],
    });
    expect(ok.valid).toBe(true);
    expect(ok.totalCents).toBe(5000);

    const withDiscount = validateSaleInput({
      customerId: 'cust_1',
      saleDate: '2026-05-01',
      dueDate: '2026-05-15',
      discountCents: 1000,
      notes: '',
      items: [
        {
          productId: 'prod_1',
          productNameSnapshot: 'Café',
          unitSnapshot: 'pct',
          quantity: 2,
          unitPriceCents: 2500,
        },
      ],
    });
    expect(withDiscount.valid).toBe(true);
    expect(withDiscount.grossTotalCents).toBe(5000);
    expect(withDiscount.discountCents).toBe(1000);
    expect(withDiscount.totalCents).toBe(4000);

    const excessDiscount = validateSaleInput({
      customerId: 'cust_1',
      saleDate: '2026-05-01',
      dueDate: '2026-05-15',
      discountCents: 5000,
      notes: '',
      items: [
        {
          productId: 'prod_1',
          productNameSnapshot: 'Café',
          unitSnapshot: 'pct',
          quantity: 2,
          unitPriceCents: 2500,
        },
      ],
    });
    expect(excessDiscount.valid).toBe(false);

    const invalidDate = validateSaleInput({
      customerId: 'cust_1',
      saleDate: '2026-05-15',
      dueDate: '2026-05-10',
      notes: '',
      items: [
        {
          productId: 'prod_1',
          productNameSnapshot: 'Café',
          unitSnapshot: 'pct',
          quantity: 1,
          unitPriceCents: 2500,
        },
      ],
    });
    expect(invalidDate.valid).toBe(false);
  });

  it('valida pagamento positivo e venda à vista com baixa automática', () => {
    expect(
      validatePaymentInput({
        customerId: 'cust_1',
        amountCents: 1500,
        paymentDate: '2026-05-10',
        method: 'pix',
        notes: 'Abatimento',
      }).valid
    ).toBe(true);

    expect(
      validatePaymentInput({
        customerId: 'cust_1',
        amountCents: 0,
        paymentDate: '2026-05-10',
        method: 'pix',
        notes: '',
      }).valid
    ).toBe(false);

    const validCash = validateSaleInput({
      customerId: 'cust_1',
      saleDate: '2026-05-10',
      dueDate: '2026-05-10',
      notes: 'Retirado no balcão',
      cashPayment: { method: 'pix' },
      items: [
        {
          productId: 'prod_1',
          productNameSnapshot: 'Café',
          unitSnapshot: 'pct',
          quantity: 2,
          unitPriceCents: 2500,
        },
      ],
    });
    expect(validCash.valid).toBe(true);
    expect(validCash.totalCents).toBe(5000);

    const invalidCash = validateSaleInput({
      customerId: 'cust_1',
      saleDate: '2026-05-10',
      dueDate: '2026-05-10',
      notes: '',
      cashPayment: { method: 'cripto' as never },
      items: [
        {
          productId: 'prod_1',
          productNameSnapshot: 'Café',
          unitSnapshot: 'pct',
          quantity: 1,
          unitPriceCents: 2500,
        },
      ],
    });
    expect(invalidCash.valid).toBe(false);

    expect(buildCashSalePaymentNotes('')).toBe('Venda à vista');
    expect(buildCashSalePaymentNotes('  Retirado no balcão  ')).toBe('Venda à vista — Retirado no balcão');
    expect(buildCashSalePaymentNotes('x'.repeat(350))).toHaveLength(BLUEPRINT_LIMITS.PAYMENT_NOTES_MAX);
  });
});

describe('Cálculo de saldo devedor, FIFO de vencimentos e extrato individual', () => {
  const customers: Customer[] = [
    {
      id: 'c1',
      ownerId: 'u1',
      name: 'Mariana Souza',
      phone: '(11) 99999-1111',
      document: '111.222.333-44',
      address: 'Rua das Flores, 50',
      notes: '',
      creditLimitCents: 15000,
      createdAtMs: 1000,
      updatedAtMs: 1000,
    },
    {
      id: 'c2',
      ownerId: 'u1',
      name: 'Carlos Mendes',
      phone: '(11) 98888-2222',
      document: '',
      address: '',
      notes: '',
      creditLimitCents: 0,
      createdAtMs: 2000,
      updatedAtMs: 2000,
    },
  ];

  const sales: Sale[] = [
    {
      id: 's1',
      ownerId: 'u1',
      customerId: 'c1',
      customerNameSnapshot: 'Mariana Souza',
      saleDate: '2026-05-01',
      dueDate: '2026-05-10',
      totalCents: 10000,
      itemCount: 1,
      status: 'open',
      notes: '',
      createdAtMs: 1000,
      updatedAtMs: 1000,
    },
    {
      id: 's2',
      ownerId: 'u1',
      customerId: 'c1',
      customerNameSnapshot: 'Mariana Souza',
      saleDate: '2026-05-12',
      dueDate: '2026-05-30',
      totalCents: 8000,
      itemCount: 1,
      status: 'open',
      notes: '',
      createdAtMs: 2000,
      updatedAtMs: 2000,
    },
    {
      id: 's3_cancelled',
      ownerId: 'u1',
      customerId: 'c1',
      customerNameSnapshot: 'Mariana Souza',
      saleDate: '2026-05-13',
      dueDate: '2026-05-14',
      totalCents: 50000,
      itemCount: 1,
      status: 'cancelled',
      notes: 'Lançamento duplicado',
      createdAtMs: 3000,
      updatedAtMs: 3000,
    },
    {
      id: 's4',
      ownerId: 'u1',
      customerId: 'c2',
      customerNameSnapshot: 'Carlos Mendes',
      saleDate: '2026-05-05',
      dueDate: '2026-05-15',
      totalCents: 6000,
      itemCount: 1,
      status: 'open',
      notes: '',
      createdAtMs: 4000,
      updatedAtMs: 4000,
    },
  ];

  const saleItems: SaleItem[] = [
    {
      id: 'i1',
      ownerId: 'u1',
      saleId: 's1',
      customerId: 'c1',
      productId: 'p1',
      productNameSnapshot: 'Café 500g',
      unitSnapshot: 'pct',
      quantity: 4,
      unitPriceCents: 2500,
      subtotalCents: 10000,
      saleDate: '2026-05-01',
      dueDate: '2026-05-10',
      createdAtMs: 1000,
    },
    {
      id: 'i2',
      ownerId: 'u1',
      saleId: 's2',
      customerId: 'c1',
      productId: 'p2',
      productNameSnapshot: 'Azeite 500ml',
      unitSnapshot: 'un',
      quantity: 2,
      unitPriceCents: 4000,
      subtotalCents: 8000,
      saleDate: '2026-05-12',
      dueDate: '2026-05-30',
      createdAtMs: 2000,
    },
    {
      id: 'i3_cancelled',
      ownerId: 'u1',
      saleId: 's3_cancelled',
      customerId: 'c1',
      productId: 'p1',
      productNameSnapshot: 'Café 500g',
      unitSnapshot: 'pct',
      quantity: 20,
      unitPriceCents: 2500,
      subtotalCents: 50000,
      saleDate: '2026-05-13',
      dueDate: '2026-05-14',
      createdAtMs: 3000,
    },
    {
      id: 'i4',
      ownerId: 'u1',
      saleId: 's4',
      customerId: 'c2',
      productId: 'p1',
      productNameSnapshot: 'Café 500g',
      unitSnapshot: 'pct',
      quantity: 2,
      unitPriceCents: 3000,
      subtotalCents: 6000,
      saleDate: '2026-05-05',
      dueDate: '2026-05-15',
      createdAtMs: 4000,
    },
  ];

  const payments: Payment[] = [
    {
      id: 'pay1',
      ownerId: 'u1',
      customerId: 'c1',
      amountCents: 10000,
      paymentDate: '2026-05-11',
      method: 'pix',
      notes: 'Acerto da primeira compra',
      createdAtMs: 1500,
    },
    {
      id: 'pay2',
      ownerId: 'u1',
      customerId: 'c2',
      amountCents: 2000,
      paymentDate: '2026-05-12',
      method: 'dinheiro',
      notes: 'Sinal',
      createdAtMs: 4500,
    },
  ];

  it('ignora vendas canceladas, ordena clientes alfabeticamente e aplica pagamentos em FIFO', () => {
    const summaries = computeCustomerBalances(customers, sales, saleItems, payments, '2026-05-20');

    expect(summaries.map((s) => s.customer.name)).toEqual(['Carlos Mendes', 'Mariana Souza']);

    const mariana = summaries.find((s) => s.customer.id === 'c1')!;
    expect(mariana.totalPurchasedCents).toBe(18000);
    expect(mariana.totalPaidCents).toBe(10000);
    expect(mariana.balanceDueCents).toBe(8000);
    expect(mariana.overdueCents).toBe(0);
    expect(mariana.status).toBe('em_dia');
    expect(mariana.itemsCount).toBe(2);
    expect(mariana.creditLimitExceeded).toBe(false);

    const carlos = summaries.find((s) => s.customer.id === 'c2')!;
    expect(carlos.totalPurchasedCents).toBe(6000);
    expect(carlos.totalPaidCents).toBe(2000);
    expect(carlos.balanceDueCents).toBe(4000);
    expect(carlos.overdueCents).toBe(4000);
    expect(carlos.status).toBe('em_atraso');

    expect(filterCustomerBalancesByQuery(summaries, 'mari')).toHaveLength(1);
    expect(filterCustomerBalancesByQuery(summaries, '98888')).toHaveLength(1);
    expect(filterCustomerBalancesByQuery(summaries, '111.222')).toHaveLength(1);
    expect(filterCustomerBalancesByName(summaries, 'MARI')).toHaveLength(1);
    expect(filterCustomerBalancesByName(summaries, 'carlos')).toHaveLength(1);
    expect(filterCustomerBalancesByName(summaries, '98888')).toHaveLength(0);
  });

  it('gera extrato cronológico individual com saldo acumulado exato e exporta CSV/WhatsApp', () => {
    const statement = buildCustomerStatement(
      customers[0],
      sales,
      saleItems,
      payments,
      '2026-05-20',
      '2026-05-20T12:00:00.000Z'
    );

    expect(statement.ledgerEntries).toHaveLength(3);
    expect(statement.ledgerEntries[0].kind).toBe('sale');
    expect(statement.ledgerEntries[0].runningBalanceCents).toBe(10000);
    expect(statement.ledgerEntries[1].kind).toBe('payment');
    expect(statement.ledgerEntries[1].runningBalanceCents).toBe(0);
    expect(statement.ledgerEntries[2].kind).toBe('sale');
    expect(statement.ledgerEntries[2].runningBalanceCents).toBe(8000);

    const receivableOnly = getReceivableSales(statement);
    expect(receivableOnly).toHaveLength(1);
    expect(receivableOnly[0].id).toBe('s2');
    expect(receivableOnly[0].unpaidPortionCents).toBe(8000);

    const csv = buildStatementCsv(statement);
    expect(csv).toContain('Mariana Souza');
    expect(csv).toContain('Total a Receber');
    expect(csv).toContain('Saldo Acumulado');

    expect(getGreetingByHour(new Date(2026, 5, 1, 9, 0))).toBe('Bom dia');
    expect(getGreetingByHour(new Date(2026, 5, 1, 14, 30))).toBe('Boa tarde');
    expect(getGreetingByHour(new Date(2026, 5, 1, 20, 0))).toBe('Boa noite');
    expect(getGreetingByHour(new Date(2026, 5, 1, 2, 0))).toBe('Boa noite');

    const whatsapp = buildWhatsAppDebtSummary(
      statement,
      'Empório Bom Preço',
      '11999998888',
      new Date(2026, 5, 1, 10, 15)
    );
    expect(whatsapp).toContain('Empório Bom Preço - Extrato');
    expect(whatsapp).toContain(
      'Bom dia, Mariana Souza, tudo bem? Estou enviando seu extrato desse mês. Obrigado!'
    );
    expect(whatsapp).toMatch(/Valor total:.*80,00/);
    expect(whatsapp).toContain('PIX: 11999998888');
    expect(whatsapp).not.toContain('Itens lançados');

    const whatsappNoPix = buildWhatsAppDebtSummary(
      statement,
      'Empório Bom Preço',
      '',
      new Date(2026, 5, 1, 10, 15)
    );
    expect(whatsappNoPix).not.toContain('PIX:');
  });

  it('quita imediatamente a venda à vista sem gerar saldo devedor ou pendências', () => {
    const customer: Customer = {
      id: 'c_cash',
      ownerId: 'u1',
      name: 'Joana Silva',
      phone: '',
      document: '',
      address: '',
      notes: '',
      creditLimitCents: 5000,
      createdAtMs: 1000,
      updatedAtMs: 1000,
    };
    const cashSale: Sale = {
      id: 's_cash',
      ownerId: 'u1',
      customerId: 'c_cash',
      customerNameSnapshot: 'Joana Silva',
      saleDate: '2026-06-10',
      dueDate: '2026-06-10',
      totalCents: 12000,
      itemCount: 1,
      status: 'open',
      notes: 'Balcão',
      createdAtMs: 1000,
      updatedAtMs: 1000,
    };
    const cashItem: SaleItem = {
      id: 'i_cash',
      ownerId: 'u1',
      saleId: 's_cash',
      customerId: 'c_cash',
      productId: 'p1',
      productNameSnapshot: 'Café 500g',
      unitSnapshot: 'pct',
      quantity: 4,
      unitPriceCents: 3000,
      subtotalCents: 12000,
      saleDate: '2026-06-10',
      dueDate: '2026-06-10',
      createdAtMs: 1000,
    };
    const autoPayment: Payment = {
      id: 'pay_cash',
      ownerId: 'u1',
      customerId: 'c_cash',
      amountCents: 12000,
      paymentDate: '2026-06-10',
      method: 'pix',
      notes: buildCashSalePaymentNotes('Balcão'),
      createdAtMs: 1001,
    };

    const [summary] = computeCustomerBalances([customer], [cashSale], [cashItem], [autoPayment], '2026-06-20');
    expect(summary.totalPurchasedCents).toBe(12000);
    expect(summary.totalPaidCents).toBe(12000);
    expect(summary.balanceDueCents).toBe(0);
    expect(summary.overdueCents).toBe(0);
    expect(summary.status).toBe('quitado');
    expect(summary.creditLimitExceeded).toBe(false);

    const statement = buildCustomerStatement(customer, [cashSale], [cashItem], [autoPayment], '2026-06-20');
    expect(getReceivableSales(statement)).toHaveLength(0);
  });
});

describe('Cadastros dinâmicos (categorias, formas de pagamento e administradores Master)', () => {
  it('valida categorias dinâmicas impedindo duplicidade e listando em ordem alfabética', () => {
    const existing: ProductCategory[] = [
      { id: 'cat-1', ownerId: 'u1', name: 'Bolos', createdAtMs: 1, updatedAtMs: 1 },
      { id: 'cat-2', ownerId: 'u1', name: 'Doces', createdAtMs: 1, updatedAtMs: 1 },
    ];

    expect(validateCategoryInput({ name: '   ' }, existing).valid).toBe(false);
    expect(validateCategoryInput({ name: 'bolos' }, existing).valid).toBe(false);
    expect(validateCategoryInput({ name: 'Bolos' }, existing, 'cat-1').valid).toBe(true);
    expect(validateCategoryInput({ name: 'Salgados' }, existing).sanitized.name).toBe('Salgados');

    const merged = collectProductCategories([{ category: 'Tortas' }, { category: 'Bolos' }], existing);
    expect(merged).toEqual(['Bolos', 'Doces', 'Tortas']);
    expect(DEFAULT_CATEGORY_NAMES).toContain('Geral');
  });

  it('normaliza, valida, mescla e resolve formas de pagamento dinâmicas', () => {
    expect(normalizePaymentMethodCode('Vale Alimentação / VR')).toBe('vale_alimentacao_vr');
    expect(isValidPaymentMethodCode('vale_alimentacao')).toBe(true);
    expect(isValidPaymentMethodCode('INVÁLIDO!')).toBe(false);

    const methods: WorkspacePaymentMethod[] = [
      { id: 'pm-1', ownerId: 'u1', code: 'pix', label: 'Pix Instantâneo', active: true, createdAtMs: 1, updatedAtMs: 1 },
      {
        id: 'pm-2',
        ownerId: 'u1',
        code: 'vale_alimentacao',
        label: 'Vale Alimentação',
        active: true,
        createdAtMs: 1,
        updatedAtMs: 1,
      },
      { id: 'pm-3', ownerId: 'u1', code: 'cheque', label: 'Cheque', active: false, createdAtMs: 1, updatedAtMs: 1 },
    ];

    expect(validatePaymentMethodInput({ code: '', label: '' }, methods).valid).toBe(false);
    expect(validatePaymentMethodInput({ code: 'pix', label: 'Outro Pix' }, methods).valid).toBe(false);
    expect(validatePaymentMethodInput({ code: 'pix', label: 'Pix QR Code' }, methods, 'pm-1').valid).toBe(true);

    expect(mergePaymentMethodOptions(methods, false).map((m) => m.code)).toEqual(['pix', 'vale_alimentacao']);
    expect(mergePaymentMethodOptions(methods, true)).toHaveLength(3);
    expect(mergePaymentMethodOptions([], false)).toHaveLength(DEFAULT_PAYMENT_METHODS.length);

    expect(getPaymentMethodLabel('pix', methods)).toBe('Pix Instantâneo');
    expect(getPaymentMethodLabel('vale_alimentacao', methods)).toBe('Vale Alimentação');
    expect(getPaymentMethodLabel('dinheiro', [])).toBe('Dinheiro');

    expect(
      validatePaymentInput(
        {
          customerId: 'c1',
          amountCents: 2500,
          paymentDate: '2026-06-15',
          method: 'vale_alimentacao',
          notes: 'Pago com VA',
        },
        methods
      ).valid
    ).toBe(true);

    expect(
      validatePaymentInput(
        {
          customerId: 'c1',
          amountCents: 2500,
          paymentDate: '2026-06-15',
          method: 'cheque',
          notes: '',
        },
        methods
      ).valid
    ).toBe(false);
  });

  it('reconhece e valida administradores Master cadastrados no banco de dados', () => {
    const admins: PlatformAdmin[] = [
      {
        id: 'adm-1',
        ownerId: 'u1',
        email: 'segundo.master@empresa.com',
        label: 'Sócio Operacional',
        createdAtMs: 1,
        updatedAtMs: 1,
      },
    ];

    expect(
      isMasterEmail(
        'segundo.master@empresa.com',
        admins.map((a) => a.email)
      )
    ).toBe(true);
    expect(
      isMasterEmail(
        'comum@empresa.com',
        admins.map((a) => a.email)
      )
    ).toBe(false);

    expect(validatePlatformAdminInput({ email: 'segundo.master@empresa.com', label: 'Dup' }, admins).valid).toBe(false);
    expect(
      validatePlatformAdminInput({ email: 'segundo.master@empresa.com', label: 'Sócio Atualizado' }, admins, 'adm-1')
        .valid
    ).toBe(true);

    const created = validatePlatformAdminInput({ email: '  NOVO@EMPRESA.COM ', label: 'Diretor' }, admins);
    expect(created.valid).toBe(true);
    expect(created.sanitized.email).toBe('novo@empresa.com');
  });
});
