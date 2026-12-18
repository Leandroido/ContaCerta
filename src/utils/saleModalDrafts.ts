/**
 * Funções puras de inicialização de linhas e criação otimista de registros inline no modal de venda.
 */
import type {
  CustomerBalanceSummary,
  CustomerInput,
  Product,
  ProductInput,
  Sale,
  SaleItem,
} from '@/src/types/ledger';
import type { SaleDraftRow } from '@/src/types/saleModalForm';
import { centsToInputString } from '@/src/utils/ledger';

/** Cria a linha inicial padrão do modal de venda usando o primeiro produto ativo. */
export function createInitialSaleRows(activeProducts: Product[]): SaleDraftRow[] {
  const first = activeProducts[0];
  return [
    {
      key: `row-${Date.now()}`,
      productId: first?.id ?? '',
      fallbackName: first?.name,
      fallbackUnit: first?.unit,
      quantityText: '1',
      unitPriceText: first ? centsToInputString(first.unitPriceCents) : '',
    },
  ];
}

/** Monta as linhas iniciais considerando edição de venda existente ou novo lançamento. */
export function buildInitialSaleRows(
  editingSale: Sale | null | undefined,
  editingSaleItems: SaleItem[] | undefined,
  activeProducts: Product[]
): SaleDraftRow[] {
  if (editingSale && editingSaleItems && editingSaleItems.length > 0) {
    return editingSaleItems.map((item, idx) => ({
      key: `edit-${item.id}-${idx}`,
      productId: item.productId,
      fallbackName: item.productNameSnapshot,
      fallbackUnit: item.unitSnapshot,
      quantityText: String(item.quantity),
      unitPriceText: centsToInputString(item.unitPriceCents),
    }));
  }
  return createInitialSaleRows(activeProducts);
}

/** Cria um resumo otimista de saldo para cliente recém-cadastrado inline no modal. */
export function buildSyntheticCustomerSummary(
  id: string,
  payload: CustomerInput
): CustomerBalanceSummary {
  const now = Date.now();
  return {
    customer: { id, ownerId: '', ...payload, createdAtMs: now, updatedAtMs: now },
    totalPurchasedCents: 0,
    totalPaidCents: 0,
    balanceDueCents: 0,
    overdueCents: 0,
    openSalesCount: 0,
    itemsCount: 0,
    lastSaleDate: null,
    lastPaymentDate: null,
    nextDueDate: null,
    status: 'quitado',
    creditLimitExceeded: false,
  };
}

/** Cria um registro otimista de produto recém-cadastrado inline no modal. */
export function buildSyntheticProduct(id: string, payload: ProductInput): Product {
  const now = Date.now();
  return {
    id, ownerId: '', ...payload, active: true, showInSales: true, createdAtMs: now, updatedAtMs: now,
  };
}
