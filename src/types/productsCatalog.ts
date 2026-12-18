/**
 * Contratos de estado, formulário e configuração para o catálogo de produtos (`useProductsCatalog`).
 */
import type { IngredientFormState } from '@/src/hooks/useIngredientCatalog';
import type {
  CustomUnit,
  Ingredient,
  IngredientInput,
  IngredientPriceHistoryEntry,
  KitItem,
  MeasureUnit,
  Product,
  ProductCategory,
  ProductInput,
  RecipeItem,
  RecipeItemInput,
} from '@/src/types/ledger';

export interface RecipeDraftRow {
  key: string;
  ingredientId: string;
  quantityText: string;
  unit: MeasureUnit;
}

export interface ProductFormState {
  name: string;
  sku: string;
  category: string;
  unit: string;
  priceText: string;
  manualCostText: string;
  recipeYieldText: string;
  recipeNotes: string;
  recipeCompleted: boolean;
  active: boolean;
  showInSales: boolean;
}

export interface UseProductsCatalogOptions {
  products: Product[];
  categories: ProductCategory[];
  customUnits: CustomUnit[];
  ingredients: Ingredient[];
  ingredientPriceHistory: IngredientPriceHistoryEntry[];
  recipeItems: RecipeItem[];
  kitItems: KitItem[];
  onLoadIngredientHistory?: (ingredientId: string) => Promise<void>;
  onSaveProductWithRecipe: (opts: {
    productId?: string;
    product: ProductInput;
    recipeItems: RecipeItemInput[];
    recipeYield: number;
    recipeNotes?: string;
    recipeCompleted?: boolean;
  }) => Promise<string>;
  onToggleActive: (product: Product) => Promise<void>;
  onToggleShowInSales: (product: Product) => Promise<void>;
  onDeleteProduct: (productId: string) => Promise<void>;
  onCreateIngredient: (input: IngredientInput) => Promise<string>;
  onUpdateIngredient: (
    ingredientId: string,
    input: IngredientInput,
    options?: { forceLogHistory?: boolean }
  ) => Promise<void>;
  onDeleteIngredient: (ingredientId: string) => Promise<void>;
}

export interface ProductsCatalogPersistedState {
  viewTab: 'products' | 'ingredients';
  modalOpen: boolean;
  editingProduct: Product | null;
  duplicatingProduct: boolean;
  convertingFromKit: boolean;
  kitModalOpen: boolean;
  editingKit: Product | null;
  duplicatingKit: Product | null;
  form: ProductFormState;
  recipeRows: RecipeDraftRow[];
  showInlineIngForm: boolean;
  inlineIngForm: IngredientFormState;
  ingModalOpen: boolean;
  editingIngredient: Ingredient | null;
  ingForm: IngredientFormState;
  forceLogHistory: boolean;
  purchaseModalOpen: boolean;
  historyIngredientId: string | null;
  quickHistoryFormOpen: boolean;
  quickHistoryPriceText: string;
  quickHistoryQtyText: string;
  quickHistoryDate: string;
  quickHistoryNotes: string;
}
