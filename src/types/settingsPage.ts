/**
 * Contrato de propriedades da página de Configurações do ContaCerta.
 */
import type { ParsedWorkspaceBackup } from '@/src/utils/databaseRestore';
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
  UserMembership,
  Workspace,
  WorkspacePaymentMethod,
  WorkspacePaymentMethodInput,
  WorkspaceRole,
} from '@/src/types/ledger';

/** Propriedades aceitas por `SettingsPage`. */
export interface SettingsPageProps {
  currentUserEmail?: string;
  isMaster: boolean;
  activeWorkspace: Workspace | null;
  workspaceLogo: string | null;
  logoSaving: boolean;
  onUpdateWorkspaceLogo: (dataUrl: string | null) => Promise<void>;
  activeRole: WorkspaceRole;
  memberships: UserMembership[];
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
  syncingHistory: boolean;
  hasLargeHistory: boolean;
  onRefreshHistory: () => Promise<void>;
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
  onSelectWorkspace: (workspaceId: string) => void;
  onCreateWorkspace: (name: string, pixKey?: string) => Promise<string>;
  onDeleteWorkspace: (workspaceId: string) => Promise<void>;
  onUpdateWorkspaceDetails: (name: string, pixKey: string) => Promise<void>;
  cloudErrorLogs?: AppErrorLogEntry[];
  onClearCloudErrorLogs?: () => Promise<void>;
  hasTruncatedHistory?: boolean;
  loadingOlderHistory?: boolean;
  onLoadOlderHistory?: () => Promise<void>;
  onLoadIngredientPriceHistory?: (ingredientId?: string) => Promise<void>;
  onImportWorkspaceBackup?: (
    backup: ParsedWorkspaceBackup,
    mode: 'skip_existing' | 'update_existing'
  ) => Promise<{ importedCount: number; updatedCount: number; skippedCount: number }>;
}
