/**
 * Contratos de produtos, ingredientes, histórico de preços e itens de receita.
 */
import type { MeasureUnit } from './catalogUnits';
import type { KitPricingMode } from './workspaceAccess';

/**
 * Produto ou kit comercializado pela empresa.
 * Valores monetários são armazenados sempre em centavos inteiros (`*Cents`) para evitar erros de ponto flutuante.
 */
export interface Product {
  id: string;
  ownerId: string;
  name: string;
  sku: string;
  category: string;
  unit: string;
  /** Preço de venda unitário em centavos. */
  unitPriceCents: number;
  /** Custo unitário em centavos (calculado por receita, por kit ou informado manualmente). */
  costPriceCents?: number;
  /** Rendimento do lote da receita em unidades do produto. */
  recipeYield?: number;
  /** Observações livres de preparo ou ficha técnica. */
  recipeNotes?: string;
  /** Indica se a ficha técnica/receita foi marcada como concluída. */
  recipeCompleted?: boolean;
  /** Indica se o item é um kit composto por outros produtos. */
  isKit?: boolean;
  /** Modo de cálculo do custo do kit (`sum` = soma, `average` = média proporcional). */
  kitPricingMode?: KitPricingMode;
  active: boolean;
  /** Controla se o produto aparece nas opções de seleção em Nova Venda. */
  showInSales?: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

/** Dados de entrada para cadastro ou atualização de produto. */
export interface ProductInput {
  name: string;
  sku: string;
  category: string;
  unit: string;
  unitPriceCents: number;
  costPriceCents?: number;
  recipeYield?: number;
  recipeNotes?: string;
  recipeCompleted?: boolean;
  isKit?: boolean;
  kitPricingMode?: KitPricingMode;
  active: boolean;
  showInSales?: boolean;
}

/** Insumo/ingrediente utilizado em receitas de produtos ou como custo adicional de kits. */
export interface Ingredient {
  id: string;
  ownerId: string;
  name: string;
  unit: MeasureUnit;
  packageQuantity: number;
  packagePriceCents: number;
  notes: string;
  createdAtMs: number;
  updatedAtMs: number;
}

/** Dados de entrada para cadastro de ingrediente ou registro de nova compra de insumo. */
export interface IngredientInput {
  name: string;
  unit: MeasureUnit;
  packageQuantity: number;
  packagePriceCents: number;
  notes: string;
  recordedDate?: string;
}

/** Registro imutável de histórico de preço de compra de um ingrediente. */
export interface IngredientPriceHistoryEntry {
  id: string;
  ownerId: string;
  ingredientId: string;
  ingredientNameSnapshot: string;
  unit: MeasureUnit;
  packageQuantity: number;
  packagePriceCents: number;
  recordedDate: string; // YYYY-MM-DD
  notes: string;
  createdAtMs: number;
}
