export type ProductUnit = 'un' | 'kg' | 'g' | 'cx' | 'lt' | 'pct' | 'm' | 'par' | (string & {});

export type MeasureUnit = ProductUnit | 'ml';

export interface UnitOption {
  value: string;
  label: string;
}

export interface CustomUnit {
  id: string;
  ownerId: string;
  code: string;
  label: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface CustomUnitInput {
  code: string;
  label?: string;
}

export type PaymentMethod = 'dinheiro' | 'pix' | 'cartao' | 'transferencia' | 'outro';

export type SaleStatus = 'open' | 'cancelled';

export type WorkspaceRole = 'admin' | 'operator' | 'viewer';

export type KitPricingMode = 'sum' | 'average';

export interface Workspace {
  id: string;
  ownerId: string;
  name: string;
  pixKey?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface WorkspaceMember {
  workspaceId: string;
  uid: string;
  email: string;
  displayName: string;
  role: WorkspaceRole;
  inviteId: string;
  joinedAtMs: number;
}

export interface WorkspaceInvite {
  id: string;
  workspaceId: string;
  workspaceName: string;
  invitedEmail: string;
  role: Exclude<WorkspaceRole, 'admin'>;
  invitedByUid: string;
  invitedByEmail: string;
  status: 'pending' | 'accepted';
  createdAtMs: number;
}

export interface UserMembership {
  workspaceId: string;
  workspaceName: string;
  role: WorkspaceRole;
  joinedAtMs: number;
}

export interface Product {
  id: string;
  ownerId: string;
  name: string;
  sku: string;
  category: string;
  unit: string;
  unitPriceCents: number;
  costPriceCents?: number;
  recipeYield?: number;
  recipeNotes?: string;
  recipeCompleted?: boolean;
  isKit?: boolean;
  kitPricingMode?: KitPricingMode;
  active: boolean;
  showInSales?: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ProductInput {
  name: string;
  sku: string;
  category: string;
  unit: string;
  unitPriceCents: number;
  costPriceCents?: number;
  recipeYield?: number;
  recipeNotes?: string;
  recipeCompleted?: boolean;
  isKit?: boolean;
  kitPricingMode?: KitPricingMode;
  active: boolean;
  showInSales?: boolean;
}

export interface Ingredient {
  id: string;
  ownerId: string;
  name: string;
  unit: MeasureUnit;
  packageQuantity: number;
  packagePriceCents: number;
  notes: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface IngredientInput {
  name: string;
  unit: MeasureUnit;
  packageQuantity: number;
  packagePriceCents: number;
  notes: string;
  recordedDate?: string;
}

export interface IngredientPriceHistoryEntry {
  id: string;
  ownerId: string;
  ingredientId: string;
  ingredientNameSnapshot: string;
  unit: MeasureUnit;
  packageQuantity: number;
  packagePriceCents: number;
  recordedDate: string; // YYYY-MM-DD
  notes: string;
  createdAtMs: number;
}

export interface RecipeItem {
  id: string;
  ownerId: string;
  productId: string;
  ingredientId: string;
  ingredientNameSnapshot: string;
  quantity: number;
  unit: MeasureUnit;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface RecipeItemInput {
  ingredientId: string;
  quantity: number;
  unit: MeasureUnit;
}

export interface KitItem {
  id: string;
  ownerId: string;
  kitProductId: string;
  componentProductId: string;
  componentProductNameSnapshot: string;
  componentUnitSnapshot: string;
  quantity: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface KitItemInput {
  componentProductId: string;
  quantity: number;
}

export interface Customer {
  id: string;
  ownerId: string;
  name: string;
  phone: string;
  document: string;
  address: string;
  notes: string;
  creditLimitCents: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface CustomerInput {
  name: string;
  phone: string;
  document: string;
  address: string;
  notes: string;
  creditLimitCents: number;
}

export interface Sale {
  id: string;
  ownerId: string;
  customerId: string;
  customerNameSnapshot: string;
  saleDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  discountCents?: number;
  costTotalCents?: number;
  totalCents: number;
  itemCount: number;
  status: SaleStatus;
  notes: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface SaleItem {
  id: string;
  ownerId: string;
  saleId: string;
  customerId: string;
  productId: string;
  productNameSnapshot: string;
  unitSnapshot: string;
  quantity: number;
  unitPriceCents: number;
  subtotalCents: number;
  unitCostCents?: number;
  costSubtotalCents?: number;
  saleDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  createdAtMs: number;
}

export interface SaleLineDraft {
  productId: string;
  productNameSnapshot: string;
  unitSnapshot: string;
  quantity: number;
  unitPriceCents: number;
  unitCostCents?: number;
}

export interface SaleInput {
  customerId: string;
  saleDate: string;
  dueDate: string;
  discountCents?: number;
  notes: string;
  items: SaleLineDraft[];
  cashPayment?: {
    method: PaymentMethod;
  };
}

export interface Payment {
  id: string;
  ownerId: string;
  customerId: string;
  amountCents: number;
  paymentDate: string; // YYYY-MM-DD
  method: PaymentMethod;
  notes: string;
  createdAtMs: number;
}

export interface PaymentInput {
  customerId: string;
  amountCents: number;
  paymentDate: string;
  method: PaymentMethod;
  notes: string;
}

export type CustomerDebtStatus = 'quitado' | 'em_dia' | 'em_atraso' | 'credito';

export interface CustomerBalanceSummary {
  customer: Customer;
  totalPurchasedCents: number;
  totalPaidCents: number;
  balanceDueCents: number;
  overdueCents: number;
  openSalesCount: number;
  itemsCount: number;
  lastSaleDate: string | null;
  lastPaymentDate: string | null;
  nextDueDate: string | null;
  status: CustomerDebtStatus;
  creditLimitExceeded: boolean;
}

export interface StatementLedgerEntry {
  id: string;
  date: string;
  kind: 'sale' | 'payment';
  referenceId: string;
  description: string;
  details: string;
  dueDate?: string;
  debitCents: number;
  creditCents: number;
  runningBalanceCents: number;
}

export interface CustomerStatement {
  summary: CustomerBalanceSummary;
  sales: Array<Sale & { items: SaleItem[]; isOverdue: boolean; unpaidPortionCents: number }>;
  saleItems: SaleItem[];
  payments: Payment[];
  ledgerEntries: StatementLedgerEntry[];
  generatedAtIso: string;
}

export type AppErrorSource = 'firestore' | 'runtime' | 'promise' | 'boundary' | 'action';

export interface AppErrorLogEntry {
  id: string;
  workspaceId: string | null;
  ownerId: string;
  userEmail: string;
  source: AppErrorSource;
  operation: string;
  path: string;
  message: string;
  details: string;
  buildId: string;
  createdAtMs: number;
  origin: 'local' | 'cloud';
}

