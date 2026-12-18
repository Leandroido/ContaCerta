/**
 * Mescla catálogos vindos do banco com itens criados inline durante o preenchimento da venda.
 */
import { useMemo, useState } from 'react';
import type {
  CustomerBalanceSummary,
  CustomUnit,
  PaymentMethod,
  Product,
  ProductCategory,
  WorkspacePaymentMethod,
} from '@/src/types/ledger';
import {
  collectProductCategories,
  mergePaymentMethodOptions,
  mergeUnitOptions,
  PRODUCT_UNITS,
} from '@/src/utils/ledger';

export function useSaleCatalogOptions(opts: {
  balances: CustomerBalanceSummary[];
  products: Product[];
  categories: ProductCategory[];
  customUnits: CustomUnit[];
  paymentMethods: WorkspacePaymentMethod[];
}) {
  const [createdCustomers, setCreatedCustomers] = useState<CustomerBalanceSummary[]>([]);
  const [createdProducts, setCreatedProducts] = useState<Product[]>([]);

  const productUnitOptions = useMemo(
    () => mergeUnitOptions(PRODUCT_UNITS, opts.customUnits),
    [opts.customUnits]
  );
  const paymentMethodOptions = useMemo(
    () => mergePaymentMethodOptions(opts.paymentMethods),
    [opts.paymentMethods]
  );
  const defaultCashMethod: PaymentMethod =
    paymentMethodOptions.find((m) => m.code === 'pix')?.code ?? paymentMethodOptions[0]?.code ?? 'pix';

  const mergedBalances = useMemo(() => {
    const existingIds = new Set(opts.balances.map((b) => b.customer.id));
    const extras = createdCustomers.filter((c) => !existingIds.has(c.customer.id));
    return [...opts.balances, ...extras].sort((a, b) =>
      a.customer.name.localeCompare(b.customer.name, 'pt-BR', { sensitivity: 'base' })
    );
  }, [opts.balances, createdCustomers]);

  const mergedProducts = useMemo(() => {
    const existingIds = new Set(opts.products.map((p) => p.id));
    const extras = createdProducts.filter((p) => !existingIds.has(p.id));
    return [...opts.products, ...extras].sort((a, b) =>
      a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' })
    );
  }, [opts.products, createdProducts]);

  const categoryOptions = useMemo(
    () => collectProductCategories(mergedProducts, opts.categories),
    [mergedProducts, opts.categories]
  );
  const activeProducts = useMemo(
    () => mergedProducts.filter((p) => p.active && p.showInSales !== false),
    [mergedProducts]
  );

  return {
    productUnitOptions,
    paymentMethodOptions,
    defaultCashMethod,
    mergedBalances,
    mergedProducts,
    categoryOptions,
    activeProducts,
    setCreatedCustomers,
    setCreatedProducts,
  };
}
