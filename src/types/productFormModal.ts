/**
 * Contratos de props compartilhados entre `ProductFormModal` e suas seções visuais.
 */
import type React from 'react';
import type {
  IngredientFormState,
  ProductFormState,
  RecipeDraftRow,
} from '@/src/hooks/useProductsCatalog';
import type {
  CustomUnit,
  CustomUnitInput,
  Ingredient,
  Product,
  ProductCategory,
  ProductCategoryInput,
  RecipeCostSummary,
  UnitOption,
} from '@/src/types/ledger';

export interface ProductFormModalProps {
  open: boolean;
  onClose: () => void;
  editingProduct: Product | null;
  duplicatingProduct: boolean;
  convertingFromKit: boolean;
  canEdit: boolean;
  form: ProductFormState;
  setForm: React.Dispatch<React.SetStateAction<ProductFormState>>;
  recipeRows: RecipeDraftRow[];
  setRecipeRows: React.Dispatch<React.SetStateAction<RecipeDraftRow[]>>;
  submitting: boolean;
  formError: string | null;
  recipeActionError: string | null;
  setRecipeActionError: (error: string | null) => void;
  showInlineIngForm: boolean;
  setShowInlineIngForm: React.Dispatch<React.SetStateAction<boolean>>;
  inlineIngForm: IngredientFormState;
  setInlineIngForm: React.Dispatch<React.SetStateAction<IngredientFormState>>;
  inlineIngError: string | null;
  setInlineIngError: (error: string | null) => void;
  savingInlineIng: boolean;
  ingredients: Ingredient[];
  ingredientsById: Map<string, Ingredient>;
  customUnits: CustomUnit[];
  productUnitOptions: UnitOption[];
  measureUnitOptions: UnitOption[];
  categoryOptions: string[];
  liveRecipeSummary: RecipeCostSummary | null;
  sellingPriceCentsDraft: number | null;
  effectiveDraftCostCents: number | undefined;
  onCreateCategory?: (input: ProductCategoryInput) => Promise<ProductCategory>;
  onCreateCustomUnit?: (input: CustomUnitInput) => Promise<CustomUnit>;
  onAddRecipeRow: () => void;
  onRemoveRecipeRow: (key: string) => void;
  onChangeRecipeIngredient: (key: string, nextIngredientId: string) => void;
  onConcludeRecipe: () => void;
  onSaveInlineIngredient: () => Promise<void>;
  onConvertToKit: (product: Product) => void;
  onSubmit: (e: React.FormEvent) => Promise<void>;
}

export type ProductRecipeSectionProps = Pick<
  ProductFormModalProps,
  | 'form'
  | 'setForm'
  | 'recipeRows'
  | 'setRecipeRows'
  | 'recipeActionError'
  | 'setRecipeActionError'
  | 'showInlineIngForm'
  | 'setShowInlineIngForm'
  | 'inlineIngForm'
  | 'setInlineIngForm'
  | 'inlineIngError'
  | 'setInlineIngError'
  | 'savingInlineIng'
  | 'ingredients'
  | 'ingredientsById'
  | 'customUnits'
  | 'measureUnitOptions'
  | 'liveRecipeSummary'
  | 'sellingPriceCentsDraft'
  | 'effectiveDraftCostCents'
  | 'onCreateCustomUnit'
  | 'onAddRecipeRow'
  | 'onRemoveRecipeRow'
  | 'onChangeRecipeIngredient'
  | 'onConcludeRecipe'
  | 'onSaveInlineIngredient'
>;
