import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LedgerCollectionKey } from '@/src/services/firestoreMappers';
import type { LedgerEmitters, LedgerMaps } from '@/src/services/ledgerService';
import type { Customer, IngredientPriceHistoryEntry, Payment, Sale, SaleItem } from '@/src/types/ledger';

const mockUseAuth = vi.fn();

vi.mock('@/src/context/AuthContext', () => ({
  useAuth: () => mockUseAuth(),
}));

function makeEmptyMaps(): LedgerMaps {
  return {
    products: new Map(),
    categories: new Map(),
    customUnits: new Map(),
    paymentMethods: new Map(),
    ingredients: new Map(),
    ingredientPriceHistory: new Map(),
    recipeItems: new Map(),
    kitItems: new Map(),
    customers: new Map(),
    sales: new Map(),
    saleItems: new Map(),
    payments: new Map(),
  };
}

interface SubscribeArgs {
  workspaceId: string;
  maps: LedgerMaps;
  emitters: LedgerEmitters;
  onCollectionLoaded: (key: LedgerCollectionKey) => void;
  onTailSyncDelta: (delta: number) => void;
  onTruncatedHistory: (truncated: boolean) => void;
  onError: (err: Error) => void;
}

const ledgerMocks = {
  subscribeWorkspaceCollections: vi.fn<(args: SubscribeArgs) => () => void>(),
  subscribeProductionCatalogCollections: vi.fn<(args: SubscribeArgs) => () => void>(),
  fetchAllLedgerMaps: vi.fn(),
  fetchIngredientPriceHistoryEntries: vi.fn(),
  loadOlderPagedHistory: vi.fn(),
  syncWorkspaceKitCosts: vi.fn().mockResolvedValue(undefined),
  createProductRecord: vi.fn(),
  saveProductWithRecipeRecord: vi.fn(),
  saveProductWithKitRecord: vi.fn(),
  createCustomerRecord: vi.fn(),
  createCreditSaleRecord: vi.fn(),
  createPaymentRecord: vi.fn(),
  cancelSaleRecord: vi.fn(),
  deleteSaleWithItemsRecord: vi.fn(),
  deletePaymentRecord: vi.fn(),
  registerIngredientsPurchaseRecord: vi.fn(),
};

vi.mock('@/src/services/ledgerService', async () => {
  const actual = await vi.importActual<typeof import('@/src/services/ledgerService')>('@/src/services/ledgerService');
  return {
    ...actual,
    createEmptyLedgerMaps: () => makeEmptyMaps(),
    subscribeWorkspaceCollections: (args: SubscribeArgs) => ledgerMocks.subscribeWorkspaceCollections(args),
    subscribeProductionCatalogCollections: (args: SubscribeArgs) =>
      ledgerMocks.subscribeProductionCatalogCollections(args),
    fetchAllLedgerMaps: (...args: unknown[]) => ledgerMocks.fetchAllLedgerMaps(...args),
    fetchIngredientPriceHistoryEntries: (...args: unknown[]) =>
      ledgerMocks.fetchIngredientPriceHistoryEntries(...args),
    loadOlderPagedHistory: (...args: unknown[]) => ledgerMocks.loadOlderPagedHistory(...args),
    syncWorkspaceKitCosts: (...args: unknown[]) => ledgerMocks.syncWorkspaceKitCosts(...args),
    createProductRecord: (...args: unknown[]) => ledgerMocks.createProductRecord(...args),
    saveProductWithRecipeRecord: (...args: unknown[]) => ledgerMocks.saveProductWithRecipeRecord(...args),
    saveProductWithKitRecord: (...args: unknown[]) => ledgerMocks.saveProductWithKitRecord(...args),
    createCustomerRecord: (...args: unknown[]) => ledgerMocks.createCustomerRecord(...args),
    createCreditSaleRecord: (...args: unknown[]) => ledgerMocks.createCreditSaleRecord(...args),
    createPaymentRecord: (...args: unknown[]) => ledgerMocks.createPaymentRecord(...args),
    cancelSaleRecord: (...args: unknown[]) => ledgerMocks.cancelSaleRecord(...args),
    deleteSaleWithItemsRecord: (...args: unknown[]) => ledgerMocks.deleteSaleWithItemsRecord(...args),
    deletePaymentRecord: (...args: unknown[]) => ledgerMocks.deletePaymentRecord(...args),
    registerIngredientsPurchaseRecord: (...args: unknown[]) =>
      ledgerMocks.registerIngredientsPurchaseRecord(...args),
  };
});

import { useLedgerData } from '@/src/hooks/useLedgerData';

const ALL_COLLECTIONS: LedgerCollectionKey[] = [
  'products',
  'categories',
  'customUnits',
  'paymentMethods',
  'ingredients',
  'recipeItems',
  'kitItems',
  'customers',
  'sales',
  'saleItems',
  'payments',
];

const SAMPLE_CUSTOMER: Customer = {
  id: 'cust_1',
  ownerId: 'u1',
  name: 'Mariana Souza',
  phone: '11999990000',
  document: '',
  address: '',
  creditLimitCents: 0,
  notes: '',
  createdAtMs: 1000,
  updatedAtMs: 1000,
};

const SAMPLE_SALE: Sale = {
  id: 'sale_1',
  ownerId: 'u1',
  customerId: 'cust_1',
  customerNameSnapshot: 'Mariana Souza',
  saleDate: '2026-04-01',
  dueDate: '2026-05-01',
  totalCents: 10000,
  itemCount: 1,
  status: 'open',
  notes: '',
  createdAtMs: 1500,
  updatedAtMs: 1500,
};

const SAMPLE_SALE_ITEM: SaleItem = {
  id: 'si_1',
  ownerId: 'u1',
  saleId: 'sale_1',
  customerId: 'cust_1',
  productId: 'prod_1',
  productNameSnapshot: 'Torta de Limão',
  unitSnapshot: 'un',
  quantity: 2,
  unitPriceCents: 5000,
  subtotalCents: 10000,
  saleDate: '2026-04-01',
  dueDate: '2026-05-01',
  createdAtMs: 1500,
};

const SAMPLE_PAYMENT: Payment = {
  id: 'pay_1',
  ownerId: 'u1',
  customerId: 'cust_1',
  amountCents: 3500,
  paymentDate: '2026-04-05',
  method: 'pix',
  notes: '',
  createdAtMs: 2000,
};

describe('useLedgerData', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({
      authReady: true,
      user: { uid: 'u1', email: 'admin@empresa.com', emailVerified: true },
    });
  });

  it('carrega coleções da empresa, calcula saldos dos clientes e sincroniza custos de kits ao finalizar', async () => {
    let capturedArgs: SubscribeArgs | null = null;
    ledgerMocks.subscribeWorkspaceCollections.mockImplementation((args) => {
      capturedArgs = args;
      args.maps.customers.set(SAMPLE_CUSTOMER.id, SAMPLE_CUSTOMER);
      args.maps.sales.set(SAMPLE_SALE.id, SAMPLE_SALE);
      args.maps.saleItems.set(SAMPLE_SALE_ITEM.id, SAMPLE_SALE_ITEM);
      args.maps.payments.set(SAMPLE_PAYMENT.id, SAMPLE_PAYMENT);
      args.emitters.customers();
      args.emitters.sales();
      args.emitters.saleItems();
      args.emitters.payments();
      args.onTruncatedHistory(true);
      ALL_COLLECTIONS.forEach((key) => args.onCollectionLoaded(key));
      return vi.fn();
    });

    const { result } = renderHook(() => useLedgerData('ws_1', 'admin'));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(capturedArgs).not.toBeNull();
    expect(result.current.overviewLoading).toBe(false);
    expect(result.current.canEdit).toBe(true);
    expect(result.current.hasTruncatedHistory).toBe(true);
    expect(result.current.customerBalances).toHaveLength(1);
    expect(result.current.customerBalances[0]).toMatchObject({
      totalPurchasedCents: 10000,
      totalPaidCents: 3500,
      balanceDueCents: 6500,
    });
    expect(ledgerMocks.syncWorkspaceKitCosts).toHaveBeenCalledTimes(1);
  });

  it('bloqueia mutações quando o usuário possui papel somente leitura (viewer)', async () => {
    ledgerMocks.subscribeWorkspaceCollections.mockImplementation((args) => {
      ALL_COLLECTIONS.forEach((key) => args.onCollectionLoaded(key));
      return vi.fn();
    });

    const { result } = renderHook(() => useLedgerData('ws_1', 'viewer'));
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.canEdit).toBe(false);

    expect(() =>
      result.current.createCustomer({
        name: 'Cliente Novo',
        phone: '',
        document: '',
        address: '',
        creditLimitCents: 0,
        notes: '',
      })
    ).toThrow('Seu perfil é somente leitura nesta empresa.');

    expect(() =>
      result.current.createPayment({
        customerId: 'cust_1',
        amountCents: 1000,
        paymentDate: '2026-04-05',
        method: 'pix',
        notes: '',
      })
    ).toThrow('Seu perfil é somente leitura nesta empresa.');

    await expect(
      result.current.createProduct({
        name: 'Produto Teste',
        sku: '',
        category: 'Geral',
        unit: 'un',
        unitPriceCents: 1000,
        active: true,
      })
    ).rejects.toThrow('Seu perfil é somente leitura nesta empresa.');

    expect(ledgerMocks.createCustomerRecord).not.toHaveBeenCalled();
    expect(ledgerMocks.createPaymentRecord).not.toHaveBeenCalled();
  });

  it('deduplica criações simultâneas idênticas de produto e repassa criação de venda quando autorizado', async () => {
    ledgerMocks.subscribeWorkspaceCollections.mockImplementation((args) => {
      ALL_COLLECTIONS.forEach((key) => args.onCollectionLoaded(key));
      return vi.fn();
    });

    let resolveCreate!: (id: string) => void;
    ledgerMocks.createProductRecord.mockImplementation(
      () =>
        new Promise<string>((resolve) => {
          resolveCreate = resolve;
        })
    );
    ledgerMocks.createCreditSaleRecord.mockResolvedValueOnce('sale_99');

    const { result } = renderHook(() => useLedgerData('ws_1', 'operator'));
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.canEdit).toBe(true);

    const productInput = {
      name: 'Brigadeiro Gourmet',
      sku: 'BRIG-1',
      category: 'Doces',
      unit: 'un',
      unitPriceCents: 500,
      active: true,
      showInSales: true,
    };

    const p1 = result.current.createProduct(productInput);
    const p2 = result.current.createProduct(productInput);

    expect(ledgerMocks.createProductRecord).toHaveBeenCalledTimes(1);

    resolveCreate('prod_brig');
    await expect(Promise.all([p1, p2])).resolves.toEqual(['prod_brig', 'prod_brig']);

    const saleId = await result.current.createCreditSale({
      customerId: 'cust_1',
      saleDate: '2026-04-10',
      dueDate: '2026-05-10',
      notes: '',
      items: [
        {
          productId: 'prod_1',
          productNameSnapshot: 'Torta de Limão',
          unitSnapshot: 'un',
          quantity: 1,
          unitPriceCents: 5000,
        },
      ],
    });
    expect(saleId).toBe('sale_99');
    expect(ledgerMocks.createCreditSaleRecord).toHaveBeenCalledTimes(1);
  });

  it('carrega histórico de preços sob demanda com cache por ingrediente e pagina registros antigos', async () => {
    ledgerMocks.subscribeWorkspaceCollections.mockImplementation((args) => {
      args.onTruncatedHistory(true);
      ALL_COLLECTIONS.forEach((key) => args.onCollectionLoaded(key));
      return vi.fn();
    });

    const historyEntry: IngredientPriceHistoryEntry = {
      id: 'hist_1',
      ownerId: 'u1',
      ingredientId: 'ing_1',
      ingredientNameSnapshot: 'Açúcar Refinado',
      packageQuantity: 1,
      unit: 'kg',
      packagePriceCents: 2400,
      recordedDate: '2026-04-02',
      notes: 'Compra atacado',
      createdAtMs: 1200,
    };
    ledgerMocks.fetchIngredientPriceHistoryEntries.mockResolvedValueOnce([historyEntry]);
    ledgerMocks.loadOlderPagedHistory.mockResolvedValueOnce(false);

    const { result } = renderHook(() => useLedgerData('ws_1', 'admin'));
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      await result.current.loadIngredientPriceHistory('ing_1');
    });
    // Segunda chamada para o mesmo ingrediente deve usar cache em memória
    await act(async () => {
      await result.current.loadIngredientPriceHistory('ing_1');
    });

    expect(ledgerMocks.fetchIngredientPriceHistoryEntries).toHaveBeenCalledTimes(1);
    expect(result.current.ingredientPriceHistory).toEqual([historyEntry]);

    await act(async () => {
      await result.current.loadOlderHistory();
    });

    expect(ledgerMocks.loadOlderPagedHistory).toHaveBeenCalledTimes(1);
    expect(result.current.hasTruncatedHistory).toBe(false);
    expect(result.current.loadingOlderHistory).toBe(false);
  });

  it('adia assinatura de ingredientes, receitas e kits quando includeProductionCatalogs inicia como false', async () => {
    const coreCollections: LedgerCollectionKey[] = [
      'products',
      'categories',
      'customUnits',
      'paymentMethods',
      'customers',
      'sales',
      'saleItems',
      'payments',
    ];
    const productionCollections: LedgerCollectionKey[] = ['ingredients', 'recipeItems', 'kitItems'];

    ledgerMocks.subscribeWorkspaceCollections.mockImplementation((args) => {
      coreCollections.forEach((key) => args.onCollectionLoaded(key));
      return vi.fn();
    });
    ledgerMocks.subscribeProductionCatalogCollections.mockImplementation((args) => {
      productionCollections.forEach((key) => args.onCollectionLoaded(key));
      return vi.fn();
    });

    const { result, rerender } = renderHook(
      ({ includeProductionCatalogs }: { includeProductionCatalogs: boolean }) =>
        useLedgerData('ws_1', 'admin', { includeProductionCatalogs }),
      { initialProps: { includeProductionCatalogs: false } }
    );

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(ledgerMocks.subscribeProductionCatalogCollections).not.toHaveBeenCalled();
    expect(ledgerMocks.syncWorkspaceKitCosts).not.toHaveBeenCalled();

    rerender({ includeProductionCatalogs: true });

    await waitFor(() => expect(ledgerMocks.subscribeProductionCatalogCollections).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(ledgerMocks.syncWorkspaceKitCosts).toHaveBeenCalledTimes(1));
  });
});
