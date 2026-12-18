/**
 * Contratos de entrada e estado persistido da página de Configurações.
 */
import type { ParsedWorkspaceBackup } from '@/src/utils/databaseRestore';
import type { IngredientHistoryChartMode } from '@/src/utils/ingredientAnalytics';
import type {
  AppErrorLogEntry,
  Customer,
  CustomUnit,
  CustomUnitInput,
  Ingredient,
  IngredientPriceHistoryEntry,
  KitItem,
  Payment,
  Product,
  ProductCategory,
  ProductCategoryInput,
  RecipeItem,
  Sale,
  SaleItem,
  Workspace,
  WorkspacePaymentMethod,
  WorkspacePaymentMethodInput,
  WorkspaceRole,
} from '@/src/types/ledger';

/** Dependências e callbacks exigidos pelo hook `useSettingsManager`. */
export interface UseSettingsManagerOptions {
  isMaster: boolean;
  activeWorkspace: Workspace | null;
  activeRole: WorkspaceRole;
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
  cloudErrorLogs: AppErrorLogEntry[];
  onUpdateWorkspaceLogo: (dataUrl: string | null) => Promise<void>;
  onCreateCategory?: (input: ProductCategoryInput) => Promise<ProductCategory>;
  onUpdateCategory?: (categoryId: string, input: ProductCategoryInput) => Promise<void>;
  onDeleteCategory?: (categoryId: string) => Promise<void>;
  onCreateCustomUnit?: (input: CustomUnitInput) => Promise<CustomUnit>;
  onUpdateCustomUnit?: (unitId: string, input: CustomUnitInput) => Promise<void>;
  onDeleteCustomUnit?: (unitId: string) => Promise<void>;
  onCreatePaymentMethod?: (input: WorkspacePaymentMethodInput) => Promise<WorkspacePaymentMethod>;
  onUpdatePaymentMethod?: (methodId: string, input: WorkspacePaymentMethodInput) => Promise<void>;
  onDeletePaymentMethod?: (methodId: string) => Promise<void>;
  onInitializeDefaultCatalogs?: () => Promise<unknown>;
  onCreateWorkspace: (name: string, pixKey?: string) => Promise<string>;
  onDeleteWorkspace: (workspaceId: string) => Promise<void>;
  onUpdateWorkspaceDetails: (name: string, pixKey: string) => Promise<void>;
  onClearCloudErrorLogs?: () => Promise<void>;
  onLoadIngredientPriceHistory?: (ingredientId?: string) => Promise<void>;
  onImportWorkspaceBackup?: (
    backup: ParsedWorkspaceBackup,
    mode: 'skip_existing' | 'update_existing'
  ) => Promise<{ importedCount: number; updatedCount: number; skippedCount: number }>;
}

/** Rascunho de formulários preservado em `sessionStorage` ao ocultar a aba. */
export interface PersistedSettingsState {
  newCompanyName: string;
  newCompanyPixKey: string;
  companyName: string;
  companyPixKey: string;
  catalogTab: 'categories' | 'units' | 'paymentMethods';
  newCategoryName: string;
  editingCategoryId: string | null;
  editCategoryName: string;
  newUnitCode: string;
  newUnitLabel: string;
  newUnitConvQty: string;
  newUnitConvBase: string;
  editingUnitId: string | null;
  editUnitCode: string;
  editUnitLabel: string;
  editUnitConvQty: string;
  editUnitConvBase: string;
  newPmLabel: string;
  newPmCode: string;
  newPmActive: boolean;
  editingPmId: string | null;
  editPmLabel: string;
  editPmCode: string;
  editPmActive: boolean;
}

export type { IngredientHistoryChartMode };
