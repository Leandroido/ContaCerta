/**
 * Contratos de estado e configuração do formulário de kits (`useKitModalForm`).
 */
import type {
  CustomUnit,
  Ingredient,
  IngredientInput,
  KitItem,
  KitItemInput,
  KitPricingMode,
  MeasureUnit,
  Product,
  ProductCategory,
  RecipeItem,
  RecipeItemInput,
} from '@/src/types/ledger';

export interface KitDraftRow {
  key: string;
  componentProductId: string;
  quantityText: string;
}

export interface KitIngredientDraftRow {
  key: string;
  ingredientId: string;
  quantityText: string;
  unit: MeasureUnit;
}

export interface InlineIngredientDraft {
  name: string;
  unit: MeasureUnit;
  packageQuantityText: string;
  packagePriceText: string;
  notes: string;
  recordedDate: string;
}

export interface UseKitModalFormOptions {
  open: boolean;
  onClose: () => void;
  products: Product[];
  categories?: ProductCategory[];
  customUnits: CustomUnit[];
  ingredients: Ingredient[];
  recipeItems: RecipeItem[];
  kitItems: KitItem[];
  editingKit: Product | null;
  duplicateFromKit?: Product | null;
  onCreateIngredient?: (input: IngredientInput) => Promise<string>;
  onSaveKit: (opts: {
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
}
