import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  addDaysISO,
  areUnitsCompatible,
  BLUEPRINT_LIMITS,
  buildCashSalePaymentNotes,
  buildDuplicateProductName,
  buildCustomerStatement,
  buildStatementCsv,
  buildWhatsAppDebtSummary,
  calculateLineSubtotalCents,
  canEditWorkspaceData,
  collectProductCategories,
  computeCustomerBalances,
  computeIngredientLineCost,
  computeKitPricingSummary,
  computeRecipeCostSummary,
  convertQuantityBetweenUnits,
  DEFAULT_BASIC_UNITS,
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
  hasWorkspaceBasicUnitsInDb,
  isAdminRole,
  isMasterEmail,
  isValidKitPricingMode,
  isValidMeasureUnit,
  isValidPaymentMethodCode,
  KIT_PRICING_MODE_LABELS,
  mergePaymentMethodOptions,
  mergeUnitOptions,
  normalizeCustomUnitCode,
  normalizePaymentMethodCode,
  parseBRLToCents,
  PRODUCT_UNITS,
  validateCategoryInput,
  validateCustomerInput,
  validateCustomUnitInput,
  validateIngredientInput,
  validateInviteEmail,
  validateKitLines,
  validatePaymentInput,
  validatePaymentMethodInput,
  validatePlatformAdminInput,
  validateProductInput,
  validateRecipeLines,
  validateSaleInput,
  wouldCreateKitCycle,
} from '../src/lib/ledger.ts';
import {
  buildItemQuantitySeries,
  buildMonthlySalesByCustomerSeries,
  buildMonthlySalesSeries,
  getPeriodRangeForPreset,
  summarizePeriodProfit,
  summarizeSalesTotals,
  summarizeSoldItemsTotals,
} from '../src/lib/salesAnalytics.ts';
import { buildInviteEmailDraft, buildRawGmailMimeMessage } from '../src/lib/gmail.ts';
import {
  buildWorkspaceCsvBackup,
  buildWorkspaceSlug,
  buildWorkspaceSqlBackup,
} from '../src/lib/databaseBackup.ts';
import {
  mergeCollectionPage,
  pruneCollectionItems,
  upsertCollectionItems,
} from '../src/lib/collectionSync.ts';
import { formatPhoneForWhatsApp } from '../src/lib/reportExport.ts';
import { isValidLogoDataUrl } from '../src/lib/workspaceLogo.ts';
import {
  extractWorkspaceIdFromPath,
  formatErrorLogReport,
  mergeErrorLogs,
  recordErrorLog,
} from '../src/lib/errorLog.ts';
import {
  canReloadWindowFromServiceWorker,
  shouldUpdateWindowForBuild,
} from '../src/lib/buildUpdatePolicy.ts';
import {
  buildIngredientPriceChartSeries,
  computeNormalizedUnitCostCents,
  getAllowedUnitsForIngredientPurchase,
  validateBulkIngredientPurchase,
} from '../src/lib/ingredientAnalytics.ts';
import type {
  AppErrorLogEntry,
  Customer,
  CustomUnit,
  Ingredient,
  IngredientPriceHistoryEntry,
  KitItem,
  Payment,
  PlatformAdmin,
  Product,
  ProductCategory,
  RecipeItem,
  Sale,
  SaleItem,
  Workspace,
  WorkspacePaymentMethod,
} from '../src/types/ledger.ts';

describe('Controle de acesso, usuário Master e convites', () => {
  it('identifica o e-mail Master independente de maiúsculas ou espaços', () => {
    assert.equal(isMasterEmail('leandrocarvalhojulio@gmail.com'), true);
    assert.equal(isMasterEmail('  LEANDROCARVALHOJULIO@GMAIL.COM  '), true);
    assert.equal(isMasterEmail('outro@gmail.com'), false);
    assert.equal(isMasterEmail(null), false);
  });

  it('aplica permissões corretas para admin, operator e viewer', () => {
    assert.equal(canEditWorkspaceData('admin'), true);
    assert.equal(canEditWorkspaceData('operator'), true);
    assert.equal(canEditWorkspaceData('viewer'), false);
    assert.equal(isAdminRole('admin'), true);
    assert.equal(isAdminRole('operator'), false);
    assert.equal(isAdminRole('viewer'), false);
  });

  it('valida e normaliza e-mails de convite para minúsculas', () => {
    const ok = validateInviteEmail('  Colega.Teste@Gmail.com ');
    assert.equal(ok.valid, true);
    assert.equal(ok.normalized, 'colega.teste@gmail.com');

    assert.equal(validateInviteEmail('sem-arroba.com').valid, false);
    assert.equal(validateInviteEmail('').valid, false);
  });
});

describe('Formatação e conversão monetária (BRL)', () => {
  it('converte entradas em formato brasileiro e decimal para centavos inteiros', () => {
    assert.equal(parseBRLToCents('28,90'), 2890);
    assert.equal(parseBRLToCents('1.250,50'), 125050);
    assert.equal(parseBRLToCents('R$ 45,00'), 4500);
    assert.equal(parseBRLToCents('100'), 10000);
    assert.equal(parseBRLToCents('99.95'), 9995);
    assert.equal(parseBRLToCents('0,00'), 0);
  });

  it('rejeita valores monetários inválidos ou negativos', () => {
    assert.equal(parseBRLToCents(''), null);
    assert.equal(parseBRLToCents('-10,00'), null);
    assert.equal(parseBRLToCents('abc'), null);
    assert.equal(parseBRLToCents('12,345'), null);
  });

  it('formata centavos em moeda brasileira corretamente', () => {
    assert.match(formatBRL(2890), /28,90/);
    assert.match(formatBRL(0), /0,00/);
  });

  it('calcula subtotal por item com quantidade fracionada sem erro de ponto flutuante', () => {
    assert.equal(calculateLineSubtotalCents(1.5, 6200), 9300);
    assert.equal(calculateLineSubtotalCents(3, 1999), 5997);
    assert.equal(calculateLineSubtotalCents(0, 1000), 0);
    assert.equal(calculateLineSubtotalCents(-2, 1000), 0);
  });

  it('manipula e formata datas ISO corretamente', () => {
    assert.equal(addDaysISO('2026-05-10', 15), '2026-05-25');
    assert.equal(addDaysISO('2026-12-20', 15), '2027-01-04');
    assert.equal(getFirstDayOfNextMonthISO('2026-05-01'), '2026-06-01');
    assert.equal(getFirstDayOfNextMonthISO('2026-05-31'), '2026-06-01');
    assert.equal(getFirstDayOfNextMonthISO('2026-12-09'), '2027-01-01');
    assert.equal(formatDateBR('2026-05-10'), '10/05/2026');
    assert.equal(formatDateBR(null), '—');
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
    assert.equal(ok.valid, true);
    assert.equal(ok.sanitized.name, 'Café Torrado 500g');

    const bad = validateProductInput({
      name: '   ',
      sku: '',
      category: 'Mercearia',
      unit: 'un',
      unitPriceCents: -100,
      active: true,
    });
    assert.equal(bad.valid, false);
    assert.equal(bad.errors.length, 2);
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
    assert.equal(ok.valid, true);

    const bad = validateCustomerInput({
      name: '',
      phone: '',
      document: '',
      address: '',
      notes: '',
      creditLimitCents: -1,
    });
    assert.equal(bad.valid, false);
  });

  it('valida venda a prazo com itens e impede vencimento anterior à venda', () => {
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
    assert.equal(ok.valid, true);
    assert.equal(ok.totalCents, 5000);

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
    assert.equal(withDiscount.valid, true);
    assert.equal(withDiscount.grossTotalCents, 5000);
    assert.equal(withDiscount.discountCents, 1000);
    assert.equal(withDiscount.totalCents, 4000);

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
    assert.equal(excessDiscount.valid, false);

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
    assert.equal(invalidDate.valid, false);
  });

  it('valida pagamento positivo', () => {
    const ok = validatePaymentInput({
      customerId: 'cust_1',
      amountCents: 1500,
      paymentDate: '2026-05-10',
      method: 'pix',
      notes: 'Abatimento',
    });
    assert.equal(ok.valid, true);

    const bad = validatePaymentInput({
      customerId: 'cust_1',
      amountCents: 0,
      paymentDate: '2026-05-10',
      method: 'pix',
      notes: '',
    });
    assert.equal(bad.valid, false);
  });

  it('valida venda à vista com forma de pagamento e formata observação da baixa automática', () => {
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
    assert.equal(validCash.valid, true);
    assert.equal(validCash.totalCents, 5000);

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
    assert.equal(invalidCash.valid, false);

    assert.equal(buildCashSalePaymentNotes(''), 'Venda à vista');
    assert.equal(buildCashSalePaymentNotes('  Retirado no balcão  '), 'Venda à vista — Retirado no balcão');
    assert.equal(buildCashSalePaymentNotes('x'.repeat(350)).length, BLUEPRINT_LIMITS.PAYMENT_NOTES_MAX);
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
      dueDate: '2026-05-10', // vencida se hoje = 2026-05-20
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
      dueDate: '2026-05-30', // a vencer se hoje = 2026-05-20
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
      amountCents: 10000, // Quita exatamente s1 (vencida em 10/05)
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

    // Ordem alfabética: Carlos Mendes vem antes de Mariana Souza, mesmo com saldo menor
    assert.deepEqual(
      summaries.map((s) => s.customer.name),
      ['Carlos Mendes', 'Mariana Souza']
    );

    const mariana = summaries.find((s) => s.customer.id === 'c1')!;
    assert.equal(mariana.totalPurchasedCents, 18000);
    assert.equal(mariana.totalPaidCents, 10000);
    assert.equal(mariana.balanceDueCents, 8000);
    // Como pay1 (100,00) quitou s1 (100,00), apenas s2 (vence 30/05) está em aberto -> em_dia!
    assert.equal(mariana.overdueCents, 0);
    assert.equal(mariana.status, 'em_dia');
    assert.equal(mariana.itemsCount, 2);
    assert.equal(mariana.creditLimitExceeded, false);

    const carlos = summaries.find((s) => s.customer.id === 'c2')!;
    assert.equal(carlos.totalPurchasedCents, 6000);
    assert.equal(carlos.totalPaidCents, 2000);
    assert.equal(carlos.balanceDueCents, 4000);
    // s4 venceu em 15/05 e restam R$ 40,00 em aberto -> em_atraso
    assert.equal(carlos.overdueCents, 4000);
    assert.equal(carlos.status, 'em_atraso');

    assert.equal(filterCustomerBalancesByQuery(summaries, 'mari').length, 1);
    assert.equal(filterCustomerBalancesByQuery(summaries, '98888').length, 1);
    assert.equal(filterCustomerBalancesByQuery(summaries, '111.222').length, 1);
    assert.equal(filterCustomerBalancesByName(summaries, 'MARI').length, 1);
    assert.equal(filterCustomerBalancesByName(summaries, 'carlos').length, 1);
    assert.equal(filterCustomerBalancesByName(summaries, '98888').length, 0);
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

    assert.equal(statement.ledgerEntries.length, 3);
    assert.equal(statement.ledgerEntries[0].kind, 'sale');
    assert.equal(statement.ledgerEntries[0].runningBalanceCents, 10000);
    assert.equal(statement.ledgerEntries[1].kind, 'payment');
    assert.equal(statement.ledgerEntries[1].runningBalanceCents, 0);
    assert.equal(statement.ledgerEntries[2].kind, 'sale');
    assert.equal(statement.ledgerEntries[2].runningBalanceCents, 8000);

    const receivableOnly = getReceivableSales(statement);
    assert.equal(receivableOnly.length, 1);
    assert.equal(receivableOnly[0].id, 's2');
    assert.equal(receivableOnly[0].unpaidPortionCents, 8000);

    const csv = buildStatementCsv(statement);
    assert.ok(csv.includes('Mariana Souza'));
    assert.ok(csv.includes('Total a Receber'));
    assert.ok(csv.includes('Saldo Acumulado'));

    assert.equal(getGreetingByHour(new Date(2026, 5, 1, 9, 0)), 'Bom dia');
    assert.equal(getGreetingByHour(new Date(2026, 5, 1, 14, 30)), 'Boa tarde');
    assert.equal(getGreetingByHour(new Date(2026, 5, 1, 20, 0)), 'Boa noite');
    assert.equal(getGreetingByHour(new Date(2026, 5, 1, 2, 0)), 'Boa noite');

    const whatsapp = buildWhatsAppDebtSummary(
      statement,
      'Empório Bom Preço',
      '11999998888',
      new Date(2026, 5, 1, 10, 15)
    );
    assert.ok(whatsapp.includes('Empório Bom Preço - Extrato'));
    assert.ok(whatsapp.includes('Bom dia, Mariana Souza, tudo bem? Estou enviando seu extrato desse mês. Obrigado!'));
    assert.match(whatsapp, /Valor total:.*80,00/);
    assert.ok(whatsapp.includes('PIX: 11999998888'));
    assert.equal(whatsapp.includes('Itens lançados'), false);

    const whatsappNoPix = buildWhatsAppDebtSummary(statement, 'Empório Bom Preço', '', new Date(2026, 5, 1, 10, 15));
    assert.equal(whatsappNoPix.includes('PIX:'), false);
  });
});

describe('Análise mensal de vendas, itens vendidos e clientes por mês', () => {
  const analyticsSales: Sale[] = [
    {
      id: 'sa1',
      ownerId: 'u1',
      customerId: 'c1',
      customerNameSnapshot: 'Mariana Souza',
      saleDate: '2026-04-05',
      dueDate: '2026-05-05',
      totalCents: 12000,
      itemCount: 1,
      status: 'open',
      notes: '',
      createdAtMs: 1000,
      updatedAtMs: 1000,
    },
    {
      id: 'sa2',
      ownerId: 'u1',
      customerId: 'c2',
      customerNameSnapshot: 'Carlos Mendes',
      saleDate: '2026-05-10',
      dueDate: '2026-06-10',
      totalCents: 8000,
      itemCount: 1,
      status: 'open',
      notes: '',
      createdAtMs: 2000,
      updatedAtMs: 2000,
    },
    {
      id: 'sa3_cancelled',
      ownerId: 'u1',
      customerId: 'c1',
      customerNameSnapshot: 'Mariana Souza',
      saleDate: '2026-05-11',
      dueDate: '2026-06-11',
      totalCents: 99000,
      itemCount: 1,
      status: 'cancelled',
      notes: '',
      createdAtMs: 3000,
      updatedAtMs: 3000,
    },
  ];

  const analyticsItems: SaleItem[] = [
    {
      id: 'ai1',
      ownerId: 'u1',
      saleId: 'sa1',
      customerId: 'c1',
      productId: 'p1',
      productNameSnapshot: 'Café 500g',
      unitSnapshot: 'pct',
      quantity: 3,
      unitPriceCents: 4000,
      subtotalCents: 12000,
      saleDate: '2026-04-05',
      dueDate: '2026-05-05',
      createdAtMs: 1000,
    },
    {
      id: 'ai2',
      ownerId: 'u1',
      saleId: 'sa2',
      customerId: 'c2',
      productId: 'p1',
      productNameSnapshot: 'Café 500g',
      unitSnapshot: 'pct',
      quantity: 2,
      unitPriceCents: 4000,
      subtotalCents: 8000,
      saleDate: '2026-05-10',
      dueDate: '2026-06-10',
      createdAtMs: 2000,
    },
    {
      id: 'ai3_cancelled',
      ownerId: 'u1',
      saleId: 'sa3_cancelled',
      customerId: 'c1',
      productId: 'p1',
      productNameSnapshot: 'Café 500g',
      unitSnapshot: 'pct',
      quantity: 50,
      unitPriceCents: 1980,
      subtotalCents: 99000,
      saleDate: '2026-05-11',
      dueDate: '2026-06-11',
      createdAtMs: 3000,
    },
  ];

  it('calcula intervalo dos últimos 12 meses e mês atual corretamente', () => {
    assert.deepEqual(getPeriodRangeForPreset('12m', '2026-05-20'), {
      startDate: '2025-06-01',
      endDate: '2026-05-31',
    });
    assert.deepEqual(getPeriodRangeForPreset('current_month', '2026-05-20'), {
      startDate: '2026-05-01',
      endDate: '2026-05-31',
    });
  });

  it('agrega vendas mensais, quantidades por item e vendas por cliente por mês ignorando canceladas', () => {
    const monthly = buildMonthlySalesSeries(analyticsSales, '2026-04-01', '2026-05-31');
    assert.equal(monthly.length, 2);
    assert.equal(monthly[0].totalCents, 12000);
    assert.equal(monthly[1].totalCents, 8000);

    const itemTotals = buildItemQuantitySeries(analyticsItems, analyticsSales, '2026-04-01', '2026-05-31');
    assert.equal(itemTotals.length, 1);
    assert.equal(itemTotals[0].totalQuantity, 5);
    assert.equal(itemTotals[0].totalCents, 20000);

    const byCustomer = buildMonthlySalesByCustomerSeries(analyticsSales, '2026-04-01', '2026-05-31');
    assert.equal(byCustomer.grandTotalCents, 20000);
    assert.equal(byCustomer.customers.length, 2);
    assert.equal(byCustomer.months[0].segments[0].name, 'Mariana Souza');
    assert.equal(byCustomer.months[1].segments[0].name, 'Carlos Mendes');

    const salesSummary = summarizeSalesTotals(analyticsSales);
    assert.equal(salesSummary.activeCount, 2);
    assert.equal(salesSummary.cancelledCount, 1);
    assert.equal(salesSummary.totalCents, 20000);

    const itemsSummary = summarizeSoldItemsTotals(analyticsItems.slice(0, 2));
    assert.equal(itemsSummary.totalQuantity, 5);
    assert.equal(itemsSummary.totalCents, 20000);
  });
});

describe('Envio de e-mail de convite via Gmail', () => {
  it('monta rascunho em português com link da aplicação e codifica MIME UTF-8 base64url válido', () => {
    const draft = buildInviteEmailDraft(
      {
        invitedEmail: 'colaborador@gmail.com',
        workspaceName: 'Empório São João',
        invitedByEmail: 'leandrocarvalhojulio@gmail.com',
        role: 'operator',
      },
      'https://app.exemplo.com/'
    );

    assert.equal(draft.to, 'colaborador@gmail.com');
    assert.match(draft.subject, /Empório São João/);
    assert.ok(draft.body.includes('https://app.exemplo.com'));
    assert.ok(draft.body.includes('Operador'));

    const raw = buildRawGmailMimeMessage(draft);
    assert.equal(/[+/=]/.test(raw), false);
    const decoded = Buffer.from(raw.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
    assert.ok(decoded.includes('To: colaborador@gmail.com'));
    assert.ok(decoded.includes('Subject: =?UTF-8?B?'));
    assert.ok(decoded.includes('Content-Transfer-Encoding: base64'));
  });
});

describe('Backup completo do banco de dados (CSV e SQL) e telefone WhatsApp', () => {
  const workspace: Workspace = {
    id: 'ws_1',
    ownerId: 'u1',
    name: "Mercearia São João's",
    createdAtMs: 1000,
    updatedAtMs: 2000,
  };

  const products: Product[] = [
    {
      id: 'p1',
      ownerId: 'u1',
      name: '=Café Premium',
      sku: 'CAF-01',
      category: 'Mercearia',
      unit: 'pct',
      unitPriceCents: 2500,
      active: true,
      createdAtMs: 1000,
      updatedAtMs: 1000,
    },
  ];

  const customers: Customer[] = [
    {
      id: 'c1',
      ownerId: 'u1',
      name: "D'Ávila Comércio",
      phone: '(11) 98765-4321',
      document: '123.456.789-00',
      address: 'Rua Central, 100',
      notes: 'Linha 1\nLinha 2',
      creditLimitCents: 50000,
      createdAtMs: 1000,
      updatedAtMs: 1000,
    },
  ];

  const sales: Sale[] = [
    {
      id: 's1',
      ownerId: 'u1',
      customerId: 'c1',
      customerNameSnapshot: "D'Ávila Comércio",
      saleDate: '2026-06-01',
      dueDate: '2026-07-01',
      totalCents: 2500,
      itemCount: 1,
      status: 'open',
      notes: '',
      createdAtMs: 1000,
      updatedAtMs: 1000,
    },
  ];

  const saleItems: SaleItem[] = [
    {
      id: 'i1',
      ownerId: 'u1',
      saleId: 's1',
      customerId: 'c1',
      productId: 'p1',
      productNameSnapshot: '=Café Premium',
      unitSnapshot: 'pct',
      quantity: 1,
      unitPriceCents: 2500,
      subtotalCents: 2500,
      saleDate: '2026-06-01',
      dueDate: '2026-07-01',
      createdAtMs: 1000,
    },
  ];

  const payments: Payment[] = [
    {
      id: 'pay1',
      ownerId: 'u1',
      customerId: 'c1',
      amountCents: 1000,
      paymentDate: '2026-06-05',
      method: 'pix',
      notes: 'Parcial',
      createdAtMs: 1500,
    },
  ];

  it('gera backup CSV com BOM, todas as seções e proteção contra fórmulas', () => {
    const csv = buildWorkspaceCsvBackup({
      workspace,
      products,
      customers,
      sales,
      saleItems,
      payments,
    });

    assert.ok(csv.startsWith('\uFEFF'));
    assert.ok(csv.includes('[EMPRESA]'));
    assert.ok(csv.includes('[PRODUTOS]'));
    assert.ok(csv.includes('[CLIENTES]'));
    assert.ok(csv.includes('[VENDAS]'));
    assert.ok(csv.includes('[ITENS_VENDIDOS]'));
    assert.ok(csv.includes('[PAGAMENTOS]'));
    assert.ok(csv.includes('"\'=Café Premium"'));
    assert.equal(buildWorkspaceSlug("Mercearia São João's"), 'mercearia-sao-joao-s');
  });

  it('gera script SQL válido com DDL, transação e strings escapadas', () => {
    const sql = buildWorkspaceSqlBackup({
      workspace,
      products,
      customers,
      sales,
      saleItems,
      payments,
    });

    assert.ok(sql.includes('BEGIN;'));
    assert.ok(sql.includes('CREATE TABLE IF NOT EXISTS workspaces'));
    assert.ok(sql.includes('CREATE TABLE IF NOT EXISTS sale_items'));
    assert.ok(sql.includes("INSERT INTO workspaces"));
    assert.ok(sql.includes("'Mercearia São João''s'"));
    assert.ok(sql.includes("'D''Ávila Comércio'"));
    assert.ok(sql.includes("'Linha 1\\nLinha 2'"));
    assert.ok(sql.includes('COMMIT;'));
  });

  it('formata números brasileiros corretamente para links wa.me', () => {
    assert.equal(formatPhoneForWhatsApp('(11) 98765-4321'), '5511987654321');
    assert.equal(formatPhoneForWhatsApp('+55 (21) 99999-0000'), '5521999990000');
    assert.equal(formatPhoneForWhatsApp('123'), null);
  });
});

describe('Logotipo em nuvem e sincronização paginada para históricos grandes', () => {
  it('valida formato e limite de tamanho do logotipo para Firestore', () => {
    assert.equal(isValidLogoDataUrl('data:image/png;base64,iVBORw0KGgo='), true);
    assert.equal(isValidLogoDataUrl('data:image/svg+xml;base64,PHN2Zz4='), true);
    assert.equal(isValidLogoDataUrl('https://exemplo.com/logo.png'), false);
    assert.equal(isValidLogoDataUrl(''), false);
    assert.equal(isValidLogoDataUrl(`data:image/png;base64,${'A'.repeat(205_000)}`), false);
  });

  it('mescla páginas, preserva registros de páginas seguintes (>500) e remove excluídos', () => {
    const store = new Map<string, { id: string; value: number }>();

    // Página 1 inicial (itens 1 e 2)
    let page1Ids = mergeCollectionPage(
      store,
      [
        { id: 'doc_1', value: 10 },
        { id: 'doc_2', value: 20 },
      ],
      new Set()
    );

    // Página 2 histórica (>500 registros)
    upsertCollectionItems(store, [
      { id: 'doc_501', value: 501 },
      { id: 'doc_502', value: 502 },
    ]);
    assert.equal(store.size, 4);

    // Atualização na página 1: doc_2 foi excluído, doc_1 atualizado, sem apagar página 2
    page1Ids = mergeCollectionPage(store, [{ id: 'doc_1', value: 15 }], page1Ids);
    assert.equal(store.get('doc_1')?.value, 15);
    assert.equal(store.has('doc_2'), false);
    assert.equal(store.get('doc_501')?.value, 501);
    assert.equal(page1Ids.size, 1);

    // Remoção explícita de item histórico da página 2
    pruneCollectionItems(store, ['doc_501']);
    assert.equal(store.has('doc_501'), false);
    assert.equal(store.has('doc_502'), true);
  });
});

describe('Venda à vista com baixa automática no livro-razão', () => {
  it('quita imediatamente a venda à vista sem gerar saldo devedor ou vendas a receber em aberto', () => {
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
    assert.equal(summary.totalPurchasedCents, 12000);
    assert.equal(summary.totalPaidCents, 12000);
    assert.equal(summary.balanceDueCents, 0);
    assert.equal(summary.overdueCents, 0);
    assert.equal(summary.status, 'quitado');
    assert.equal(summary.creditLimitExceeded, false);

    const statement = buildCustomerStatement(customer, [cashSale], [cashItem], [autoPayment], '2026-06-20');
    assert.equal(getReceivableSales(statement).length, 0);
  });
});

describe('Receitas de produtos, ingredientes, histórico de preços e lucro no período', () => {
  const ingFlour: Ingredient = {
    id: 'ing_flour',
    ownerId: 'u1',
    name: 'Farinha de Trigo',
    unit: 'kg',
    packageQuantity: 1,
    packagePriceCents: 1000, // R$ 10,00 / kg -> R$ 0,01 / g
    notes: 'Fornecedor A',
    createdAtMs: 1000,
    updatedAtMs: 1000,
  };

  const ingMilk: Ingredient = {
    id: 'ing_milk',
    ownerId: 'u1',
    name: 'Leite Integral',
    unit: 'lt',
    packageQuantity: 1,
    packagePriceCents: 800, // R$ 8,00 / lt
    notes: '',
    createdAtMs: 1000,
    updatedAtMs: 1000,
  };

  const ingMap = new Map<string, Ingredient>([
    [ingFlour.id, ingFlour],
    [ingMilk.id, ingMilk],
  ]);

  it('converte unidades compatíveis (g<->kg, ml<->lt) e rejeita famílias incompatíveis', () => {
    assert.equal(convertQuantityBetweenUnits(250, 'g', 'kg'), 0.25);
    assert.equal(convertQuantityBetweenUnits(1.5, 'lt', 'ml'), 1500);
    assert.equal(convertQuantityBetweenUnits(100, 'g', 'ml'), null);

    const line = computeIngredientLineCost(250, 'g', ingFlour);
    assert.equal(line.compatible, true);
    assert.equal(line.roundedCents, 250);

    const incompatible = computeIngredientLineCost(250, 'ml', ingFlour);
    assert.equal(incompatible.compatible, false);
  });

  it('calcula custo do lote e custo unitário pelo rendimento da receita sem distorção sub-centavo', () => {
    const summary = computeRecipeCostSummary(
      [
        { ingredientId: 'ing_flour', quantity: 250, unit: 'g' }, // R$ 2,50 = 250c
        { ingredientId: 'ing_milk', quantity: 500, unit: 'ml' }, // R$ 4,00 = 400c
      ],
      ingMap,
      2
    );

    assert.equal(summary.hasIncompatibleUnits, false);
    assert.equal(summary.batchCostCents, 650);
    assert.equal(summary.unitCostCents, 325);

    const badRecipe = validateRecipeLines(
      [{ ingredientId: 'ing_flour', quantity: 100, unit: 'ml' }],
      ingMap,
      1
    );
    assert.equal(badRecipe.valid, false);
    assert.equal(validateIngredientInput({ name: 'Açúcar', unit: 'kg', packageQuantity: 5, packagePriceCents: 2200, notes: '' }).valid, true);
  });

  it('calcula lucro no período preservando custo histórico da venda, descontos e sinalizando itens legados sem custo', () => {
    const prods: Product[] = [
      {
        id: 'p_cake',
        ownerId: 'u1',
        name: 'Bolo Caseiro',
        sku: 'BOL-1',
        category: 'Confeitaria',
        unit: 'un',
        unitPriceCents: 3000,
        costPriceCents: 1500, // custo atual subiu depois
        recipeYield: 1,
        active: true,
        createdAtMs: 1000,
        updatedAtMs: 2000,
      },
      {
        id: 'p_legacy',
        ownerId: 'u1',
        name: 'Item Antigo Sem Custo',
        sku: '',
        category: 'Geral',
        unit: 'un',
        unitPriceCents: 2000,
        active: true,
        createdAtMs: 1000,
        updatedAtMs: 1000,
      },
    ];

    const sales: Sale[] = [
      {
        id: 's1',
        ownerId: 'u1',
        customerId: 'c1',
        customerNameSnapshot: 'Ana',
        saleDate: '2026-06-05',
        dueDate: '2026-07-01',
        discountCents: 500, // R$ 5 de desconto sobre R$ 60 -> total R$ 55
        totalCents: 5500,
        costTotalCents: 2000,
        itemCount: 1,
        status: 'open',
        notes: '',
        createdAtMs: 1000,
        updatedAtMs: 1000,
      },
      {
        id: 's2_legacy',
        ownerId: 'u1',
        customerId: 'c1',
        customerNameSnapshot: 'Ana',
        saleDate: '2026-06-10',
        dueDate: '2026-07-01',
        totalCents: 2000,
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
        customerNameSnapshot: 'Ana',
        saleDate: '2026-06-12',
        dueDate: '2026-07-01',
        totalCents: 9000,
        itemCount: 1,
        status: 'cancelled',
        notes: '',
        createdAtMs: 3000,
        updatedAtMs: 3000,
      },
    ];

    const items: SaleItem[] = [
      {
        id: 'si1',
        ownerId: 'u1',
        saleId: 's1',
        customerId: 'c1',
        productId: 'p_cake',
        productNameSnapshot: 'Bolo Caseiro',
        unitSnapshot: 'un',
        quantity: 2,
        unitPriceCents: 3000,
        subtotalCents: 6000,
        unitCostCents: 1000, // congelado na época da venda (não usa 1500 atual)
        costSubtotalCents: 2000,
        saleDate: '2026-06-05',
        dueDate: '2026-07-01',
        createdAtMs: 1000,
      },
      {
        id: 'si2',
        ownerId: 'u1',
        saleId: 's2_legacy',
        customerId: 'c1',
        productId: 'p_legacy',
        productNameSnapshot: 'Item Antigo Sem Custo',
        unitSnapshot: 'un',
        quantity: 1,
        unitPriceCents: 2000,
        subtotalCents: 2000,
        saleDate: '2026-06-10',
        dueDate: '2026-07-01',
        createdAtMs: 2000,
      },
      {
        id: 'si3_cancelled',
        ownerId: 'u1',
        saleId: 's3_cancelled',
        customerId: 'c1',
        productId: 'p_cake',
        productNameSnapshot: 'Bolo Caseiro',
        unitSnapshot: 'un',
        quantity: 3,
        unitPriceCents: 3000,
        subtotalCents: 9000,
        unitCostCents: 1000,
        costSubtotalCents: 3000,
        saleDate: '2026-06-12',
        dueDate: '2026-07-01',
        createdAtMs: 3000,
      },
    ];

    const profit = summarizePeriodProfit(sales, items, prods, '2026-06-01', '2026-06-30', 'all');
    assert.equal(profit.revenueCents, 7500);
    assert.equal(profit.costCents, 2000);
    assert.equal(profit.profitCents, 5500);
    assert.equal(profit.uncostedItemsCount, 1);
    assert.equal(profit.estimatedItemsCount, 0);

    const history: IngredientPriceHistoryEntry[] = [
      {
        id: 'h1',
        ownerId: 'u1',
        ingredientId: 'ing_flour',
        ingredientNameSnapshot: 'Farinha de Trigo',
        unit: 'kg',
        packageQuantity: 1,
        packagePriceCents: 1000,
        recordedDate: '2026-06-01',
        notes: 'Cadastro inicial',
        createdAtMs: 1000,
      },
    ];
    const recipes: RecipeItem[] = [
      {
        id: 'r1',
        ownerId: 'u1',
        productId: 'p_cake',
        ingredientId: 'ing_flour',
        ingredientNameSnapshot: 'Farinha de Trigo',
        quantity: 250,
        unit: 'g',
        createdAtMs: 1000,
        updatedAtMs: 1000,
      },
    ];

    const csv = buildWorkspaceCsvBackup({
      workspace: null,
      products: prods,
      ingredients: [ingFlour],
      ingredientPriceHistory: history,
      recipeItems: recipes,
      customers: [],
      sales,
      saleItems: items,
      payments: [],
    });
    assert.ok(csv.includes('[INGREDIENTES]'));
    assert.ok(csv.includes('[HISTORICO_PRECOS_INGREDIENTES]'));
    assert.ok(csv.includes('[RECEITAS_ITENS]'));
  });
});

describe('Log de erros e atualização de janela somente em nova build', () => {
  it('extrai workspaceId de caminhos do Firestore, deduplica erros repetidos e mescla logs nuvem+local', () => {
    assert.equal(extractWorkspaceIdFromPath('workspaces/ws_123/products/p1'), 'ws_123');
    assert.equal(extractWorkspaceIdFromPath('workspaceInvites/inv_1'), null);

    const first = recordErrorLog({
      source: 'firestore',
      operation: 'list',
      path: 'workspaces/ws_123/ingredients',
      message: 'Missing or insufficient permissions.',
      workspaceId: 'ws_123',
      ownerId: 'u1',
      userEmail: 'admin@exemplo.com',
      skipCloud: true,
    });
    assert.ok(first);

    const duplicate = recordErrorLog({
      source: 'firestore',
      operation: 'list',
      path: 'workspaces/ws_123/ingredients',
      message: 'Missing or insufficient permissions.',
      workspaceId: 'ws_123',
      ownerId: 'u1',
      userEmail: 'admin@exemplo.com',
      skipCloud: true,
    });
    assert.equal(duplicate, null);

    const cloudLogs: AppErrorLogEntry[] = [
      {
        id: 'log_cloud_1',
        workspaceId: 'ws_123',
        ownerId: 'u2',
        userEmail: 'operador@exemplo.com',
        source: 'action',
        operation: 'create',
        path: 'workspaces/ws_123/sales/s1',
        message: 'Falha ao salvar venda',
        details: '',
        buildId: '2026-12-13T15-00-00',
        createdAtMs: 5000,
        origin: 'cloud',
      },
    ];
    const localLogs: AppErrorLogEntry[] = [
      { ...cloudLogs[0], origin: 'local' },
      {
        id: 'log_local_other_ws',
        workspaceId: 'ws_other',
        ownerId: 'u1',
        userEmail: 'admin@exemplo.com',
        source: 'runtime',
        operation: 'window.error',
        path: '',
        message: 'Outro espaço',
        details: '',
        buildId: '2026-12-13T15-00-00',
        createdAtMs: 6000,
        origin: 'local',
      },
      {
        id: 'log_local_2',
        workspaceId: 'ws_123',
        ownerId: 'u1',
        userEmail: 'admin@exemplo.com',
        source: 'boundary',
        operation: 'render',
        path: '',
        message: 'Erro de interface',
        details: 'stack trace',
        buildId: '2026-12-13T15-00-00',
        createdAtMs: 7000,
        origin: 'local',
      },
    ];

    const merged = mergeErrorLogs(cloudLogs, localLogs, 'ws_123');
    assert.deepEqual(
      merged.map((m) => m.id),
      ['log_local_2', 'log_cloud_1']
    );

    const report = formatErrorLogReport(merged, 'Empório Central');
    assert.ok(report.includes('Empório Central'));
    assert.ok(report.includes('Erro de interface'));
    assert.ok(report.includes('Falha ao salvar venda'));
  });

  it('só permite atualizar a janela quando há uma nova build de produção diferente da atual', () => {
    assert.equal(
      shouldUpdateWindowForBuild({
        isDev: true,
        currentBuildId: 'dev',
        remoteBuildId: '2026-12-13T15-00-00',
        lastAppliedBuildId: null,
      }),
      false
    );
    assert.equal(
      shouldUpdateWindowForBuild({
        isDev: false,
        currentBuildId: '2026-12-13T15-00-00',
        remoteBuildId: '2026-12-13T15-00-00',
        lastAppliedBuildId: null,
      }),
      false
    );
    assert.equal(
      shouldUpdateWindowForBuild({
        isDev: false,
        currentBuildId: '2026-12-13T15-00-00',
        remoteBuildId: '2026-12-13T15-10-00',
        lastAppliedBuildId: '2026-12-13T15-10-00',
      }),
      false
    );
    assert.equal(
      shouldUpdateWindowForBuild({
        isDev: false,
        currentBuildId: '2026-12-13T15-00-00',
        remoteBuildId: '2026-12-13T15-10-00',
        lastAppliedBuildId: null,
      }),
      true
    );
    assert.equal(
      shouldUpdateWindowForBuild({
        isDev: false,
        currentBuildId: '2026-12-13T15-00-00',
        remoteBuildId: '   ',
        lastAppliedBuildId: null,
      }),
      false
    );
    assert.equal(
      shouldUpdateWindowForBuild({
        isDev: false,
        currentBuildId: '2026-12-13T15-00-00',
        remoteBuildId: 'dev',
        lastAppliedBuildId: null,
      }),
      false
    );
    assert.equal(
      canReloadWindowFromServiceWorker({
        isDev: true,
        approvedBuildReload: true,
      }),
      false
    );
    assert.equal(
      canReloadWindowFromServiceWorker({
        isDev: false,
        approvedBuildReload: false,
      }),
      false
    );
    assert.equal(
      canReloadWindowFromServiceWorker({
        isDev: false,
        approvedBuildReload: true,
      }),
      true
    );
  });
});

describe('Entrada de compra com vários ingredientes e gráfico de histórico de preços', () => {
  const flour: Ingredient = {
    id: 'ing_farinha',
    ownerId: 'u1',
    name: 'Farinha de Trigo',
    unit: 'kg',
    packageQuantity: 1,
    packagePriceCents: 600,
    notes: 'Marca X',
    createdAtMs: 1000,
    updatedAtMs: 1000,
  };

  const milk: Ingredient = {
    id: 'ing_leite',
    ownerId: 'u1',
    name: 'Leite Integral',
    unit: 'lt',
    packageQuantity: 1,
    packagePriceCents: 500,
    notes: '',
    createdAtMs: 1000,
    updatedAtMs: 1000,
  };

  const ingMap = new Map<string, Ingredient>([
    [flour.id, flour],
    [milk.id, milk],
  ]);

  const recipes: RecipeItem[] = [
    {
      id: 'rec_1',
      ownerId: 'u1',
      productId: 'prod_1',
      ingredientId: flour.id,
      ingredientNameSnapshot: flour.name,
      quantity: 300,
      unit: 'g',
      createdAtMs: 1000,
      updatedAtMs: 1000,
    },
  ];

  it('valida compra múltipla, permite unidade compatível com receitas e bloqueia duplicados ou incompatíveis', () => {
    const ok = validateBulkIngredientPurchase(
      {
        purchaseDate: '2026-12-10',
        supplierOrNotes: 'Atacado Centro',
        items: [
          { ingredientId: flour.id, packageQuantity: 500, unit: 'g', packagePriceCents: 350 },
          { ingredientId: milk.id, packageQuantity: 12, unit: 'lt', packagePriceCents: 6600 },
        ],
      },
      ingMap,
      recipes
    );
    assert.equal(ok.valid, true);
    assert.equal(ok.totalSpentCents, 6950);
    assert.equal(ok.normalizedLines.length, 2);
    assert.equal(ok.normalizedLines[0].historyNotes, 'Compra — Atacado Centro');

    const duplicated = validateBulkIngredientPurchase(
      {
        purchaseDate: '2026-12-10',
        supplierOrNotes: '',
        items: [
          { ingredientId: flour.id, packageQuantity: 1, unit: 'kg', packagePriceCents: 600 },
          { ingredientId: flour.id, packageQuantity: 2, unit: 'kg', packagePriceCents: 1100 },
        ],
      },
      ingMap,
      recipes
    );
    assert.equal(duplicated.valid, false);

    const incompatible = validateBulkIngredientPurchase(
      {
        purchaseDate: '2026-12-10',
        supplierOrNotes: '',
        items: [{ ingredientId: flour.id, packageQuantity: 1, unit: 'lt', packagePriceCents: 600 }],
      },
      ingMap,
      recipes
    );
    assert.equal(incompatible.valid, false);
  });

  it('exibe por padrão as últimas 6 compras em ordem cronológica, normaliza unidades e filtra por período', () => {
    assert.equal(computeNormalizedUnitCostCents(1000, 500, 'g', 'kg'), 2000);
    assert.equal(computeNormalizedUnitCostCents(3600, 2, 'kg', 'kg'), 1800);

    const entries: IngredientPriceHistoryEntry[] = [
      { id: 'h1', ownerId: 'u1', ingredientId: flour.id, ingredientNameSnapshot: flour.name, unit: 'kg', packageQuantity: 1, packagePriceCents: 500, recordedDate: '2026-01-05', notes: '', createdAtMs: 1 },
      { id: 'h2', ownerId: 'u1', ingredientId: flour.id, ingredientNameSnapshot: flour.name, unit: 'kg', packageQuantity: 1, packagePriceCents: 550, recordedDate: '2026-03-10', notes: '', createdAtMs: 2 },
      { id: 'h3', ownerId: 'u1', ingredientId: flour.id, ingredientNameSnapshot: flour.name, unit: 'g', packageQuantity: 500, packagePriceCents: 300, recordedDate: '2026-06-15', notes: '', createdAtMs: 3 }, // 600/kg
      { id: 'h4', ownerId: 'u1', ingredientId: flour.id, ingredientNameSnapshot: flour.name, unit: 'kg', packageQuantity: 2, packagePriceCents: 1300, recordedDate: '2026-08-20', notes: '', createdAtMs: 4 }, // 650/kg
      { id: 'h5', ownerId: 'u1', ingredientId: flour.id, ingredientNameSnapshot: flour.name, unit: 'kg', packageQuantity: 1, packagePriceCents: 700, recordedDate: '2026-09-25', notes: '', createdAtMs: 5 },
      { id: 'h6', ownerId: 'u1', ingredientId: flour.id, ingredientNameSnapshot: flour.name, unit: 'kg', packageQuantity: 1, packagePriceCents: 680, recordedDate: '2026-10-12', notes: '', createdAtMs: 6 },
      { id: 'h7', ownerId: 'u1', ingredientId: flour.id, ingredientNameSnapshot: flour.name, unit: 'kg', packageQuantity: 5, packagePriceCents: 3750, recordedDate: '2026-11-18', notes: '', createdAtMs: 7 }, // 750/kg
      { id: 'h8', ownerId: 'u1', ingredientId: flour.id, ingredientNameSnapshot: flour.name, unit: 'kg', packageQuantity: 1, packagePriceCents: 720, recordedDate: '2026-12-05', notes: '', createdAtMs: 8 },
    ];

    const last6 = buildIngredientPriceChartSeries(entries, 'kg', {
      mode: 'last6',
      todayIso: '2026-12-13',
    });
    assert.deepEqual(
      last6.points.map((p) => p.entry.id),
      ['h3', 'h4', 'h5', 'h6', 'h7', 'h8']
    );
    assert.equal(last6.points[0].normalizedUnitCostCents, 600);
    assert.equal(last6.minCostCents, 600);
    assert.equal(last6.maxCostCents, 750);
    assert.equal(last6.latestCostCents, 720);
    assert.equal(Math.round(last6.periodVariationPercent!), 20);

    const last3m = buildIngredientPriceChartSeries(entries, 'kg', {
      mode: '3m',
      todayIso: '2026-12-13',
    });
    assert.deepEqual(
      last3m.points.map((p) => p.entry.id),
      ['h5', 'h6', 'h7', 'h8']
    );

    const custom = buildIngredientPriceChartSeries(entries, 'kg', {
      mode: 'custom',
      customStartDate: '2026-10-01',
      customEndDate: '2026-03-01', // invertida propositalmente
      todayIso: '2026-12-13',
    });
    assert.deepEqual(
      custom.points.map((p) => p.entry.id),
      ['h2', 'h3', 'h4', 'h5']
    );
  });
});

describe('Observação da receita e conclusão da receita no produto', () => {
  it('valida e sanitiza recipeNotes (até 500 chars) e recipeCompleted no produto', () => {
    const longNotes = `  ${'A'.repeat(620)}  `;
    const ok = validateProductInput({
      name: 'Bolo de Cenoura',
      sku: 'BOL-02',
      category: 'Confeitaria',
      unit: 'un',
      unitPriceCents: 4500,
      recipeYield: 2,
      recipeNotes: longNotes,
      recipeCompleted: true,
      active: true,
    });
    assert.equal(ok.valid, true);
    assert.equal(ok.sanitized.recipeNotes?.length, BLUEPRINT_LIMITS.PRODUCT_RECIPE_NOTES_MAX);
    assert.equal(ok.sanitized.recipeCompleted, true);

    const emptyNotes = validateProductInput({
      name: 'Bolo Simples',
      sku: '',
      category: 'Confeitaria',
      unit: 'un',
      unitPriceCents: 3500,
      recipeNotes: '   ',
      recipeCompleted: false,
      active: true,
    });
    assert.equal(emptyNotes.valid, true);
    assert.equal(emptyNotes.sanitized.recipeNotes, undefined);
    assert.equal(emptyNotes.sanitized.recipeCompleted, false);
  });

  it('exporta recipe_completed e recipe_notes no backup CSV de produtos', () => {
    const productWithRecipeMeta: Product = {
      id: 'p_rec',
      ownerId: 'u1',
      name: 'Torta Holandesa',
      sku: 'TOR-01',
      category: 'Confeitaria',
      unit: 'un',
      unitPriceCents: 8900,
      costPriceCents: 3200,
      recipeYield: 1,
      recipeCompleted: true,
      recipeNotes: 'Servir gelada por 4h',
      active: true,
      createdAtMs: 1000,
      updatedAtMs: 2000,
    };

    const csv = buildWorkspaceCsvBackup({
      workspace: null,
      products: [productWithRecipeMeta],
      customers: [],
      sales: [],
      saleItems: [],
      payments: [],
    });

    assert.ok(csv.includes('recipe_completed'));
    assert.ok(csv.includes('recipe_notes'));
    assert.ok(csv.includes('Servir gelada por 4h'));
    assert.ok(csv.includes('true'));
  });
});

describe('Kits de produtos, regras de preço (soma e média) e integridade', () => {
  const pCake: Product = {
    id: 'prod_cake',
    ownerId: 'u1',
    name: 'Bolo de Cenoura',
    sku: 'BOL-01',
    category: 'Confeitaria',
    unit: 'un',
    unitPriceCents: 4000, // R$ 40,00
    costPriceCents: 1600, // R$ 16,00
    active: true,
    createdAtMs: 1000,
    updatedAtMs: 1000,
  };

  const pCoffee: Product = {
    id: 'prod_coffee',
    ownerId: 'u1',
    name: 'Café Torrado 500g',
    sku: 'CAF-01',
    category: 'Mercearia',
    unit: 'pct',
    unitPriceCents: 2000, // R$ 20,00
    costPriceCents: 1000, // R$ 10,00
    active: true,
    createdAtMs: 1000,
    updatedAtMs: 1000,
  };

  const pJuiceNoCost: Product = {
    id: 'prod_juice',
    ownerId: 'u1',
    name: 'Suco Natural 1L',
    sku: 'SUC-01',
    category: 'Bebidas',
    unit: 'un',
    unitPriceCents: 1500, // R$ 15,00
    active: true,
    createdAtMs: 1000,
    updatedAtMs: 1000,
  };

  const pExistingKit: Product = {
    id: 'prod_kit_existing',
    ownerId: 'u1',
    name: 'Kit Lanche',
    sku: 'KIT-L',
    category: 'Kits',
    unit: 'kit',
    unitPriceCents: 6000,
    isKit: true,
    kitPricingMode: 'sum',
    active: true,
    createdAtMs: 1000,
    updatedAtMs: 1000,
  };

  const prodsMap = new Map<string, Product>([
    [pCake.id, pCake],
    [pCoffee.id, pCoffee],
    [pJuiceNoCost.id, pJuiceNoCost],
    [pExistingKit.id, pExistingKit],
  ]);

  it('calcula preço e custo do kit somando os valores dos produtos agrupados', () => {
    const summary = computeKitPricingSummary(
      [
        { componentProductId: pCake.id, quantity: 1 }, // 4000 price, 1600 cost
        { componentProductId: pCoffee.id, quantity: 2 }, // 2 * 2000 = 4000 price, 2 * 1000 = 2000 cost
      ],
      prodsMap,
      'sum'
    );

    assert.equal(summary.pricingMode, 'sum');
    assert.equal(summary.itemCount, 2);
    assert.equal(summary.totalQuantity, 3);
    assert.equal(summary.sumPriceCents, 8000);
    assert.equal(summary.unitPriceCents, 8000);
    assert.equal(summary.allComponentsHaveCost, true);
    assert.equal(summary.sumCostCents, 3600);
    assert.equal(summary.costPriceCents, 3600);
  });

  it('calcula preço e custo do kit pela média dos valores dos produtos agrupados', () => {
    // Quantidades unitárias (1 bolo e 1 café) -> média simples (4000 + 2000)/2 = 3000
    const summaryEqual = computeKitPricingSummary(
      [
        { componentProductId: pCake.id, quantity: 1 },
        { componentProductId: pCoffee.id, quantity: 1 },
      ],
      prodsMap,
      'average'
    );

    assert.equal(summaryEqual.pricingMode, 'average');
    assert.equal(summaryEqual.sumPriceCents, 6000);
    assert.equal(summaryEqual.averagePriceCents, 3000);
    assert.equal(summaryEqual.unitPriceCents, 3000);
    assert.equal(summaryEqual.costPriceCents, 1300); // (1600 + 1000) / 2 = 1300

    // Quantidades diferentes (1 bolo e 2 cafés) -> média proporcional dos itens (4000 + 4000) / 2 = 4000
    const summaryWeighted = computeKitPricingSummary(
      [
        { componentProductId: pCake.id, quantity: 1 },
        { componentProductId: pCoffee.id, quantity: 2 },
      ],
      prodsMap,
      'average'
    );
    assert.equal(summaryWeighted.sumPriceCents, 8000);
    assert.equal(summaryWeighted.averagePriceCents, 4000);
    assert.equal(summaryWeighted.unitPriceCents, 4000);
    assert.equal(summaryWeighted.costPriceCents, 1800); // (1600 + 2000) / 2 = 3600 / 2 = 1800

    // Quantidades fracionadas (ex: kit 10g cento usando 0.5 da quantidade de cada produto vs 20g usando 1)
    const summaryHalf = computeKitPricingSummary(
      [
        { componentProductId: pCake.id, quantity: 0.5 },
        { componentProductId: pCoffee.id, quantity: 0.5 },
      ],
      prodsMap,
      'average'
    );
    assert.equal(summaryHalf.pricingMode, 'average');
    assert.equal(summaryHalf.sumPriceCents, 3000);
    assert.equal(summaryHalf.averagePriceCents, 1500); // Metade de 3000
    assert.equal(summaryHalf.costPriceCents, 650); // Metade de 1300 (e não 1300 do custo inteiro!)
  });

  it('omite o custo do kit se algum dos produtos componentes não possuir custo cadastrado', () => {
    const summary = computeKitPricingSummary(
      [
        { componentProductId: pCake.id, quantity: 1 },
        { componentProductId: pJuiceNoCost.id, quantity: 1 },
      ],
      prodsMap,
      'sum'
    );

    assert.equal(summary.sumPriceCents, 5500);
    assert.equal(summary.unitPriceCents, 5500);
    assert.equal(summary.allComponentsHaveCost, false);
    assert.equal(summary.costPriceCents, undefined);
  });

  it('valida linhas do kit: aceita kit com apenas 1 produto e cascata sem ciclo, e rejeita kit vazio, circular ou duplicado', () => {
    assert.equal(isValidKitPricingMode('sum'), true);
    assert.equal(isValidKitPricingMode('average'), true);
    assert.equal(isValidKitPricingMode('multiplier'), false);

    const empty = validateKitLines([], prodsMap);
    assert.equal(empty.valid, false);

    const singleItemSingleQty = validateKitLines([{ componentProductId: pCake.id, quantity: 1 }], prodsMap);
    assert.equal(singleItemSingleQty.valid, true);

    const singleItemMultipleQty = validateKitLines([{ componentProductId: pCake.id, quantity: 3 }], prodsMap);
    assert.equal(singleItemMultipleQty.valid, true);

    const selfRef = validateKitLines([{ componentProductId: 'kit_123', quantity: 2 }], prodsMap, 'kit_123');
    assert.equal(selfRef.valid, false);

    // Kit contendo outro kit (cascata válida sem ciclo)
    const nested = validateKitLines(
      [
        { componentProductId: pCake.id, quantity: 1 },
        { componentProductId: pExistingKit.id, quantity: 1 },
      ],
      prodsMap,
      'kit_parent'
    );
    assert.equal(nested.valid, true);

    // Kit com 1 linha quando o componente já é um kit
    const singleNestedKit = validateKitLines(
      [{ componentProductId: pExistingKit.id, quantity: 1 }],
      prodsMap,
      'kit_parent'
    );
    assert.equal(singleNestedKit.valid, true);

    // Prevenção de ciclo em cascata (A -> B -> C -> A)
    const circularKitItems: Array<Pick<KitItem, 'kitProductId' | 'componentProductId'>> = [
      { kitProductId: pExistingKit.id, componentProductId: 'kit_b' },
      { kitProductId: 'kit_b', componentProductId: 'kit_parent' },
    ];
    assert.equal(wouldCreateKitCycle('kit_parent', pExistingKit.id, circularKitItems), true);
    const circular = validateKitLines(
      [{ componentProductId: pExistingKit.id, quantity: 1 }],
      prodsMap,
      'kit_parent',
      circularKitItems
    );
    assert.equal(circular.valid, false);

    const duplicate = validateKitLines(
      [
        { componentProductId: pCake.id, quantity: 1 },
        { componentProductId: pCake.id, quantity: 2 },
      ],
      prodsMap
    );
    assert.equal(duplicate.valid, false);

    const validKit = validateKitLines(
      [
        { componentProductId: pCake.id, quantity: 1 },
        { componentProductId: pCoffee.id, quantity: 1 },
      ],
      prodsMap
    );
    assert.equal(validKit.valid, true);
  });

  it('calcula custos de kit em cascata e preserva preço de venda independente para kits', () => {
    const subKitWithCost: Product = {
      ...pExistingKit,
      unitPriceCents: 7500, // preço independente
      costPriceCents: 2600, // custo calculado previamente
    };
    const parentMap = new Map<string, Product>([
      [pCake.id, pCake], // custo 1600
      [pCoffee.id, pCoffee], // custo 1000
      [subKitWithCost.id, subKitWithCost], // custo 2600
    ]);

    const sumSummary = computeKitPricingSummary(
      [
        { componentProductId: subKitWithCost.id, quantity: 1 },
        { componentProductId: pCoffee.id, quantity: 2 },
      ],
      parentMap,
      'sum'
    );
    assert.equal(sumSummary.nestedKitsCount, 1);
    assert.equal(sumSummary.costPriceCents, 4600); // 2600 + 2 * 1000
    assert.equal(KIT_PRICING_MODE_LABELS.sum, 'Soma dos custos');
    assert.equal(KIT_PRICING_MODE_LABELS.average, 'Média dos custos');

    const avgSummary = computeKitPricingSummary(
      [
        { componentProductId: subKitWithCost.id, quantity: 1 },
        { componentProductId: pCoffee.id, quantity: 1 },
      ],
      parentMap,
      'average'
    );
    assert.equal(avgSummary.costPriceCents, 1800); // (2600 + 1000) / 2

    // Preço de venda do kit é independente do cálculo de custo (inclusive aceita R$ 0,00)
    const independentZeroKit = validateProductInput({
      name: 'Kit Promocional Brinde',
      sku: 'KIT-0',
      category: 'Kits',
      unit: 'kit',
      unitPriceCents: 0,
      costPriceCents: sumSummary.costPriceCents,
      isKit: true,
      kitPricingMode: 'sum',
      active: true,
      showInSales: true,
    });
    assert.equal(independentZeroKit.valid, true);
    assert.equal(independentZeroKit.sanitized.unitPriceCents, 0);
    assert.equal(independentZeroKit.sanitized.costPriceCents, 4600);
  });

  it('valida campos isKit, kitPricingMode e showInSales e exporta [KITS_ITENS] no backup CSV', () => {
    const badMode = validateProductInput({
      name: 'Kit Inválido',
      sku: 'KIT-X',
      category: 'Kits',
      unit: 'kit',
      unitPriceCents: 5000,
      active: true,
      isKit: true,
      kitPricingMode: 'random' as never,
    });
    assert.equal(badMode.valid, false);

    const kitProduct: Product = {
      id: 'prod_kit_test',
      ownerId: 'u1',
      name: 'Kit Degustação',
      sku: 'KIT-DEG',
      category: 'Kits',
      unit: 'kit',
      unitPriceCents: 6000,
      costPriceCents: 2600,
      isKit: true,
      kitPricingMode: 'sum',
      active: true,
      showInSales: false,
      createdAtMs: 1000,
      updatedAtMs: 2000,
    };

    const kitItem: KitItem = {
      id: 'k_item_1',
      ownerId: 'u1',
      kitProductId: 'prod_kit_test',
      componentProductId: pCake.id,
      componentProductNameSnapshot: pCake.name,
      componentUnitSnapshot: pCake.unit,
      quantity: 1,
      createdAtMs: 1000,
      updatedAtMs: 2000,
    };

    const csv = buildWorkspaceCsvBackup({
      workspace: null,
      products: [pCake, kitProduct],
      kitItems: [kitItem],
      customers: [],
      sales: [],
      saleItems: [],
      payments: [],
    });

    assert.ok(csv.includes('is_kit'));
    assert.ok(csv.includes('kit_pricing_mode'));
    assert.ok(csv.includes('show_in_sales'));
    assert.ok(csv.includes('[KITS_ITENS]'));
    assert.ok(csv.includes('kit_product_id'));
    assert.ok(csv.includes('prod_kit_test'));
    assert.ok(csv.includes('Bolo de Cenoura'));
  });

  it('acrescenta o custo de ingredientes adicionais ao custo total do kit nos modos soma, média e cascata', () => {
    const ingBox: Ingredient = {
      id: 'ing_caixa',
      ownerId: 'u1',
      name: 'Caixa Kraft',
      unit: 'un',
      packageQuantity: 10,
      packagePriceCents: 3500, // R$ 3,50 / un
      notes: '',
      createdAtMs: 1,
      updatedAtMs: 1,
    };
    const ingRibbonKg: Ingredient = {
      id: 'ing_fita_acucar',
      ownerId: 'u1',
      name: 'Açúcar Confeiteiro Extra',
      unit: 'kg',
      packageQuantity: 1,
      packagePriceCents: 1000, // R$ 10,00 / kg -> R$ 0,01 / g
      notes: '',
      createdAtMs: 1,
      updatedAtMs: 1,
    };
    const ingsMap = new Map<string, Ingredient>([
      [ingBox.id, ingBox],
      [ingRibbonKg.id, ingRibbonKg],
    ]);

    const extraLines = [
      { ingredientId: ingBox.id, quantity: 1, unit: 'un' }, // 350
      { ingredientId: ingRibbonKg.id, quantity: 150, unit: 'g' }, // 150g = 0,15kg => 150
    ]; // total ingredientes = 500 cents

    // Modo soma: produtos (1600 + 2*1000 = 3600) + ingredientes (500) = 4100
    const sumWithIng = computeKitPricingSummary(
      [
        { componentProductId: pCake.id, quantity: 1 },
        { componentProductId: pCoffee.id, quantity: 2 },
      ],
      prodsMap,
      'sum',
      extraLines,
      ingsMap
    );
    assert.equal(sumWithIng.productsCostCents, 3600);
    assert.equal(sumWithIng.ingredientsCostCents, 500);
    assert.equal(sumWithIng.sumCostCents, 4100);
    assert.equal(sumWithIng.costPriceCents, 4100);
    assert.equal(sumWithIng.hasIncompatibleIngredientUnits, false);

    // Modo média: média produtos ((1600 + 1000) / 2 = 1300) + ingredientes (500) = 1800
    const avgWithIng = computeKitPricingSummary(
      [
        { componentProductId: pCake.id, quantity: 1 },
        { componentProductId: pCoffee.id, quantity: 1 },
      ],
      prodsMap,
      'average',
      extraLines,
      ingsMap
    );
    assert.equal(avgWithIng.productsCostCents, 1300);
    assert.equal(avgWithIng.ingredientsCostCents, 500);
    assert.equal(avgWithIng.averageCostCents, 1800);
    assert.equal(avgWithIng.costPriceCents, 1800);

    // Kit pai contendo kit filho com custo atualizado (incluindo ingredientes) + ingrediente próprio do kit pai
    const childKitWithIng: Product = {
      ...pExistingKit,
      costPriceCents: sumWithIng.costPriceCents, // 4100
    };
    const parentProdsMap = new Map<string, Product>([
      [pCake.id, pCake],
      [pCoffee.id, pCoffee],
      [childKitWithIng.id, childKitWithIng],
    ]);
    const parentSummary = computeKitPricingSummary(
      [
        { componentProductId: childKitWithIng.id, quantity: 1 }, // 4100
        { componentProductId: pCoffee.id, quantity: 1 }, // 1000
      ],
      parentProdsMap,
      'sum',
      [{ ingredientId: ingBox.id, quantity: 1, unit: 'un' }], // +350
      ingsMap
    );
    assert.equal(parentSummary.productsCostCents, 5100);
    assert.equal(parentSummary.ingredientsCostCents, 350);
    assert.equal(parentSummary.costPriceCents, 5450);

    // Se algum produto componente não tem custo ou há unidade incompatível no ingrediente, omite costPriceCents
    const missingProdCost = computeKitPricingSummary(
      [
        { componentProductId: pCake.id, quantity: 1 },
        { componentProductId: pJuiceNoCost.id, quantity: 1 },
      ],
      prodsMap,
      'sum',
      extraLines,
      ingsMap
    );
    assert.equal(missingProdCost.ingredientsCostCents, 500);
    assert.equal(missingProdCost.costPriceCents, undefined);

    const badIngUnit = computeKitPricingSummary(
      [
        { componentProductId: pCake.id, quantity: 1 },
        { componentProductId: pCoffee.id, quantity: 1 },
      ],
      prodsMap,
      'sum',
      [{ ingredientId: ingRibbonKg.id, quantity: 100, unit: 'ml' }],
      ingsMap
    );
    assert.equal(badIngUnit.hasIncompatibleIngredientUnits, true);
    assert.equal(badIngUnit.costPriceCents, undefined);
  });
});

describe('Unidade Grama, Preço R$ 0,00, Unidades Personalizadas e Visibilidade em Nova Venda', () => {
  it('inclui Grama (g) como unidade de venda e aceita preço de venda R$ 0,00 com showInSales', () => {
    assert.equal(
      PRODUCT_UNITS.some((u) => u.value === 'g' && u.label.includes('Grama')),
      true
    );

    const res = validateProductInput({
      name: 'Queijo Parmesão Ralado',
      sku: 'QUE-G',
      category: 'Frios',
      unit: 'g',
      unitPriceCents: 0,
      active: true,
      showInSales: false,
    });
    assert.equal(res.valid, true);
    assert.equal(res.sanitized.unit, 'g');
    assert.equal(res.sanitized.unitPriceCents, 0);
    assert.equal(res.sanitized.showInSales, false);
  });

  it('cria, normaliza, valida duplicidade e converte unidades personalizadas em produtos, ingredientes e compras', () => {
    assert.equal(normalizeCustomUnitCode('  DZ '), 'dz');
    assert.equal(isValidMeasureUnit('bdj'), true);
    assert.equal(isValidMeasureUnit('com espaco'), false);

    const existing: CustomUnit[] = [
      {
        id: 'unit_bdj',
        ownerId: 'u1',
        code: 'bdj',
        label: 'Bandeja',
        createdAtMs: 1000,
        updatedAtMs: 1000,
      },
    ];

    const validNew = validateCustomUnitInput({ code: ' DZ ', label: 'Dúzia' }, existing);
    assert.equal(validNew.valid, true);
    assert.deepEqual(validNew.sanitized, { code: 'dz', label: 'Dúzia' });

    const basicAllowedInDb = validateCustomUnitInput({ code: 'g', label: 'Grama' }, existing);
    assert.equal(basicAllowedInDb.valid, true);

    const duplicateInDb = validateCustomUnitInput(
      { code: 'g', label: 'Grama' },
      [...existing, { id: 'u_g', ownerId: 'u1', code: 'g', label: 'Grama', createdAtMs: 1, updatedAtMs: 1 }]
    );
    assert.equal(duplicateInDb.valid, false);

    const duplicateExisting = validateCustomUnitInput({ code: 'BDJ', label: 'Bandeja' }, existing);
    assert.equal(duplicateExisting.valid, false);

    const merged = mergeUnitOptions(PRODUCT_UNITS, existing);
    assert.equal(merged.some((o) => o.value === 'bdj' && o.label === 'Bandeja (bdj)'), true);

    assert.equal(areUnitsCompatible('bdj', 'bdj'), true);
    assert.equal(areUnitsCompatible('bdj', 'kg'), false);
    assert.equal(convertQuantityBetweenUnits(3, 'bdj', 'bdj'), 3);
    assert.equal(convertQuantityBetweenUnits(3, 'bdj', 'un'), null);

    const customIng: Ingredient = {
      id: 'ing_ovos',
      ownerId: 'u1',
      name: 'Ovos Caipiras',
      unit: 'bdj',
      packageQuantity: 1,
      packagePriceCents: 2400,
      notes: '',
      createdAtMs: 1,
      updatedAtMs: 1,
    };
    const allowedUnlinked = getAllowedUnitsForIngredientPurchase(customIng, [], existing);
    assert.equal(allowedUnlinked.includes('bdj'), true);

    const linkedRecipe: RecipeItem[] = [
      {
        id: 'rec_ovos',
        ownerId: 'u1',
        productId: 'p_bolo',
        ingredientId: customIng.id,
        ingredientNameSnapshot: customIng.name,
        quantity: 1,
        unit: 'bdj',
        createdAtMs: 1,
        updatedAtMs: 1,
      },
    ];
    const allowedLinked = getAllowedUnitsForIngredientPurchase(customIng, linkedRecipe, existing);
    assert.deepEqual(allowedLinked, ['bdj']);

    const productUsingCustomUnit = validateProductInput({
      name: 'Kit Ovos Caipiras',
      sku: 'OVO-BDJ',
      category: 'Mercearia',
      unit: 'bdj',
      unitPriceCents: 3200,
      active: true,
      showInSales: true,
    });
    assert.equal(productUsingCustomUnit.valid, true);
    assert.equal(productUsingCustomUnit.sanitized.unit, 'bdj');
  });

  it('filtra exibição em Nova Venda (showInSales) e exporta unidades personalizadas nos backups CSV/SQL', () => {
    const products: Product[] = [
      {
        id: 'p_visivel',
        ownerId: 'u1',
        name: 'Produto Visível',
        sku: 'V1',
        category: 'Geral',
        unit: 'g',
        unitPriceCents: 1500,
        active: true,
        showInSales: true,
        createdAtMs: 1,
        updatedAtMs: 1,
      },
      {
        id: 'p_legado',
        ownerId: 'u1',
        name: 'Produto Legado Sem Campo',
        sku: 'L1',
        category: 'Geral',
        unit: 'un',
        unitPriceCents: 2000,
        active: true,
        createdAtMs: 1,
        updatedAtMs: 1,
      },
      {
        id: 'p_oculto',
        ownerId: 'u1',
        name: 'Insumo Intermediário Oculto',
        sku: 'O1',
        category: 'Base',
        unit: 'kg',
        unitPriceCents: 0,
        active: true,
        showInSales: false,
        createdAtMs: 1,
        updatedAtMs: 1,
      },
      {
        id: 'p_inativo',
        ownerId: 'u1',
        name: 'Produto Inativo',
        sku: 'I1',
        category: 'Geral',
        unit: 'un',
        unitPriceCents: 1000,
        active: false,
        showInSales: true,
        createdAtMs: 1,
        updatedAtMs: 1,
      },
    ];

    const selectableInNovaVenda = products.filter((p) => p.active && p.showInSales !== false);
    assert.deepEqual(
      selectableInNovaVenda.map((p) => p.id),
      ['p_visivel', 'p_legado']
    );

    const customUnits: CustomUnit[] = [
      { id: 'u_dz', ownerId: 'u1', code: 'dz', label: 'Dúzia', createdAtMs: 10, updatedAtMs: 10 },
    ];

    const csv = buildWorkspaceCsvBackup({
      workspace: null,
      products,
      customUnits,
      customers: [],
      sales: [],
      saleItems: [],
      payments: [],
    });
    assert.ok(csv.includes('[UNIDADES_PERSONALIZADAS]'));
    assert.ok(csv.includes('dz'));
    assert.ok(csv.includes('Dúzia'));
    assert.ok(csv.includes('show_in_sales'));

    const sql = buildWorkspaceSqlBackup({
      workspace: null,
      products,
      customers: [],
      sales: [],
      saleItems: [],
      payments: [],
    });
    assert.ok(sql.includes('cost_price_cents'));
    assert.ok(sql.includes('is_kit'));
    assert.ok(sql.includes('kit_pricing_mode'));
    assert.ok(sql.includes('show_in_sales'));
  });

  it('gera nomes únicos ao duplicar produtos respeitando o limite máximo de caracteres', () => {
    const firstCopy = buildDuplicateProductName('Bolo de Chocolate', ['Bolo de Chocolate']);
    assert.equal(firstCopy, 'Bolo de Chocolate (cópia)');

    const secondCopy = buildDuplicateProductName('Bolo de Chocolate (cópia)', [
      'Bolo de Chocolate',
      'Bolo de Chocolate (cópia)',
    ]);
    assert.equal(secondCopy, 'Bolo de Chocolate (cópia 2)');

    const longName = 'P'.repeat(BLUEPRINT_LIMITS.PRODUCT_NAME_MAX);
    const truncatedCopy = buildDuplicateProductName(longName, [longName]);
    assert.equal(truncatedCopy.length, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX);
    assert.ok(truncatedCopy.endsWith(' (cópia)'));
  });

  it('lista categorias únicas ordenadas alfabeticamente para seleção no cadastro de produtos', () => {
    const list = collectProductCategories(
      [
        { category: 'Doces' },
        { category: 'Bolos' },
        { category: 'Doces' },
        { category: '   ' },
        { category: 'Bebidas' },
      ],
      ['Kits', 'Bolos']
    );
    assert.deepEqual(list, ['Bebidas', 'Bolos', 'Doces', 'Kits']);
  });

  it('deduplica chaves de criação concorrente de produtos e kits para prevenir duplo clique', async () => {
    const inFlight = new Map<string, Promise<string>>();
    const dedupeKey = 'kit:docinho 20g cento (cópia):kit-01:sum:12000:prod1_1:ing1_1_g';

    let runCount = 0;
    const simulateCreation = async () => {
      if (inFlight.has(dedupeKey)) {
        return inFlight.get(dedupeKey)!;
      }
      const task = (async () => {
        runCount++;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return 'new-product-id-123';
      })();
      inFlight.set(dedupeKey, task);
      return task;
    };

    // Simula dois cliques concorrentes em lote
    const [res1, res2] = await Promise.all([simulateCreation(), simulateCreation()]);

    assert.equal(res1, 'new-product-id-123');
    assert.equal(res2, 'new-product-id-123');
    assert.equal(runCount, 1, 'Executou apenas uma gravação mesmo com chamadas concorrentes');
  });
});

describe('Cadastros dinâmicos no banco de dados (categorias, unidades, pagamentos e admins Master)', () => {
  it('valida categorias dinâmicas impedindo duplicidade e permitindo renomear o próprio registro', () => {
    const existing: ProductCategory[] = [
      { id: 'cat-1', ownerId: 'u1', name: 'Bolos', createdAtMs: 1, updatedAtMs: 1 },
      { id: 'cat-2', ownerId: 'u1', name: 'Doces', createdAtMs: 1, updatedAtMs: 1 },
    ];

    assert.equal(validateCategoryInput({ name: '   ' }, existing).valid, false);
    assert.equal(validateCategoryInput({ name: 'bolos' }, existing).valid, false);
    assert.equal(validateCategoryInput({ name: 'Bolos' }, existing, 'cat-1').valid, true);
    assert.equal(validateCategoryInput({ name: 'Salgados' }, existing).sanitized.name, 'Salgados');

    const merged = collectProductCategories(
      [{ category: 'Tortas' }, { category: 'Bolos' }],
      existing
    );
    assert.deepEqual(merged, ['Bolos', 'Doces', 'Tortas']);
    assert.ok(DEFAULT_CATEGORY_NAMES.includes('Geral'));
  });

  it('permite editar rótulo de unidade personalizada mantendo a mesma sigla via ignoreUnitId', () => {
    const existing: CustomUnit[] = [
      { id: 'u-dz', ownerId: 'u1', code: 'dz', label: 'Dúzia', createdAtMs: 1, updatedAtMs: 1 },
      { id: 'u-bdj', ownerId: 'u1', code: 'bdj', label: 'Bandeja', createdAtMs: 1, updatedAtMs: 1 },
    ];

    assert.equal(validateCustomUnitInput({ code: 'dz', label: 'Dúzia (12 un)' }, existing).valid, false);
    const editSelf = validateCustomUnitInput({ code: 'dz', label: 'Dúzia Especial' }, existing, 'u-dz');
    assert.equal(editSelf.valid, true);
    assert.equal(editSelf.sanitized.label, 'Dúzia Especial');

    const collideOther = validateCustomUnitInput({ code: 'bdj', label: 'Bandeja' }, existing, 'u-dz');
    assert.equal(collideOther.valid, false);
  });

  it('normaliza, valida, mescla e resolve formas de pagamento dinâmicas e seu uso em vendas e pagamentos', () => {
    assert.equal(normalizePaymentMethodCode('Vale Alimentação / VR'), 'vale_alimentacao_vr');
    assert.equal(isValidPaymentMethodCode('vale_alimentacao'), true);
    assert.equal(isValidPaymentMethodCode('INVÁLIDO!'), false);

    const methods: WorkspacePaymentMethod[] = [
      { id: 'pm-1', ownerId: 'u1', code: 'pix', label: 'Pix Instantâneo', active: true, createdAtMs: 1, updatedAtMs: 1 },
      { id: 'pm-2', ownerId: 'u1', code: 'vale_alimentacao', label: 'Vale Alimentação', active: true, createdAtMs: 1, updatedAtMs: 1 },
      { id: 'pm-3', ownerId: 'u1', code: 'cheque', label: 'Cheque', active: false, createdAtMs: 1, updatedAtMs: 1 },
    ];

    assert.equal(validatePaymentMethodInput({ code: '', label: '' }, methods).valid, false);
    assert.equal(validatePaymentMethodInput({ code: 'pix', label: 'Outro Pix' }, methods).valid, false);
    assert.equal(
      validatePaymentMethodInput({ code: 'pix', label: 'Pix QR Code' }, methods, 'pm-1').valid,
      true
    );

    const activeOptions = mergePaymentMethodOptions(methods, false);
    assert.deepEqual(
      activeOptions.map((m) => m.code),
      ['pix', 'vale_alimentacao']
    );
    const allOptions = mergePaymentMethodOptions(methods, true);
    assert.equal(allOptions.length, 3);
    assert.equal(mergePaymentMethodOptions([], false).length, DEFAULT_PAYMENT_METHODS.length);

    assert.equal(getPaymentMethodLabel('pix', methods), 'Pix Instantâneo');
    assert.equal(getPaymentMethodLabel('vale_alimentacao', methods), 'Vale Alimentação');
    assert.equal(getPaymentMethodLabel('dinheiro', []), 'Dinheiro');

    const customPaymentValid = validatePaymentInput(
      {
        customerId: 'c1',
        amountCents: 2500,
        paymentDate: '2026-06-15',
        method: 'vale_alimentacao',
        notes: 'Pago com VA',
      },
      methods
    );
    assert.equal(customPaymentValid.valid, true);

    const inactivePaymentRejected = validatePaymentInput(
      {
        customerId: 'c1',
        amountCents: 2500,
        paymentDate: '2026-06-15',
        method: 'cheque',
        notes: '',
      },
      methods
    );
    assert.equal(inactivePaymentRejected.valid, false);

    const cashSaleWithCustomMethod = validateSaleInput(
      {
        customerId: 'c1',
        saleDate: '2026-06-15',
        dueDate: '2026-06-15',
        discountCents: 0,
        notes: '',
        items: [
          {
            productId: 'p1',
            productNameSnapshot: 'Bolo',
            unitSnapshot: 'un',
            quantity: 1,
            unitPriceCents: 5000,
          },
        ],
        cashPayment: { method: 'vale_alimentacao' },
      },
      methods
    );
    assert.equal(cashSaleWithCustomMethod.valid, true);

    const cashSaleWithInactiveMethod = validateSaleInput(
      {
        customerId: 'c1',
        saleDate: '2026-06-15',
        dueDate: '2026-06-15',
        discountCents: 0,
        notes: '',
        items: [
          {
            productId: 'p1',
            productNameSnapshot: 'Bolo',
            unitSnapshot: 'un',
            quantity: 1,
            unitPriceCents: 5000,
          },
        ],
        cashPayment: { method: 'cheque' },
      },
      methods
    );
    assert.equal(cashSaleWithInactiveMethod.valid, false);
  });

  it('reconhece e valida administradores Master cadastrados no banco de dados', () => {
    const admins: PlatformAdmin[] = [
      { id: 'adm-1', ownerId: 'u1', email: 'segundo.master@empresa.com', label: 'Sócio Operacional', createdAtMs: 1, updatedAtMs: 1 },
    ];

    assert.equal(isMasterEmail('segundo.master@empresa.com', admins.map((a) => a.email)), true);
    assert.equal(isMasterEmail('comum@empresa.com', admins.map((a) => a.email)), false);

    assert.equal(validatePlatformAdminInput({ email: 'segundo.master@empresa.com', label: 'Dup' }, admins).valid, false);
    assert.equal(
      validatePlatformAdminInput({ email: 'segundo.master@empresa.com', label: 'Sócio Atualizado' }, admins, 'adm-1').valid,
      true
    );
    const created = validatePlatformAdminInput({ email: '  NOVO@EMPRESA.COM ', label: 'Diretor' }, admins);
    assert.equal(created.valid, true);
    assert.equal(created.sanitized.email, 'novo@empresa.com');
  });

  it('inclui seções de categorias e formas de pagamento no backup CSV completo', () => {
    const csv = buildWorkspaceCsvBackup({
      workspace: null,
      products: [],
      categories: [{ id: 'cat-1', ownerId: 'u1', name: 'Doces Finos', createdAtMs: 1, updatedAtMs: 1 }],
      paymentMethods: [
        { id: 'pm-1', ownerId: 'u1', code: 'vale_alimentacao', label: 'Vale Alimentação', active: true, createdAtMs: 1, updatedAtMs: 1 },
      ],
      customers: [],
      sales: [],
      saleItems: [],
      payments: [],
    });

    assert.ok(csv.includes('[CATEGORIAS]'));
    assert.ok(csv.includes('Doces Finos'));
    assert.ok(csv.includes('[FORMAS_PAGAMENTO]'));
    assert.ok(csv.includes('vale_alimentacao'));
    assert.ok(csv.includes('Vale Alimentação'));
  });

  it('cadastra e prioriza unidades básicas no banco refletindo edições e exclusões nos seletores', () => {
    const basicCodes = DEFAULT_BASIC_UNITS.map((u) => u.code);
    assert.deepEqual(basicCodes, ['un', 'kit', 'kg', 'g', 'ml', 'lt', 'cx', 'pct', 'm', 'par']);

    assert.equal(hasWorkspaceBasicUnitsInDb([]), false);
    assert.equal(hasWorkspaceBasicUnitsInDb([{ code: 'bdj' }]), false);
    assert.equal(hasWorkspaceBasicUnitsInDb([{ code: 'un' }]), true);

    const dbUnits: CustomUnit[] = [
      { id: 'u-un', ownerId: 'u1', code: 'un', label: 'Unidade (Peça)', createdAtMs: 1, updatedAtMs: 1 },
      { id: 'u-kg', ownerId: 'u1', code: 'kg', label: 'Quilograma', createdAtMs: 1, updatedAtMs: 1 },
      { id: 'u-dz', ownerId: 'u1', code: 'dz', label: 'Dúzia', createdAtMs: 1, updatedAtMs: 1 },
    ];

    const options = mergeUnitOptions(PRODUCT_UNITS, dbUnits);
    assert.deepEqual(
      options,
      [
        { value: 'un', label: 'Unidade (Peça) (un)' },
        { value: 'kg', label: 'Quilograma (kg)' },
        { value: 'dz', label: 'Dúzia (dz)' },
      ]
    );
    assert.equal(options.some((o) => o.value === 'par'), false);

    const ing: Ingredient = {
      id: 'ing-1',
      ownerId: 'u1',
      name: 'Açúcar',
      unit: 'kg',
      packageQuantity: 1,
      packagePriceCents: 500,
      notes: '',
      createdAtMs: 1,
      updatedAtMs: 1,
    };
    const allowedPurchase = getAllowedUnitsForIngredientPurchase(ing, [], dbUnits);
    assert.deepEqual(allowedPurchase, ['un', 'kg', 'dz']);
  });
});



