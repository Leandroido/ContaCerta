/**
 * Contratos de tipos para análise histórica de preços e lançamento de compras em lote de ingredientes.
 */
import type {
  Ingredient,
  IngredientPriceHistoryEntry,
  MeasureUnit,
} from '@/src/types/ledger';

/** Modos de janela temporal exibidos no gráfico de evolução de custo de um ingrediente. */
export type IngredientHistoryChartMode = 'last6' | '3m' | '6m' | '12m' | 'all' | 'custom';

/** Linha informada pelo usuário no lançamento de compra de ingredientes. */
export interface IngredientPurchaseLineInput {
  ingredientId: string;
  packageQuantity: number;
  unit: MeasureUnit;
  packagePriceCents: number;
  notes?: string;
}

/** Dados agregados de uma compra em lote de ingredientes. */
export interface IngredientPurchaseInput {
  purchaseDate: string;
  supplierOrNotes: string;
  items: IngredientPurchaseLineInput[];
}

/** Linha de compra já validada e normalizada pronta para persistência. */
export interface NormalizedIngredientPurchaseLine {
  ingredientId: string;
  ingredient: Ingredient;
  packageQuantity: number;
  unit: MeasureUnit;
  packagePriceCents: number;
  historyNotes: string;
}

/** Ponto individual da série histórica de custo normalizado. */
export interface ChartPricePoint {
  entry: IngredientPriceHistoryEntry;
  normalizedUnitCostCents: number;
  unitLabel: MeasureUnit;
  deltaPercentVsPrev: number | null;
  deltaCentsVsPrev: number | null;
}

/** Série completa e estatísticas resumidas para o período selecionado no gráfico. */
export interface IngredientPriceChartSeries {
  points: ChartPricePoint[];
  targetUnit: MeasureUnit;
  totalMatchingEntries: number;
  periodStartDate: string | null;
  periodEndDate: string | null;
  minCostCents: number | null;
  maxCostCents: number | null;
  avgCostCents: number | null;
  latestCostCents: number | null;
  periodVariationPercent: number | null;
  periodVariationCents: number | null;
}
