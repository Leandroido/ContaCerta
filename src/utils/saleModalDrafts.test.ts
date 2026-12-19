import { describe, expect, it } from 'vitest';
import type { Product, Sale, SaleItem } from '@/src/types/ledger';
import {
  buildInitialSaleRows,
  buildSyntheticCustomerSummary,
  buildSyntheticProduct,
  createInitialSaleRows,
} from '@/src/utils/saleModalDrafts';

const productA: Product = {
  id: 'prod_a',
  ownerId: 'uid_1',
  name: 'Bolo de Cenoura',
  sku: 'BOL-1',
  category: 'Bolos',
  unit: 'un',
  unitPriceCents: 1850,
  active: true,
  createdAtMs: 1,
  updatedAtMs: 1,
};

const editingSale = { id: 'sale_1' } as Sale;
const editingItems: SaleItem[] = [
  {
    id: 'si_1',
    ownerId: 'uid_1',
    saleId: 'sale_1',
    customerId: 'cust_1',
    productId: 'prod_b',
    productNameSnapshot: 'Café Especial',
    unitSnapshot: 'pct',
    quantity: 3,
    unitPriceCents: 2200,
    subtotalCents: 6600,
    saleDate: '2026-04-10',
    dueDate: '2026-04-20',
    createdAtMs: 10,
  },
];

describe('saleModalDrafts', () => {
  it('creates initial sale rows with first active product or empty fallback', () => {
    const withProduct = createInitialSaleRows([productA]);
    expect(withProduct).toHaveLength(1);
    expect(withProduct[0]).toMatchObject({
      productId: 'prod_a',
      fallbackName: 'Bolo de Cenoura',
      fallbackUnit: 'un',
      quantityText: '1',
      unitPriceText: '18,50',
    });

    const empty = createInitialSaleRows([]);
    expect(empty[0]).toMatchObject({
      productId: '',
      fallbackName: undefined,
      fallbackUnit: undefined,
      quantityText: '1',
      unitPriceText: '',
    });
  });

  it('prefers editing sale items over active products when editing', () => {
    const rows = buildInitialSaleRows(editingSale, editingItems, [productA]);
    expect(rows).toEqual([
      {
        key: 'edit-si_1-0',
        productId: 'prod_b',
        fallbackName: 'Café Especial',
        fallbackUnit: 'pct',
        quantityText: '3',
        unitPriceText: '22,00',
      },
    ]);

    expect(buildInitialSaleRows(editingSale, [], [productA])[0].productId).toBe('prod_a');
    expect(buildInitialSaleRows(null, editingItems, [productA])[0].productId).toBe('prod_a');
  });

  it('builds optimistic customer summary and inline product records', () => {
    const summary = buildSyntheticCustomerSummary('cust_new', {
      name: 'Joana',
      phone: '11999990000',
      document: '',
      address: '',
      notes: '',
      creditLimitCents: 50000,
    });
    expect(summary).toMatchObject({
      customer: { id: 'cust_new', name: 'Joana', creditLimitCents: 50000 },
      balanceDueCents: 0,
      status: 'quitado',
      creditLimitExceeded: false,
    });

    const synthProduct = buildSyntheticProduct('prod_new', {
      name: 'Torta',
      sku: 'TRT-1',
      category: 'Tortas',
      unit: 'un',
      unitPriceCents: 4500,
      active: false,
      showInSales: false,
    });
    expect(synthProduct).toMatchObject({
      id: 'prod_new',
      name: 'Torta',
      unitPriceCents: 4500,
      active: true,
      showInSales: true,
    });
  });
});
