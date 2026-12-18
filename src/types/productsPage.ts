/**
 * Contrato de propriedades da página de catálogo de Produtos, Kits, Receitas e Ingredientes.
 */
import type { IngredientPurchaseInput } from '@/src/utils/ingredientAnalytics';
import type {
  CustomUnit,
  CustomUnitInput,
  Ingredient,
  IngredientInput,
  IngredientPriceHistoryEntry,
  KitItem,
  KitItemInput,
  KitPricingMode,
  Product,
  ProductCategory,
  ProductCategoryInput,
  ProductInput,
  RecipeItem,
  RecipeItemInput,
} from '@/src/types/ledger';

/** Propriedades aceitas por `ProductsPage`. */
export interface ProductsPageProps {
  loading: boolean;
  canEdit: boolean;
  products: Product[];
  categories?: ProductCategory[];
  customUnits: CustomUnit[];
  ingredients: Ingredient[];
  ingredientPriceHistory: IngredientPriceHistoryEntry[];
  recipeItems: RecipeItem[];
  kitItems: KitItem[];
  loadingPriceHistory?: boolean;
  onLoadIngredientHistory?: (ingredientId: string) => Promise<void>;
  onSaveProductWithRecipe: (opts: {
    productId?: string;
    product: ProductInput;
    recipeItems: RecipeItemInput[];
    recipeYield: number;
    recipeNotes?: string;
    recipeCompleted?: boolean;
  }) => Promise<string>;
  onSaveProductWithKit: (opts: {
    productId?: string;
    name: string;
    sku: string;
    category: string;
    unit: string;
    unitPriceCents: number;
    active: boolean;
    showInSales: boolean;
    pricingMode: KitPricingMode;
    items: KitItemInput[];
    ingredientItems?: RecipeItemInput[];
  }) => Promise<string>;
  onToggleActive: (product: Product) => Promise<void>;
  onToggleShowInSales: (product: Product) => Promise<void>;
  onDeleteProduct: (productId: string) => Promise<void>;
  onCreateCategory?: (input: ProductCategoryInput) => Promise<ProductCategory>;
  onCreateCustomUnit?: (input: CustomUnitInput) => Promise<CustomUnit>;
  onCreateIngredient: (input: IngredientInput) => Promise<string>;
  onUpdateIngredient: (
    ingredientId: string,
    input: IngredientInput,
    options?: { forceLogHistory?: boolean }
  ) => Promise<void>;
  onDeleteIngredient: (ingredientId: string) => Promise<void>;
  onRegisterIngredientsPurchase: (input: IngredientPurchaseInput) => Promise<{
    updatedIngredientsCount: number;
    affectedProductsCount: number;
    totalSpentCents: number;
  }>;
}
