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

/**
 * Estrutura consolidada de um backup (CSV, JSON ou SQL) parseado do workspace.
 */
export interface ParsedWorkspaceBackup {
  metadata?: {
    exportDate?: string;
    workspaceName?: string;
  };
  workspace?: Partial<Workspace>;
  products: Product[];
  categories: ProductCategory[];
  customUnits: CustomUnit[];
  paymentMethods: WorkspacePaymentMethod[];
  ingredients: Ingredient[];
  recipeItems: RecipeItem[];
  kitItems: KitItem[];
  ingredientPriceHistory: IngredientPriceHistoryEntry[];
  customers: Customer[];
  sales: Sale[];
  saleItems: SaleItem[];
  payments: Payment[];
  summary: {
    totalEntities: number;
    counts: Record<string, number>;
  };
  warnings: string[];
}

/**
 * Contexto compartilhado para parsers individuais de seção CSV.
 */
export interface CsvSectionParseContext {
  headers: string[];
  cells: string[];
  rowNum: number;
  result: ParsedWorkspaceBackup;
  warnings: string[];
}
