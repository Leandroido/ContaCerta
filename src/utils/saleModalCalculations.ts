/**
 * Cálculo puro de itens, descontos, totais, custo/lucro estimado e limite de crédito no modal de venda.
 */
import type { CustomerBalanceSummary, Product, Sale, SaleItem, SaleLineDraft } from '@/src/types/ledger';
import type { SaleDraftRow } from '@/src/types/saleModalForm';
import { calculateLineSubtotalCents, parseBRLToCents } from '@/src/utils/ledger';

/** Calcula itens sanitizados, descontos, totais, custo/lucro estimado e alerta de limite de crédito. */
export function computeSaleModalTotals(opts: {
  rows: SaleDraftRow[];
  mergedProducts: Product[];
  discountMode: 'brl' | 'percent';
  discountText: string;
  editingSale?: Sale | null;
  editingSaleItems?: SaleItem[];
  customerId: string;
  selectedSummary: CustomerBalanceSummary | null;
  isCashSale: boolean;
}) {
  const hasInvalidUnitPrice = opts.rows.some((r) => r.productId && parseBRLToCents(r.unitPriceText) === null);
  const computedItems: SaleLineDraft[] = opts.rows
    .map((row) => {
      const product = opts.mergedProducts.find((p) => p.id === row.productId);
      const qty = Number(row.quantityText.replace(',', '.'));
      return {
        productId: row.productId,
        productNameSnapshot: product?.name ?? row.fallbackName ?? '',
        unitSnapshot: product?.unit ?? row.fallbackUnit ?? 'un',
        quantity: Number.isFinite(qty) && qty > 0 ? qty : 0,
        unitPriceCents: parseBRLToCents(row.unitPriceText) ?? 0,
      };
    })
    .filter((i) => i.productId && i.productNameSnapshot);

  const grossTotalCents = computedItems.reduce(
    (acc, item) => acc + calculateLineSubtotalCents(item.quantity, item.unitPriceCents),
    0
  );

  let parsedDiscountCents = 0;
  let discountInvalid = false;
  if (opts.discountText.trim()) {
    if (opts.discountMode === 'brl') {
      const parsed = parseBRLToCents(opts.discountText);
      if (parsed === null) discountInvalid = true;
      else parsedDiscountCents = parsed;
    } else {
      const pct = Number(opts.discountText.replace('%', '').replace(',', '.').trim());
      if (!Number.isFinite(pct) || pct < 0 || pct > 100) discountInvalid = true;
      else parsedDiscountCents = Math.round(grossTotalCents * (pct / 100));
    }
  }

  const totalCents = Math.max(0, grossTotalCents - parsedDiscountCents);
  let estimatedCostCents = 0;
  let hasAnyCostPreview = false;
  for (const item of computedItems) {
    const prod = opts.mergedProducts.find((p) => p.id === item.productId);
    const match = opts.editingSaleItems?.find((ei) => ei.productId === item.productId);
    const unitCost = match?.unitCostCents ?? prod?.costPriceCents;
    if (typeof unitCost === 'number' && Number.isFinite(unitCost)) {
      hasAnyCostPreview = true;
      estimatedCostCents += calculateLineSubtotalCents(item.quantity, unitCost);
    }
  }
  const previousSale =
    opts.editingSale && opts.editingSale.status !== 'cancelled' && opts.editingSale.customerId === opts.customerId
      ? opts.editingSale.totalCents
      : 0;
  const projectedBalanceCents = (opts.selectedSummary?.balanceDueCents ?? 0) - previousSale + (opts.isCashSale ? 0 : totalCents);
  const exceedsCreditLimit =
    !opts.isCashSale && Boolean(opts.selectedSummary) &&
    opts.selectedSummary!.customer.creditLimitCents > 0 &&
    projectedBalanceCents > opts.selectedSummary!.customer.creditLimitCents;

  return {
    hasInvalidUnitPrice, computedItems, grossTotalCents, parsedDiscountCents, discountInvalid,
    totalCents, hasAnyCostPreview, estimatedCostCents, estimatedProfitCents: totalCents - estimatedCostCents,
    projectedBalanceCents, exceedsCreditLimit,
  };
}
