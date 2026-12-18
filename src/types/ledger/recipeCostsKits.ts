/**
 * Contratos de itens de receita, detalhamento de custos de ficha técnica e componentes de kits.
 */
import type { MeasureUnit } from './catalogUnits';

/** Item vinculado à receita (ficha técnica) de um produto ou como insumo extra de um kit. */
export interface RecipeItem {
  id: string;
  ownerId: string;
  productId: string;
  ingredientId: string;
  ingredientNameSnapshot: string;
  quantity: number;
  unit: MeasureUnit;
  createdAtMs: number;
  updatedAtMs: number;
}

/** Dados de entrada de uma linha de ingrediente na receita. */
export interface RecipeItemInput {
  ingredientId: string;
  quantity: number;
  unit: MeasureUnit;
}

/** Detalhamento de custo de uma linha de ingrediente da receita. */
export interface RecipeLineCostBreakdown {
  ingredientId: string;
  compatible: boolean;
  missingIngredient: boolean;
  exactCents: number;
  roundedCents: number;
}

/** Resumo consolidado do custo de uma receita técnica. */
export interface RecipeCostSummary {
  batchCostCents: number;
  unitCostCents: number;
  recipeYield: number;
  hasIncompatibleUnits: boolean;
  missingIngredientsCount: number;
  lines: RecipeLineCostBreakdown[];
}

/** Componente (produto filho) pertencente à composição de um kit. */
export interface KitItem {
  id: string;
  ownerId: string;
  kitProductId: string;
  componentProductId: string;
  componentProductNameSnapshot: string;
  componentUnitSnapshot: string;
  quantity: number;
  createdAtMs: number;
  updatedAtMs: number;
}

/** Dados de entrada de um produto componente ao salvar um kit. */
export interface KitItemInput {
  componentProductId: string;
  quantity: number;
}
