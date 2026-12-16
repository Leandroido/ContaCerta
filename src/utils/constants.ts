import type { KitPricingMode, MeasureUnit, PaymentMethod, UnitOption, WorkspaceRole } from '@/src/types/ledger';

/**
 * Validation constants synchronized with firebase-blueprint.json and firestore.rules.
 */
export const BLUEPRINT_LIMITS = {
  ID_MAX: 128,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  ISO_DATE_PATTERN: /^\d{4}-\d{2}-\d{2}$/,
  WORKSPACE_NAME_MAX: 120,
  WORKSPACE_PIX_KEY_MAX: 140,
  EMAIL_MAX: 160,
  PRODUCT_NAME_MAX: 120,
  PRODUCT_SKU_MAX: 40,
  PRODUCT_CATEGORY_MAX: 60,
  PRODUCT_UNIT_MAX: 20,
  PRODUCT_RECIPE_NOTES_MAX: 500,
  UNIT_PRICE_CENTS_MAX: 100_000_000,
  INGREDIENT_NAME_MAX: 120,
  INGREDIENT_NOTES_MAX: 300,
  INGREDIENT_QTY_MAX: 100_000,
  UNIT_CONVERSION_QTY_MAX: 100_000,
  RECIPE_MAX_ITEMS: 80,
  KIT_MAX_ITEMS: 50,
  CUSTOMER_NAME_MAX: 120,
  CUSTOMER_PHONE_MAX: 30,
  CUSTOMER_DOCUMENT_MAX: 25,
  CUSTOMER_ADDRESS_MAX: 200,
  CUSTOMER_NOTES_MAX: 400,
  CUSTOMER_CONTACT_NOTE_MAX: 200,
  CREDIT_LIMIT_CENTS_MAX: 1_000_000_000,
  SALE_NOTES_MAX: 300,
  SALE_MAX_ITEMS: 100,
  SALE_TOTAL_CENTS_MAX: 1_000_000_000,
  SALE_QTY_MAX: 100_000,
  PAYMENT_AMOUNT_CENTS_MAX: 1_000_000_000,
  PAYMENT_METHOD_CODE_MAX: 40,
  PAYMENT_METHOD_LABEL_MAX: 60,
  PAYMENT_METHOD_CODE_PATTERN: /^[a-z0-9_-]+$/,
  PAYMENT_NOTES_MAX: 300,
  PLATFORM_ADMIN_LABEL_MAX: 120,
  WORKSPACE_LOGO_MAX: 200_000,
} as const;

/** E-mail bootstrap de contingência do administrador Master caso não haja variável de ambiente ou lista carregada. */
export const MASTER_USER_EMAIL = 'leandrocarvalhojulio@gmail.com';

export const WORKSPACE_ROLE_LABELS: Record<WorkspaceRole, string> = {
  admin: 'Administrador',
  operator: 'Operador',
  viewer: 'Visualizador',
};

export function canEditWorkspaceData(role: WorkspaceRole): boolean {
  return role === 'admin' || role === 'operator';
}

export function isAdminRole(role: WorkspaceRole): boolean {
  return role === 'admin';
}

/** Rótulos de contingência para códigos padrão de pagamento caso a empresa ainda não tenha migrado para o banco. */
export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  dinheiro: 'Dinheiro',
  pix: 'Pix',
  cartao: 'Cartão',
  transferencia: 'Transferência',
  outro: 'Outro',
};

/** Formas de pagamento padrão semeadas na criação da empresa ou via importação manual. */
export const DEFAULT_PAYMENT_METHODS: ReadonlyArray<{ code: PaymentMethod; label: string; active: boolean }> = [
  { code: 'dinheiro', label: 'Dinheiro', active: true },
  { code: 'pix', label: 'Pix', active: true },
  { code: 'cartao', label: 'Cartão', active: true },
  { code: 'transferencia', label: 'Transferência', active: true },
  { code: 'outro', label: 'Outro', active: true },
];

export const VALID_PAYMENT_METHODS: readonly PaymentMethod[] = DEFAULT_PAYMENT_METHODS.map((m) => m.code);

/** Categorias iniciais sugeridas para novas empresas no momento da criação no banco. */
export const DEFAULT_CATEGORY_NAMES: readonly string[] = ['Geral', 'Kits'];

/** Unidades de medida básicas semeadas no banco na criação da empresa ou via importação manual. */
export const DEFAULT_BASIC_UNITS: ReadonlyArray<{ code: string; label: string }> = [
  { code: 'un', label: 'Unidade' },
  { code: 'kit', label: 'Kit' },
  { code: 'kg', label: 'Quilograma' },
  { code: 'g', label: 'Grama' },
  { code: 'ml', label: 'Mililitro' },
  { code: 'lt', label: 'Litro' },
  { code: 'cx', label: 'Caixa' },
  { code: 'pct', label: 'Pacote' },
  { code: 'm', label: 'Metro' },
  { code: 'par', label: 'Par' },
];

export const DEFAULT_BASIC_UNIT_ORDER = new Map<string, number>(
  DEFAULT_BASIC_UNITS.map((u, idx) => [u.code.toLowerCase(), idx])
);

/** Unidades de produto padrão usadas como contingência caso o catálogo ainda não tenha sido importado para o banco. */
export const PRODUCT_UNITS: ReadonlyArray<UnitOption> = [
  { value: 'un', label: 'Unidade (un)' },
  { value: 'kit', label: 'Kit (kit)' },
  { value: 'kg', label: 'Quilograma (kg)' },
  { value: 'g', label: 'Grama (g)' },
  { value: 'cx', label: 'Caixa (cx)' },
  { value: 'pct', label: 'Pacote (pct)' },
  { value: 'lt', label: 'Litro (lt)' },
  { value: 'm', label: 'Metro (m)' },
  { value: 'par', label: 'Par (par)' },
];

export const KIT_PRICING_MODE_LABELS: Record<KitPricingMode, string> = {
  sum: 'Soma dos custos',
  average: 'Média dos custos',
};

export function isValidKitPricingMode(mode: unknown): mode is KitPricingMode {
  return mode === 'sum' || mode === 'average';
}

/** Unidades de medida de insumos padrão usadas como contingência antes da importação para o banco. */
export const MEASURE_UNITS: ReadonlyArray<UnitOption> = [
  { value: 'g', label: 'Grama (g)' },
  { value: 'kg', label: 'Quilograma (kg)' },
  { value: 'ml', label: 'Mililitro (ml)' },
  { value: 'lt', label: 'Litro (lt)' },
  { value: 'un', label: 'Unidade (un)' },
  { value: 'pct', label: 'Pacote (pct)' },
  { value: 'cx', label: 'Caixa (cx)' },
  { value: 'm', label: 'Metro (m)' },
  { value: 'par', label: 'Par (par)' },
];

export const VALID_MEASURE_UNITS: readonly MeasureUnit[] = MEASURE_UNITS.map((u) => u.value);
