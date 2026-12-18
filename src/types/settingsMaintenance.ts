import type { ParsedWorkspaceBackup } from '@/src/utils/databaseRestore';
import type {
  AppErrorLogEntry,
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

export interface UseSettingsBackupOptions {
  activeWorkspace: Workspace | null;
  products: Product[];
  categories: ProductCategory[];
  customUnits: CustomUnit[];
  paymentMethods: WorkspacePaymentMethod[];
  ingredients: Ingredient[];
  ingredientPriceHistory: IngredientPriceHistoryEntry[];
  recipeItems: RecipeItem[];
  kitItems: KitItem[];
  customers: Customer[];
  sales: Sale[];
  saleItems: SaleItem[];
  payments: Payment[];
  onLoadIngredientPriceHistory?: (ingredientId?: string) => Promise<void>;
  onImportWorkspaceBackup?: (
    backup: ParsedWorkspaceBackup,
    mode: 'skip_existing' | 'update_existing'
  ) => Promise<{ importedCount: number; updatedCount: number; skippedCount: number }>;
}

export interface UseSettingsErrorLogsOptions {
  activeWorkspace: Workspace | null;
  canManageCloudLogs: boolean;
  cloudErrorLogs: AppErrorLogEntry[];
  onClearCloudErrorLogs?: () => Promise<void>;
}

/** Opções combinadas do hook de manutenção (backups e logs de diagnóstico). */
export interface UseSettingsMaintenanceOptions
  extends UseSettingsBackupOptions,
    UseSettingsErrorLogsOptions {}
