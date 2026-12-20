import { describe, expect, it } from 'vitest';
import type { CustomerBalanceSummary, Product, Sale, SaleItem } from '@/src/types/ledger';
import { computeSaleModalTotals } from '@/src/utils/saleModalCalculations';

const productA: Product = {
  id: 'p1',
  ownerId: 'u1',
  name: 'Bolo',
  sku: 'B1',
  category: 'Doces',
  unit: 'un',
  unitPriceCents: 2000,
  costPriceCents: 800,
  active: true,
  createdAtMs: 1,
  updatedAtMs: 1,
};

const summary: CustomerBalanceSummary = {
  customer: {
    id: 'c1',
    ownerId: 'u1',
    name: 'Maria',
    phone: '11999999999',
    document: '',
    address: '',
    notes: '',
    creditLimitCents: 5000,
    createdAtMs: 1,
    updatedAtMs: 1,
  },
  totalPurchasedCents: 3000,
  totalPaidCents: 0,
  balanceDueCents: 3000,
  overdueCents: 0,
  openSalesCount: 1,
  itemsCount: 1,
  lastSaleDate: '2026-12-01',
  lastPaymentDate: null,
  status: 'em_dia',
  nextDueDate: '2026-12-30',
  creditLimitExceeded: false,
};

describe('saleModalCalculations', () => {
  it('calcula subtotal, desconto percentual, custo estimado e alerta de limite', () => {
    const result = computeSaleModalTotals({
      rows: [{ key: 'r1', productId: 'p1', quantityText: '2', unitPriceText: '20,00' }],
      mergedProducts: [productA],
      discountMode: 'percent',
      discountText: '10',
      customerId: 'c1',
      selectedSummary: summary,
      isCashSale: false,
    });

    expect(result.hasInvalidUnitPrice).toBe(false);
    expect(result.grossTotalCents).toBe(4000);
    expect(result.parsedDiscountCents).toBe(400);
    expect(result.totalCents).toBe(3600);
    expect(result.hasAnyCostPreview).toBe(true);
    expect(result.estimatedCostCents).toBe(1600);
    expect(result.estimatedProfitCents).toBe(2000);
    expect(result.projectedBalanceCents).toBe(6600);
    expect(result.exceedsCreditLimit).toBe(true);
  });

  it('abate venda anterior em edição, usa custo congelado do item e ignora limite à vista', () => {
    const editingSale: Sale = {
      id: 's1',
      ownerId: 'u1',
      customerId: 'c1',
      customerNameSnapshot: 'Maria',
      saleDate: '2026-12-01',
      dueDate: '2026-12-30',
      discountCents: 0,
      totalCents: 2000,
      itemCount: 1,
      status: 'open',
      notes: '',
      createdAtMs: 1,
      updatedAtMs: 1,
    };
    const editingSaleItems: SaleItem[] = [
      {
        id: 'si1',
        saleId: 's1',
        ownerId: 'u1',
        customerId: 'c1',
        productId: 'p1',
        productNameSnapshot: 'Bolo',
        unitSnapshot: 'un',
        quantity: 1,
        unitPriceCents: 2000,
        unitCostCents: 500,
        subtotalCents: 2000,
        saleDate: '2026-12-01',
        dueDate: '2026-12-30',
        createdAtMs: 1,
      },
    ];

    const res = computeSaleModalTotals({
      rows: [{ key: 'r1', productId: 'p1', quantityText: '2', unitPriceText: '20,00' }],
      mergedProducts: [productA],
      discountMode: 'brl',
      discountText: '5,00',
      editingSale,
      editingSaleItems,
      customerId: 'c1',
      selectedSummary: summary,
      isCashSale: false,
    });
    expect(res.estimatedCostCents).toBe(1000);
    expect(res.projectedBalanceCents).toBe(3000 - 2000 + 3500);

    const cashRes = computeSaleModalTotals({
      rows: [{ key: 'r1', productId: 'p1', quantityText: '5', unitPriceText: '20,00' }],
      mergedProducts: [productA],
      discountMode: 'brl',
      discountText: 'invalido',
      customerId: 'c1',
      selectedSummary: summary,
      isCashSale: true,
    });
    expect(cashRes.discountInvalid).toBe(true);
    expect(cashRes.exceedsCreditLimit).toBe(false);
    expect(cashRes.projectedBalanceCents).toBe(3000);
  });

  it('usa fallback para produto removido, rejeita percentual inválido e lida com item sem custo', () => {
    const res = computeSaleModalTotals({
      rows: [
        { key: 'r1', productId: 'removed', fallbackName: 'Item Antigo', quantityText: 'abc', unitPriceText: 'inv' },
        { key: 'r2', productId: '', quantityText: '1', unitPriceText: '10,00' },
      ],
      mergedProducts: [],
      discountMode: 'percent',
      discountText: '150',
      editingSale: {
        id: 's_cancel',
        ownerId: 'u1',
        customerId: 'c1',
        customerNameSnapshot: 'Maria',
        saleDate: '2026-12-01',
        dueDate: '2026-12-30',
        discountCents: 0,
        totalCents: 5000,
        itemCount: 1,
        status: 'cancelled',
        notes: '',
        createdAtMs: 1,
        updatedAtMs: 1,
      },
      customerId: 'c1',
      selectedSummary: null,
      isCashSale: false,
    });

    expect(res.hasInvalidUnitPrice).toBe(true);
    expect(res.computedItems).toHaveLength(1);
    expect(res.computedItems[0]).toMatchObject({
      productNameSnapshot: 'Item Antigo',
      unitSnapshot: 'un',
      quantity: 0,
      unitPriceCents: 0,
    });
    expect(res.discountInvalid).toBe(true);
    expect(res.hasAnyCostPreview).toBe(false);
    expect(res.projectedBalanceCents).toBe(0);
    expect(res.exceedsCreditLimit).toBe(false);
  });
});
