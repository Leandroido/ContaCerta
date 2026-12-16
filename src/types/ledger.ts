/**
 * Modelos de dados e contratos TypeScript do domínio ContaCerta.
 * Todas as estruturas refletem os documentos armazenados no Firestore
 * (coleções sob `/workspaces/{workspaceId}`) e são validadas em `src/utils/ledger.ts`.
 */

/** Unidades padrão de venda de produtos (permite extensão com códigos personalizados). */
export type ProductUnit = 'un' | 'kg' | 'g' | 'cx' | 'lt' | 'pct' | 'm' | 'par' | (string & {});

/** Unidades de medida aceitas em ingredientes e receitas (inclui mililitros). */
export type MeasureUnit = ProductUnit | 'ml';

/** Opção exibida em seletores de unidade na interface. */
export interface UnitOption {
  value: string;
  label: string;
}

/** Unidade personalizada cadastrada pela empresa no catálogo, com suporte opcional a fator de conversão. */
export interface CustomUnit {
  id: string;
  ownerId: string;
  code: string;
  label: string;
  /** Quantidade equivalente na unidade base (ex.: 12 quando 1 cx = 12 un). */
  conversionQuantity?: number;
  /** Sigla da unidade de destino da conversão (ex.: "un", "g", "ml"). */
  conversionBaseUnit?: MeasureUnit;
  createdAtMs: number;
  updatedAtMs: number;
}

/** Dados de entrada para criação ou edição de uma unidade personalizada. */
export interface CustomUnitInput {
  code: string;
  label?: string;
  /** Quantidade equivalente na unidade base (opcional). */
  conversionQuantity?: number;
  /** Sigla da unidade base de conversão (opcional). */
  conversionBaseUnit?: MeasureUnit;
}

/** Categoria de produto configurável no banco de dados da empresa. */
export interface ProductCategory {
  id: string;
  ownerId: string;
  name: string;
  createdAtMs: number;
  updatedAtMs: number;
}

/** Dados de entrada para criação ou renomeação de categoria de produto. */
export interface ProductCategoryInput {
  name: string;
}

/** Formas de pagamento padrão (permite extensão dinâmica com códigos armazenados no banco). */
export type PaymentMethod = 'dinheiro' | 'pix' | 'cartao' | 'transferencia' | 'outro' | (string & {});

/** Forma de pagamento configurável armazenada no banco de dados da empresa. */
export interface WorkspacePaymentMethod {
  id: string;
  ownerId: string;
  code: string;
  label: string;
  active: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

/** Dados de entrada para criação ou edição de forma de pagamento. */
export interface WorkspacePaymentMethodInput {
  code: string;
  label: string;
  active?: boolean;
}

/** Administrador Master cadastrado dinamicamente na coleção global de governança. */
export interface PlatformAdmin {
  id: string;
  ownerId: string;
  email: string;
  label: string;
  createdAtMs: number;
  updatedAtMs: number;
}

/** Dados de entrada para cadastro ou edição de administrador Master no banco. */
export interface PlatformAdminInput {
  email: string;
  label?: string;
}

/** Situação da venda no livro-razão (`open` = ativa, `cancelled` = cancelada sem impacto financeiro). */
export type SaleStatus = 'open' | 'cancelled';

/** Papéis de controle de acesso por empresa (RBAC). */
export type WorkspaceRole = 'admin' | 'operator' | 'viewer';

/** Regra de apuração do custo dos produtos agrupados dentro de um kit. */
export type KitPricingMode = 'sum' | 'average';

/** Empresa (workspace) que isola produtos, clientes, vendas e equipe. */
export interface Workspace {
  id: string;
  ownerId: string;
  name: string;
  pixKey?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

/** Integrante vinculado a uma empresa com seu respectivo nível de acesso. */
export interface WorkspaceMember {
  workspaceId: string;
  uid: string;
  email: string;
  displayName: string;
  role: WorkspaceRole;
  inviteId: string;
  joinedAtMs: number;
}

/** Convite enviado por e-mail Google para entrada de novo colaborador na empresa. */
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

/** Vínculo resumido do usuário autenticado com uma empresa para troca rápida de contexto. */
export interface UserMembership {
  workspaceId: string;
  workspaceName: string;
  role: WorkspaceRole;
  joinedAtMs: number;
}

/**
 * Produto ou kit comercializado pela empresa.
 * Valores monetários são armazenados sempre em centavos inteiros (`*Cents`) para evitar erros de ponto flutuante.
 */
export interface Product {
  id: string;
  ownerId: string;
  name: string;
  sku: string;
  category: string;
  unit: string;
  /** Preço de venda unitário em centavos. */
  unitPriceCents: number;
  /** Custo unitário em centavos (calculado por receita, por kit ou informado manualmente). */
  costPriceCents?: number;
  /** Rendimento do lote da receita em unidades do produto. */
  recipeYield?: number;
  /** Observações livres de preparo ou ficha técnica. */
  recipeNotes?: string;
  /** Indica se a ficha técnica/receita foi marcada como concluída. */
  recipeCompleted?: boolean;
  /** Indica se o item é um kit composto por outros produtos. */
  isKit?: boolean;
  /** Modo de cálculo do custo do kit (`sum` = soma, `average` = média proporcional). */
  kitPricingMode?: KitPricingMode;
  active: boolean;
  /** Controla se o produto aparece nas opções de seleção em Nova Venda. */
  showInSales?: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

/** Dados de entrada para cadastro ou atualização de produto. */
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

/** Insumo/ingrediente utilizado em receitas de produtos ou como custo adicional de kits. */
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

/** Dados de entrada para cadastro de ingrediente ou registro de nova compra de insumo. */
export interface IngredientInput {
  name: string;
  unit: MeasureUnit;
  packageQuantity: number;
  packagePriceCents: number;
  notes: string;
  recordedDate?: string;
}

/** Registro imutável de histórico de preço de compra de um ingrediente. */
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

/** Item vinculado à receita (ficha técnica) de um produto ou como insumo extra de um kit. */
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

/** Dados de entrada de uma linha de ingrediente na receita. */
export interface RecipeItemInput {
  ingredientId: string;
  quantity: number;
  unit: MeasureUnit;
}

/** Detalhamento de custo de uma linha de ingrediente da receita. */
export interface RecipeLineCostBreakdown {
  ingredientId: string;
  compatible: boolean;
  missingIngredient: boolean;
  exactCents: number;
  roundedCents: number;
}

/** Resumo consolidado do custo de uma receita técnica. */
export interface RecipeCostSummary {
  batchCostCents: number;
  unitCostCents: number;
  recipeYield: number;
  hasIncompatibleUnits: boolean;
  missingIngredientsCount: number;
  lines: RecipeLineCostBreakdown[];
}

/** Componente (produto filho) pertencente à composição de um kit. */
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

/** Dados de entrada de um produto componente ao salvar um kit. */
export interface KitItemInput {
  componentProductId: string;
  quantity: number;
}

/** Cliente cadastrado na empresa para controle de vendas a prazo e recebimentos. */
export interface Customer {
  id: string;
  ownerId: string;
  name: string;
  phone: string;
  document: string;
  address: string;
  notes: string;
  /** Limite de crédito em centavos (0 indica sem limite configurado). */
  creditLimitCents: number;
  /** Data ISO (YYYY-MM-DD) do último contato de cobrança registrado. */
  lastContactDate?: string;
  /** Nota resumida do último contato de cobrança realizado. */
  lastContactNote?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

/** Dados de entrada para criação ou edição de cliente. */
export interface CustomerInput {
  name: string;
  phone: string;
  document: string;
  address: string;
  notes: string;
  creditLimitCents: number;
}

/** Cabeçalho de uma venda registrada no livro-razão. */
export interface Sale {
  id: string;
  ownerId: string;
  customerId: string;
  customerNameSnapshot: string;
  saleDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  discountCents?: number;
  /** Custo total apurado no momento da venda para preservar o lucro histórico. */
  costTotalCents?: number;
  totalCents: number;
  itemCount: number;
  status: SaleStatus;
  notes: string;
  createdAtMs: number;
  updatedAtMs: number;
}

/** Item individual pertencente a uma venda (preserva snapshot de preço, unidade e custo histórico). */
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

/** Rascunho de linha de produto antes do envio de uma venda. */
export interface SaleLineDraft {
  productId: string;
  productNameSnapshot: string;
  unitSnapshot: string;
  quantity: number;
  unitPriceCents: number;
  unitCostCents?: number;
}

/** Payload completo para registro ou edição de venda (com opção de baixa automática à vista). */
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

/** Pagamento recebido de cliente e abatido do saldo devedor geral (FIFO por vencimento). */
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

/** Dados de entrada para registro de novo recebimento. */
export interface PaymentInput {
  customerId: string;
  amountCents: number;
  paymentDate: string;
  method: PaymentMethod;
  notes: string;
}

/** Classificação consolidada da situação financeira de um cliente. */
export type CustomerDebtStatus = 'quitado' | 'em_dia' | 'em_atraso' | 'credito';

/** Resumo financeiro calculado em tempo real para um cliente. */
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

/** Lançamento cronológico (débito ou crédito) exibido no extrato do cliente. */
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

/** Extrato completo consolidado para visualização, impressão ou envio ao cliente. */
export interface CustomerStatement {
  summary: CustomerBalanceSummary;
  sales: Array<Sale & { items: SaleItem[]; isOverdue: boolean; unpaidPortionCents: number }>;
  saleItems: SaleItem[];
  payments: Payment[];
  ledgerEntries: StatementLedgerEntry[];
  generatedAtIso: string;
}

/** Origem de um evento registrado no log de diagnóstico do sistema. */
export type AppErrorSource = 'firestore' | 'runtime' | 'promise' | 'boundary' | 'action';

/** Entrada de erro armazenada localmente e sincronizada na nuvem para auditoria técnica. */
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

