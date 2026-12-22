/**
 * Contrato de entrada para geração de backups completos (CSV, JSON e SQL) da empresa.
 */
import type {
  Customer,
  CustomUnit,
  Ingredient,
  IngredientPriceHistoryEntry,
  KitItem,
  Payment,
  Product,
  ProductCategory,
  RecipeItem,
  Sale,
  SaleItem,
  Workspace,
  WorkspacePaymentMethod,
} from '@/src/types/ledger';

export interface WorkspaceBackupPayload {
  workspace: Workspace | null;
  products: Product[];
  categories?: ProductCategory[];
  customUnits?: CustomUnit[];
  paymentMethods?: WorkspacePaymentMethod[];
  ingredients?: Ingredient[];
  ingredientPriceHistory?: IngredientPriceHistoryEntry[];
  recipeItems?: RecipeItem[];
  kitItems?: KitItem[];
  customers: Customer[];
  sales: Sale[];
  saleItems: SaleItem[];
  payments: Payment[];
}
