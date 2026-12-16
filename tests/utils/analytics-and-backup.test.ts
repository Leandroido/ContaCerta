import { describe, expect, it } from 'vitest';
import {
  buildIngredientPriceChartSeries,
  computeNormalizedUnitCostCents,
  getAllowedUnitsForIngredientPurchase,
  validateBulkIngredientPurchase,
} from '@/src/utils/ingredientAnalytics';
import {
  buildItemQuantitySeries,
  buildItemRevenueSeries,
  buildMonthlySalesByCustomerSeries,
  buildMonthlySalesSeries,
  getPeriodRangeForPreset,
  summarizePeriodProfit,
  summarizeSalesTotals,
  summarizeSoldItemsTotals,
} from '@/src/utils/salesAnalytics';
import { buildWorkspaceCsvBackup, buildWorkspaceSlug, buildWorkspaceSqlBackup } from '@/src/utils/databaseBackup';
import { parseWorkspaceCsvBackup } from '@/src/utils/databaseRestore';
import { mergeCollectionPage, pruneCollectionItems, upsertCollectionItems } from '@/src/utils/collectionSync';
import { canReloadWindowFromServiceWorker, shouldUpdateWindowForBuild } from '@/src/utils/buildUpdatePolicy';
import { extractWorkspaceIdFromPath, formatErrorLogReport, mergeErrorLogs } from '@/src/utils/errorReport';
import { recordErrorLog } from '@/src/services/errorLogService';
import { buildInviteEmailDraft, buildRawGmailMimeMessage } from '@/src/utils/inviteEmail';
import { isValidLogoDataUrl } from '@/src/utils/logoValidation';
import { formatPhoneForWhatsApp } from '@/src/utils/whatsapp';
import type {
  AppErrorLogEntry,
  Customer,
  CustomUnit,
  Ingredient,
  IngredientPriceHistoryEntry,
  KitItem,
  Payment,
  Product,
  ProductCategory,
  RecipeItem,
  Sale,
  SaleItem,
  Workspace,
  WorkspacePaymentMethod,
} from '@/src/types/ledger';

describe('Análise de vendas, faturamento por item e lucro no período', () => {
  const prods: Product[] = [
    {
      id: 'p_cake',
      ownerId: 'u1',
      name: 'Bolo Caseiro',
      sku: 'BOL-1',
      category: 'Confeitaria',
      unit: 'un',
      unitPriceCents: 3000,
      costPriceCents: 1500,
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
      customerNameSnapshot: 'Mariana Souza',
      saleDate: '2026-04-05',
      dueDate: '2026-05-05',
      discountCents: 500,
      totalCents: 5500,
      costTotalCents: 2000,
      itemCount: 1,
      status: 'open',
      notes: '',
      createdAtMs: 1000,
      updatedAtMs: 1000,
    },
    {
      id: 's2',
      ownerId: 'u1',
      customerId: 'c2',
      customerNameSnapshot: 'Carlos Mendes',
      saleDate: '2026-05-10',
      dueDate: '2026-06-10',
      totalCents: 26000,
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
      unitCostCents: 1000,
      costSubtotalCents: 2000,
      saleDate: '2026-04-05',
      dueDate: '2026-05-05',
      createdAtMs: 1000,
    },
    {
      id: 'si2',
      ownerId: 'u1',
      saleId: 's2',
      customerId: 'c2',
      productId: 'p_legacy',
      productNameSnapshot: 'Cesta Premium',
      unitSnapshot: 'cx',
      quantity: 1,
      unitPriceCents: 26000,
      subtotalCents: 26000,
      saleDate: '2026-05-10',
      dueDate: '2026-06-10',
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
      quantity: 50,
      unitPriceCents: 1980,
      subtotalCents: 99000,
      unitCostCents: 1000,
      costSubtotalCents: 50000,
      saleDate: '2026-05-11',
      dueDate: '2026-06-11',
      createdAtMs: 3000,
    },
  ];

  it('calcula intervalos de datas e séries mensais / total em R$ por item vendido', () => {
    expect(getPeriodRangeForPreset('12m', '2026-05-20')).toEqual({
      startDate: '2025-06-01',
      endDate: '2026-05-31',
    });
    expect(getPeriodRangeForPreset('current_month', '2026-05-20')).toEqual({
      startDate: '2026-05-01',
      endDate: '2026-05-31',
    });

    const monthly = buildMonthlySalesSeries(sales, '2026-04-01', '2026-05-31');
    expect(monthly.map((m) => m.totalCents)).toEqual([5500, 26000]);

    const byRevenue = buildItemRevenueSeries(items, sales, '2026-04-01', '2026-05-31');
    expect(byRevenue.map((i) => ({ name: i.name, totalCents: i.totalCents }))).toEqual([
      { name: 'Cesta Premium', totalCents: 26000 },
      { name: 'Bolo Caseiro', totalCents: 6000 },
    ]);

    const byQuantity = buildItemQuantitySeries(items, sales, '2026-04-01', '2026-05-31');
    expect(byQuantity[0].name).toBe('Bolo Caseiro');
    expect(byQuantity[0].totalQuantity).toBe(2);

    const byCustomer = buildMonthlySalesByCustomerSeries(sales, '2026-04-01', '2026-05-31');
    expect(byCustomer.grandTotalCents).toBe(31500);

    expect(summarizeSalesTotals(sales)).toEqual({
      activeCount: 2,
      cancelledCount: 1,
      totalCents: 31500,
    });
    expect(summarizeSoldItemsTotals(items.slice(0, 2)).totalCents).toBe(32000);
  });

  it('preserva custo histórico congelado na venda ao resumir lucro do período', () => {
    const profit = summarizePeriodProfit(sales, items, prods, '2026-04-01', '2026-05-31', 'all');
    expect(profit.revenueCents).toBe(31500);
    expect(profit.costCents).toBe(2000);
    expect(profit.profitCents).toBe(29500);
    expect(profit.uncostedItemsCount).toBe(1);
    expect(profit.estimatedItemsCount).toBe(0);
  });
});

describe('Backup CSV/SQL, restauração (round-trip) e histórico de compras de ingredientes', () => {
  it('exporta e reimporta backup CSV completo preservando conversões, receitas, kits e proteção contra fórmulas', () => {
    const workspace: Workspace = {
      id: 'ws_1',
      ownerId: 'u1',
      name: "Mercearia São João's",
      pixKey: '11999998888',
      createdAtMs: 1000,
      updatedAtMs: 2000,
    };
    const categories: ProductCategory[] = [
      { id: 'cat_1', ownerId: 'u1', name: 'Doces Finos', createdAtMs: 1, updatedAtMs: 1 },
    ];
    const customUnits: CustomUnit[] = [
      {
        id: 'unit_cx',
        ownerId: 'u1',
        code: 'cx',
        label: 'Caixa',
        conversionQuantity: 12,
        conversionBaseUnit: 'un',
        createdAtMs: 10,
        updatedAtMs: 10,
      },
    ];
    const paymentMethods: WorkspacePaymentMethod[] = [
      {
        id: 'pm_1',
        ownerId: 'u1',
        code: 'vale_alimentacao',
        label: 'Vale Alimentação',
        active: true,
        createdAtMs: 1,
        updatedAtMs: 1,
      },
    ];
    const products: Product[] = [
      {
        id: 'p1',
        ownerId: 'u1',
        name: '=Café Premium',
        sku: 'CAF-01',
        category: 'Mercearia',
        unit: 'pct',
        unitPriceCents: 2500,
        costPriceCents: 1200,
        recipeYield: 2,
        recipeCompleted: true,
        recipeNotes: 'Moer na hora',
        active: true,
        showInSales: true,
        createdAtMs: 1000,
        updatedAtMs: 1000,
      },
    ];
    const ingredients: Ingredient[] = [
      {
        id: 'ing_1',
        ownerId: 'u1',
        name: 'Grão Arábica',
        unit: 'kg',
        packageQuantity: 1,
        packagePriceCents: 4000,
        notes: '',
        createdAtMs: 1,
        updatedAtMs: 1,
      },
    ];
    const recipeItems: RecipeItem[] = [
      {
        id: 'rec_1',
        ownerId: 'u1',
        productId: 'p1',
        ingredientId: 'ing_1',
        ingredientNameSnapshot: 'Grão Arábica',
        quantity: 500,
        unit: 'g',
        createdAtMs: 1,
        updatedAtMs: 1,
      },
    ];
    const kitItems: KitItem[] = [
      {
        id: 'kit_1',
        ownerId: 'u1',
        kitProductId: 'p_kit',
        componentProductId: 'p1',
        componentProductNameSnapshot: '=Café Premium',
        componentUnitSnapshot: 'pct',
        quantity: 2,
        createdAtMs: 1,
        updatedAtMs: 1,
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
        notes: 'Observação simples',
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

    const csv = buildWorkspaceCsvBackup({
      workspace,
      categories,
      customUnits,
      paymentMethods,
      products,
      ingredients,
      recipeItems,
      kitItems,
      customers,
      sales,
      saleItems,
      payments,
    });

    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('"\'=Café Premium"');
    expect(buildWorkspaceSlug("Mercearia São João's")).toBe('mercearia-sao-joao-s');

    const parsed = parseWorkspaceCsvBackup(csv);
    expect(parsed.warnings).toHaveLength(0);
    expect(parsed.categories).toHaveLength(1);
    expect(parsed.customUnits[0].conversionQuantity).toBe(12);
    expect(parsed.customUnits[0].conversionBaseUnit).toBe('un');
    expect(parsed.paymentMethods[0].code).toBe('vale_alimentacao');
    expect(parsed.products[0].name).toBe('=Café Premium');
    expect(parsed.products[0].recipeCompleted).toBe(true);
    expect(parsed.ingredients).toHaveLength(1);
    expect(parsed.recipeItems).toHaveLength(1);
    expect(parsed.kitItems).toHaveLength(1);
    expect(parsed.customers).toHaveLength(1);
    expect(parsed.sales).toHaveLength(1);
    expect(parsed.saleItems).toHaveLength(1);
    expect(parsed.payments).toHaveLength(1);

    const sql = buildWorkspaceSqlBackup({
      workspace,
      products,
      customers,
      sales,
      saleItems,
      payments,
    });
    expect(sql).toContain('BEGIN;');
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS workspaces');
    expect(sql).toContain("'Mercearia São João''s'");
    expect(sql).toContain('COMMIT;');
  });

  it('valida compra múltipla de ingredientes e monta série de histórico de preços', () => {
    const flour: Ingredient = {
      id: 'ing_farinha',
      ownerId: 'u1',
      name: 'Farinha de Trigo',
      unit: 'kg',
      packageQuantity: 1,
      packagePriceCents: 600,
      notes: '',
      createdAtMs: 1000,
      updatedAtMs: 1000,
    };
    const ingMap = new Map([[flour.id, flour]]);
    const recipes: RecipeItem[] = [
      {
        id: 'rec_1',
        ownerId: 'u1',
        productId: 'p1',
        ingredientId: flour.id,
        ingredientNameSnapshot: flour.name,
        quantity: 300,
        unit: 'g',
        createdAtMs: 1,
        updatedAtMs: 1,
      },
    ];

    const ok = validateBulkIngredientPurchase(
      {
        purchaseDate: '2026-12-10',
        supplierOrNotes: 'Atacado Centro',
        items: [{ ingredientId: flour.id, packageQuantity: 500, unit: 'g', packagePriceCents: 350 }],
      },
      ingMap,
      recipes
    );
    expect(ok.valid).toBe(true);
    expect(ok.totalSpentCents).toBe(350);
    expect(ok.normalizedLines[0].historyNotes).toBe('Compra — Atacado Centro');

    expect(getAllowedUnitsForIngredientPurchase(flour, recipes, [])).toEqual(['g', 'kg']);
    expect(computeNormalizedUnitCostCents(1000, 500, 'g', 'kg')).toBe(2000);

    const entries: IngredientPriceHistoryEntry[] = [
      { id: 'h1', ownerId: 'u1', ingredientId: flour.id, ingredientNameSnapshot: flour.name, unit: 'kg', packageQuantity: 1, packagePriceCents: 500, recordedDate: '2026-01-05', notes: '', createdAtMs: 1 },
      { id: 'h2', ownerId: 'u1', ingredientId: flour.id, ingredientNameSnapshot: flour.name, unit: 'kg', packageQuantity: 1, packagePriceCents: 550, recordedDate: '2026-03-10', notes: '', createdAtMs: 2 },
      { id: 'h3', ownerId: 'u1', ingredientId: flour.id, ingredientNameSnapshot: flour.name, unit: 'g', packageQuantity: 500, packagePriceCents: 300, recordedDate: '2026-06-15', notes: '', createdAtMs: 3 },
      { id: 'h4', ownerId: 'u1', ingredientId: flour.id, ingredientNameSnapshot: flour.name, unit: 'kg', packageQuantity: 2, packagePriceCents: 1300, recordedDate: '2026-08-20', notes: '', createdAtMs: 4 },
      { id: 'h5', ownerId: 'u1', ingredientId: flour.id, ingredientNameSnapshot: flour.name, unit: 'kg', packageQuantity: 1, packagePriceCents: 700, recordedDate: '2026-09-25', notes: '', createdAtMs: 5 },
      { id: 'h6', ownerId: 'u1', ingredientId: flour.id, ingredientNameSnapshot: flour.name, unit: 'kg', packageQuantity: 1, packagePriceCents: 680, recordedDate: '2026-10-12', notes: '', createdAtMs: 6 },
      { id: 'h7', ownerId: 'u1', ingredientId: flour.id, ingredientNameSnapshot: flour.name, unit: 'kg', packageQuantity: 5, packagePriceCents: 3750, recordedDate: '2026-11-18', notes: '', createdAtMs: 7 },
      { id: 'h8', ownerId: 'u1', ingredientId: flour.id, ingredientNameSnapshot: flour.name, unit: 'kg', packageQuantity: 1, packagePriceCents: 720, recordedDate: '2026-12-05', notes: '', createdAtMs: 8 },
    ];

    const last6 = buildIngredientPriceChartSeries(entries, 'kg', { mode: 'last6', todayIso: '2026-12-13' });
    expect(last6.points.map((p) => p.entry.id)).toEqual(['h3', 'h4', 'h5', 'h6', 'h7', 'h8']);
    expect(last6.minCostCents).toBe(600);
    expect(last6.maxCostCents).toBe(750);
    expect(last6.latestCostCents).toBe(720);
  });
});

describe('Utilitários de infraestrutura, logs, sincronização, e-mail e logotipo', () => {
  it('deduplica logs de erro locais, mescla nuvem+local e formata relatório', () => {
    expect(extractWorkspaceIdFromPath('workspaces/ws_123/products/p1')).toBe('ws_123');
    expect(extractWorkspaceIdFromPath('workspaceInvites/inv_1')).toBeNull();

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
    expect(first).not.toBeNull();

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
    expect(duplicate).toBeNull();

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
      { ...cloudLogs[0], id: 'log_local_other_ws', workspaceId: 'ws_other', createdAtMs: 6000, origin: 'local' },
      { ...cloudLogs[0], id: 'log_local_2', message: 'Erro de interface', createdAtMs: 7000, origin: 'local' },
    ];

    const merged = mergeErrorLogs(cloudLogs, localLogs, 'ws_123');
    expect(merged.map((m) => m.id)).toEqual(['log_local_2', 'log_cloud_1']);
    expect(formatErrorLogReport(merged, 'Empório Central')).toContain('Erro de interface');
  });

  it('controla atualização de build, paginação de coleções, logo, telefone WhatsApp e MIME de convite', () => {
    expect(
      shouldUpdateWindowForBuild({
        isDev: false,
        currentBuildId: '2026-12-13T15-00-00',
        remoteBuildId: '2026-12-13T15-10-00',
        lastAppliedBuildId: null,
      })
    ).toBe(true);
    expect(
      shouldUpdateWindowForBuild({
        isDev: true,
        currentBuildId: 'dev',
        remoteBuildId: '2026-12-13T15-10-00',
        lastAppliedBuildId: null,
      })
    ).toBe(false);
    expect(canReloadWindowFromServiceWorker({ isDev: false, approvedBuildReload: true })).toBe(true);

    const store = new Map<string, { id: string; value: number }>();
    let page1Ids = mergeCollectionPage(store, [{ id: 'doc_1', value: 10 }, { id: 'doc_2', value: 20 }], new Set());
    upsertCollectionItems(store, [{ id: 'doc_501', value: 501 }]);
    page1Ids = mergeCollectionPage(store, [{ id: 'doc_1', value: 15 }], page1Ids);
    expect(store.get('doc_1')?.value).toBe(15);
    expect(store.has('doc_2')).toBe(false);
    expect(store.get('doc_501')?.value).toBe(501);
    pruneCollectionItems(store, ['doc_501']);
    expect(store.has('doc_501')).toBe(false);

    expect(isValidLogoDataUrl('data:image/png;base64,iVBORw0KGgo=')).toBe(true);
    expect(isValidLogoDataUrl('https://exemplo.com/logo.png')).toBe(false);
    expect(formatPhoneForWhatsApp('(11) 98765-4321')).toBe('5511987654321');
    expect(formatPhoneForWhatsApp('123')).toBeNull();

    const draft = buildInviteEmailDraft(
      {
        invitedEmail: 'colaborador@gmail.com',
        workspaceName: 'Empório São João',
        invitedByEmail: 'leandrocarvalhojulio@gmail.com',
        role: 'operator',
      },
      'https://app.exemplo.com/'
    );
    const raw = buildRawGmailMimeMessage(draft);
    expect(/[+/=]/.test(raw)).toBe(false);
  });
});
