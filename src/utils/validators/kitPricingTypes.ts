/**
 * Contratos de saída do cálculo de preço e custo de kits de produtos.
 */
import type { KitPricingMode } from '@/src/types/ledger';

export interface KitLineSummary {
  componentProductId: string;
  missingProduct: boolean;
  isNestedKit: boolean;
  quantity: number;
  unitPriceCents: number;
  subtotalPriceCents: number;
  unitCostCents?: number;
  subtotalCostCents?: number;
}

export interface KitPricingSummary {
  pricingMode: KitPricingMode;
  itemCount: number;
  totalQuantity: number;
  sumPriceCents: number;
  averagePriceCents: number;
  unitPriceCents: number;
  productsSumCostCents?: number;
  productsAverageCostCents?: number;
  productsCostCents?: number;
  ingredientsCostCents: number;
  hasIncompatibleIngredientUnits: boolean;
  missingIngredientsCount: number;
  sumCostCents?: number;
  averageCostCents?: number;
  costPriceCents?: number;
  allComponentsHaveCost: boolean;
  missingProductsCount: number;
  nestedKitsCount: number;
  lines: KitLineSummary[];
}
