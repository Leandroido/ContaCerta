/**
 * Funções puras para derivar resumo financeiro e listas de composição exibidos no card de produto/kit.
 */
import { formatProductQtyText } from '@/src/utils/productsCatalogHelpers';
import { KIT_PRICING_MODE_LABELS } from '@/src/utils/ledger';
import type { Ingredient, KitItem, Product, RecipeItem } from '@/src/types/ledger';

export interface ProductCardSummary {
  kitSummaryLabel: string | null;
  kitComponentsList: string[];
  recipeIngredientsList: string[];
  hasCost: boolean;
  unitProfitCents: number | null;
  marginPct: number | null;
}

/**
 * Monta listas legíveis de componentes/ingredientes e calcula lucro e margem unitários do produto ou kit.
 */
export function buildProductCardSummary(params: {
  product: Product;
  productRecipes: RecipeItem[];
  productKitLines: KitItem[];
  productsById: Map<string, Product>;
  ingredientsById: Map<string, Ingredient>;
}): ProductCardSummary {
  const { product, productRecipes, productKitLines, productsById, ingredientsById } = params;

  const kitSummaryLabel = product.isKit
    ? KIT_PRICING_MODE_LABELS[product.kitPricingMode ?? 'sum']
    : null;

  const kitComponentsList = product.isKit
    ? productKitLines.map((line) => {
        const comp = productsById.get(line.componentProductId);
        const compName = comp?.name ?? line.componentProductNameSnapshot;
        const compUnit = comp?.unit ?? line.componentUnitSnapshot;
        return `${formatProductQtyText(line.quantity)} ${compUnit} ${compName}`;
      })
    : [];

  const recipeIngredientsList = productRecipes.map((line) => {
    const ing = ingredientsById.get(line.ingredientId);
    const ingName = ing?.name ?? line.ingredientNameSnapshot;
    return `${formatProductQtyText(line.quantity)} ${line.unit} ${ingName}`;
  });

  const hasCost = product.costPriceCents !== undefined;
  const unitProfitCents = hasCost ? product.unitPriceCents - product.costPriceCents! : null;
  const marginPct =
    unitProfitCents !== null && product.unitPriceCents > 0
      ? Math.round((unitProfitCents / product.unitPriceCents) * 1000) / 10
      : null;

  return {
    kitSummaryLabel,
    kitComponentsList,
    recipeIngredientsList,
    hasCost,
    unitProfitCents,
    marginPct,
  };
}
