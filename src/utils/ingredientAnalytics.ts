/**
 * Fachada de utilitários de análise histórica e validação de compras de ingredientes.
 */
export type {
  ChartPricePoint,
  IngredientHistoryChartMode,
  IngredientPriceChartSeries,
  IngredientPurchaseInput,
  IngredientPurchaseLineInput,
  NormalizedIngredientPurchaseLine,
} from '@/src/utils/ingredients/ingredientAnalyticsTypes';
export {
  formatHistoryAxisDateBR,
  formatPurchaseSummaryPreview,
  formatSignedPercentBR,
  formatUnitCostCentsBRL,
  getIngredientHistoryPeriodRange,
  getSuggestedCustomStartDate,
  subtractMonthsISO,
} from '@/src/utils/ingredients/ingredientDateFormatters';
export {
  buildIngredientPriceChartSeries,
  computeNormalizedUnitCostCents,
} from '@/src/utils/ingredients/ingredientPriceSeries';
export {
  buildBulkPurchaseHistoryNote,
  getAllowedUnitsForIngredientPurchase,
} from '@/src/utils/ingredients/ingredientPurchaseHelpers';
export { validateBulkIngredientPurchase } from '@/src/utils/ingredients/ingredientPurchaseValidation';
