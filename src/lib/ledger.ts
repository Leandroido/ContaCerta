import type {
  CustomUnit,
  CustomUnitInput,
  Customer,
  CustomerBalanceSummary,
  CustomerDebtStatus,
  CustomerInput,
  CustomerStatement,
  Ingredient,
  IngredientInput,
  KitItem,
  KitItemInput,
  KitPricingMode,
  MeasureUnit,
  Payment,
  PaymentInput,
  PaymentMethod,
  PlatformAdmin,
  PlatformAdminInput,
  Product,
  ProductCategory,
  ProductCategoryInput,
  ProductInput,
  RecipeItemInput,
  Sale,
  SaleInput,
  SaleItem,
  StatementLedgerEntry,
  UnitOption,
  WorkspacePaymentMethod,
  WorkspacePaymentMethodInput,
  WorkspaceRole,
} from '@/src/types/ledger';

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
  RECIPE_MAX_ITEMS: 80,
  KIT_MAX_ITEMS: 50,
  CUSTOMER_NAME_MAX: 120,
  CUSTOMER_PHONE_MAX: 30,
  CUSTOMER_DOCUMENT_MAX: 25,
  CUSTOMER_ADDRESS_MAX: 200,
  CUSTOMER_NOTES_MAX: 400,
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

function readConfiguredMasterEmail(): string {
  try {
    const env = (import.meta as unknown as { env?: Record<string, unknown> })?.env;
    const raw = typeof env?.VITE_MASTER_USER_EMAIL === 'string' ? env.VITE_MASTER_USER_EMAIL : '';
    return raw.trim().toLowerCase();
  } catch {
    return '';
  }
}

/** Verifica se o e-mail informado pertence ao Master configurado por ambiente, bootstrap ou banco de dados. */
export function isMasterEmail(
  email: string | null | undefined,
  extraMasterEmails: ReadonlyArray<string> = []
): boolean {
  const normalized = (email ?? '').trim().toLowerCase();
  if (!normalized) return false;
  const configured = readConfiguredMasterEmail();
  if (normalized === (configured || MASTER_USER_EMAIL) || normalized === MASTER_USER_EMAIL) {
    return true;
  }
  return extraMasterEmails.some((item) => item.trim().toLowerCase() === normalized);
}

/** Valida e sanitiza o cadastro de um administrador Master armazenado na coleção global. */
export function validatePlatformAdminInput(
  input: PlatformAdminInput,
  existingAdmins: ReadonlyArray<PlatformAdmin> = [],
  ignoreAdminId?: string
): { valid: boolean; errors: string[]; sanitized: { email: string; label: string } } {
  const errors: string[] = [];
  const emailCheck = validateInviteEmail(input.email ?? '');
  const label = (input.label ?? '').trim().slice(0, BLUEPRINT_LIMITS.PLATFORM_ADMIN_LABEL_MAX);

  if (!emailCheck.valid) {
    errors.push(emailCheck.error ?? 'Informe um e-mail válido.');
  } else {
    const duplicated = existingAdmins.some(
      (admin) => admin.id !== ignoreAdminId && admin.email.trim().toLowerCase() === emailCheck.normalized
    );
    if (duplicated) {
      errors.push(`O e-mail "${emailCheck.normalized}" já está cadastrado como administrador Master.`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: { email: emailCheck.normalized, label },
  };
}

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

export function validateInviteEmail(rawEmail: string): { valid: boolean; normalized: string; error?: string } {
  const normalized = rawEmail.trim().toLowerCase();
  if (!normalized || normalized.length > BLUEPRINT_LIMITS.EMAIL_MAX) {
    return { valid: false, normalized, error: 'Informe um e-mail válido.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    return { valid: false, normalized, error: 'Formato de e-mail inválido.' };
  }
  return { valid: true, normalized };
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

const DEFAULT_BASIC_UNIT_ORDER = new Map<string, number>(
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

const UNIT_CONVERSION_FAMILY: Record<string, { family: string; factorToBase: number }> = {
  g: { family: 'mass', factorToBase: 1 },
  kg: { family: 'mass', factorToBase: 1000 },
  ml: { family: 'volume', factorToBase: 1 },
  lt: { family: 'volume', factorToBase: 1000 },
  un: { family: 'un', factorToBase: 1 },
  pct: { family: 'pct', factorToBase: 1 },
  cx: { family: 'cx', factorToBase: 1 },
  m: { family: 'm', factorToBase: 1 },
  par: { family: 'par', factorToBase: 1 },
};

export function normalizeCustomUnitCode(raw: string): string {
  return raw.trim().replace(/\s+/g, '').toLowerCase().slice(0, BLUEPRINT_LIMITS.PRODUCT_UNIT_MAX);
}

/** Indica se a empresa já possui unidades básicas cadastradas na coleção `/customUnits` do banco. */
export function hasWorkspaceBasicUnitsInDb(customUnits: ReadonlyArray<Pick<CustomUnit, 'code'>> = []): boolean {
  return customUnits.some((u) => DEFAULT_BASIC_UNIT_ORDER.has(u.code.trim().toLowerCase()));
}

/** Valida uma unidade de medida (básica ou personalizada) no banco, aceitando edição via `ignoreUnitId`. */
export function validateCustomUnitInput(
  input: CustomUnitInput,
  existingCustomUnits: CustomUnit[] = [],
  ignoreUnitId?: string
): { valid: boolean; errors: string[]; sanitized: { code: string; label: string } } {
  const errors: string[] = [];
  const code = normalizeCustomUnitCode(input.code ?? '');
  const rawLabel = (input.label ?? '').trim().slice(0, 40);
  const label = rawLabel || code;

  if (!code || !/^\S+$/.test(code)) {
    errors.push('Informe a sigla da unidade (sem espaços, ex.: un, kg, dz, bdj).');
  } else if (code.length > BLUEPRINT_LIMITS.PRODUCT_UNIT_MAX) {
    errors.push(`A sigla deve ter no máximo ${BLUEPRINT_LIMITS.PRODUCT_UNIT_MAX} caracteres.`);
  }

  const customExists = existingCustomUnits.some(
    (u) => u.id !== ignoreUnitId && u.code.trim().toLowerCase() === code
  );

  if (code && customExists) {
    errors.push(`A unidade "${code}" já está cadastrada no banco.`);
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: { code, label },
  };
}

/**
 * Monta as opções de unidade para seletores de produtos e ingredientes.
 * Quando as unidades básicas já estão cadastradas no banco, utiliza exclusivamente o catálogo
 * do Firestore (refletindo edições e exclusões); caso contrário, mescla com o fallback padrão.
 */
export function mergeUnitOptions(
  builtInUnits: ReadonlyArray<UnitOption>,
  customUnits: CustomUnit[] = []
): UnitOption[] {
  if (hasWorkspaceBasicUnitsInDb(customUnits)) {
    const seen = new Set<string>();
    const sorted = [...customUnits].sort((a, b) => {
      const orderA = DEFAULT_BASIC_UNIT_ORDER.get(a.code.trim().toLowerCase());
      const orderB = DEFAULT_BASIC_UNIT_ORDER.get(b.code.trim().toLowerCase());
      if (orderA !== undefined && orderB !== undefined) return orderA - orderB;
      if (orderA !== undefined) return -1;
      if (orderB !== undefined) return 1;
      return a.label.localeCompare(b.label, 'pt-BR', { sensitivity: 'base' });
    });

    const dbOptions: UnitOption[] = [];
    for (const unit of sorted) {
      const code = unit.code.trim();
      const key = code.toLowerCase();
      if (!code || seen.has(key)) continue;
      seen.add(key);
      const labelText = unit.label.trim();
      dbOptions.push({
        value: code,
        label: labelText && labelText.toLowerCase() !== key ? `${labelText} (${code})` : code,
      });
    }
    return dbOptions;
  }

  const options: UnitOption[] = [...builtInUnits];
  const seen = new Set(options.map((o) => o.value.toLowerCase()));
  for (const unit of customUnits) {
    const code = unit.code.trim();
    const key = code.toLowerCase();
    if (!code || seen.has(key)) continue;
    seen.add(key);
    const labelText = unit.label.trim();
    options.push({
      value: code,
      label: labelText && labelText.toLowerCase() !== key ? `${labelText} (${code})` : code,
    });
  }
  return options;
}

/** Valida criação ou renomeação de categoria armazenada na coleção `/categories`. */
export function validateCategoryInput(
  input: ProductCategoryInput,
  existingCategories: ReadonlyArray<ProductCategory> = [],
  ignoreCategoryId?: string
): { valid: boolean; errors: string[]; sanitized: { name: string } } {
  const errors: string[] = [];
  const name = (input.name ?? '').trim().slice(0, BLUEPRINT_LIMITS.PRODUCT_CATEGORY_MAX);

  if (!name) {
    errors.push('Informe o nome da categoria.');
  } else {
    const duplicated = existingCategories.some(
      (cat) => cat.id !== ignoreCategoryId && cat.name.trim().toLowerCase() === name.toLowerCase()
    );
    if (duplicated) {
      errors.push(`A categoria "${name}" já existe.`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: { name },
  };
}

/** Coleta categorias únicas a partir dos produtos cadastrados e das categorias gravadas no banco. */
export function collectProductCategories(
  products: ReadonlyArray<Pick<Product, 'category'>>,
  extraCategories: ReadonlyArray<string | Pick<ProductCategory, 'name'>> = []
): string[] {
  const set = new Set<string>();
  for (const p of products) {
    const trimmed = p.category.trim();
    if (trimmed) set.add(trimmed);
  }
  for (const extra of extraCategories) {
    const raw = typeof extra === 'string' ? extra : extra.name;
    const trimmed = raw.trim();
    if (trimmed) set.add(trimmed);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

/** Normaliza um nome ou sigla livre para um código seguro de forma de pagamento (ex.: `vale_refeicao`). */
export function normalizePaymentMethodCode(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[\s./]+/g, '_')
    .replace(/[^a-z0-9_-]/g, '')
    .replace(/^[_-]+|[_-]+$/g, '')
    .slice(0, BLUEPRINT_LIMITS.PAYMENT_METHOD_CODE_MAX);
}

/** Verifica se o código de forma de pagamento atende ao contrato do Firestore. */
export function isValidPaymentMethodCode(code: string): boolean {
  if (typeof code !== 'string') return false;
  const trimmed = code.trim();
  return (
    trimmed.length >= 1 &&
    trimmed.length <= BLUEPRINT_LIMITS.PAYMENT_METHOD_CODE_MAX &&
    BLUEPRINT_LIMITS.PAYMENT_METHOD_CODE_PATTERN.test(trimmed)
  );
}

/** Valida cadastro ou edição de uma forma de pagamento dinâmica no banco da empresa. */
export function validatePaymentMethodInput(
  input: WorkspacePaymentMethodInput,
  existingMethods: ReadonlyArray<WorkspacePaymentMethod> = [],
  ignoreMethodId?: string
): { valid: boolean; errors: string[]; sanitized: { code: string; label: string; active: boolean } } {
  const errors: string[] = [];
  const label = (input.label ?? '').trim().slice(0, BLUEPRINT_LIMITS.PAYMENT_METHOD_LABEL_MAX);
  const rawCode = (input.code ?? '').trim() || label;
  const code = normalizePaymentMethodCode(rawCode);
  const active = input.active !== false;

  if (!label) {
    errors.push('Informe o nome da forma de pagamento (ex.: Pix, Cartão de Crédito).');
  }
  if (!isValidPaymentMethodCode(code)) {
    errors.push('Informe um código válido usando letras minúsculas, números, _ ou -.');
  }
  if (
    code &&
    existingMethods.some((m) => m.id !== ignoreMethodId && m.code.trim().toLowerCase() === code)
  ) {
    errors.push(`Já existe uma forma de pagamento com o código "${code}".`);
  }
  if (
    label &&
    existingMethods.some((m) => m.id !== ignoreMethodId && m.label.trim().toLowerCase() === label.toLowerCase())
  ) {
    errors.push(`A forma de pagamento "${label}" já está cadastrada.`);
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: { code, label, active },
  };
}

/** Mescla formas de pagamento do banco com contingência padrão caso o catálogo ainda não tenha sido importado. */
export function mergePaymentMethodOptions(
  dbMethods: ReadonlyArray<WorkspacePaymentMethod> = [],
  includeInactive: boolean = false
): Array<{ code: PaymentMethod; label: string; active: boolean }> {
  if (dbMethods.length > 0) {
    return dbMethods
      .filter((m) => includeInactive || m.active)
      .map((m) => ({
        code: m.code,
        label: m.label,
        active: m.active,
      }))
      .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
  }
  return DEFAULT_PAYMENT_METHODS.map((m) => ({ ...m }));
}

/** Resolve o rótulo amigável de uma forma de pagamento priorizando os registros editáveis do banco. */
export function getPaymentMethodLabel(
  code: string,
  dbMethods: ReadonlyArray<Pick<WorkspacePaymentMethod, 'code' | 'label'>> = []
): string {
  const normalized = (code ?? '').trim().toLowerCase();
  if (!normalized) return 'Outro';
  const fromDb = dbMethods.find((m) => m.code.trim().toLowerCase() === normalized);
  if (fromDb && fromDb.label.trim()) {
    return fromDb.label.trim();
  }
  return PAYMENT_METHOD_LABELS[normalized] ?? code;
}

export function isValidMeasureUnit(unit: string): unit is MeasureUnit {
  if (typeof unit !== 'string') return false;
  const trimmed = unit.trim();
  return trimmed.length >= 1 && trimmed.length <= BLUEPRINT_LIMITS.PRODUCT_UNIT_MAX && /^\S+$/.test(trimmed);
}

function getUnitMeta(unit: string): { family: string; factorToBase: number } | null {
  if (!isValidMeasureUnit(unit)) return null;
  const normalized = unit.trim().toLowerCase();
  return UNIT_CONVERSION_FAMILY[normalized] ?? { family: `custom:${normalized}`, factorToBase: 1 };
}

export function getCompatibleUnits(unit: MeasureUnit): MeasureUnit[] {
  const meta = getUnitMeta(unit);
  if (!meta) return [unit];
  if (meta.family === 'mass') return ['g', 'kg'];
  if (meta.family === 'volume') return ['ml', 'lt'];
  if (UNIT_CONVERSION_FAMILY[unit.trim().toLowerCase()]) {
    return VALID_MEASURE_UNITS.filter(
      (candidate) => UNIT_CONVERSION_FAMILY[candidate]?.family === meta.family
    );
  }
  return [unit];
}

export function areUnitsCompatible(unitA: string, unitB: string): boolean {
  const metaA = getUnitMeta(unitA);
  const metaB = getUnitMeta(unitB);
  if (!metaA || !metaB) return false;
  return metaA.family === metaB.family;
}

export function convertQuantityBetweenUnits(quantity: number, fromUnit: string, toUnit: string): number | null {
  if (!Number.isFinite(quantity) || quantity < 0) return null;
  const fromMeta = getUnitMeta(fromUnit);
  const toMeta = getUnitMeta(toUnit);
  if (!fromMeta || !toMeta) return null;
  if (fromMeta.family !== toMeta.family) return null;
  if (fromUnit.trim().toLowerCase() === toUnit.trim().toLowerCase()) return quantity;
  return (quantity * fromMeta.factorToBase) / toMeta.factorToBase;
}

export function computeIngredientLineCost(
  recipeQuantity: number,
  recipeUnit: string,
  ingredient: Pick<Ingredient, 'unit' | 'packageQuantity' | 'packagePriceCents'>
): { compatible: boolean; exactCents: number; roundedCents: number } {
  if (
    !Number.isFinite(recipeQuantity) ||
    recipeQuantity <= 0 ||
    !Number.isFinite(ingredient.packageQuantity) ||
    ingredient.packageQuantity <= 0 ||
    !Number.isFinite(ingredient.packagePriceCents) ||
    ingredient.packagePriceCents < 0
  ) {
    return { compatible: areUnitsCompatible(recipeUnit, ingredient.unit), exactCents: 0, roundedCents: 0 };
  }

  const convertedQty = convertQuantityBetweenUnits(recipeQuantity, recipeUnit, ingredient.unit);
  if (convertedQty === null) {
    return { compatible: false, exactCents: 0, roundedCents: 0 };
  }

  const exactCents = (convertedQty / ingredient.packageQuantity) * ingredient.packagePriceCents;
  return {
    compatible: true,
    exactCents,
    roundedCents: Math.round(exactCents),
  };
}

export interface RecipeLineCostBreakdown {
  ingredientId: string;
  compatible: boolean;
  missingIngredient: boolean;
  exactCents: number;
  roundedCents: number;
}

export interface RecipeCostSummary {
  batchCostCents: number;
  unitCostCents: number;
  recipeYield: number;
  hasIncompatibleUnits: boolean;
  missingIngredientsCount: number;
  lines: RecipeLineCostBreakdown[];
}

/**
 * Calcula o custo total do lote e o custo unitário de uma receita a partir dos ingredientes
 * e do rendimento informado, convertendo automaticamente unidades compatíveis (ex.: g <-> kg, ml <-> lt).
 * Sinaliza unidades incompatíveis ou ingredientes ausentes para impedir gravação com custo inválido.
 */
export function computeRecipeCostSummary(
  recipeLines: Array<{ ingredientId: string; quantity: number; unit: string }>,
  ingredientsById: Map<string, Ingredient>,
  recipeYield: number = 1
): RecipeCostSummary {
  const safeYield = Number.isFinite(recipeYield) && recipeYield > 0 ? recipeYield : 1;
  let totalExactCents = 0;
  let hasIncompatibleUnits = false;
  let missingIngredientsCount = 0;
  const lines: RecipeLineCostBreakdown[] = [];

  for (const line of recipeLines) {
    const ingredient = ingredientsById.get(line.ingredientId);
    if (!ingredient) {
      missingIngredientsCount += 1;
      lines.push({
        ingredientId: line.ingredientId,
        compatible: false,
        missingIngredient: true,
        exactCents: 0,
        roundedCents: 0,
      });
      continue;
    }

    const res = computeIngredientLineCost(line.quantity, line.unit, ingredient);
    if (!res.compatible) {
      hasIncompatibleUnits = true;
    } else {
      totalExactCents += res.exactCents;
    }

    lines.push({
      ingredientId: line.ingredientId,
      compatible: res.compatible,
      missingIngredient: false,
      exactCents: res.exactCents,
      roundedCents: res.roundedCents,
    });
  }

  const batchCostCents = Math.round(totalExactCents);
  const unitCostCents = Math.round(totalExactCents / safeYield);

  return {
    batchCostCents,
    unitCostCents,
    recipeYield: safeYield,
    hasIncompatibleUnits,
    missingIngredientsCount,
    lines,
  };
}

export interface KitLineSummary {
  componentProductId: string;
  missingProduct: boolean;
  isNestedKit: boolean;
  quantity: number;
  unitPriceCents: number;
  subtotalPriceCents: number;
  unitCostCents?: number;
  subtotalCostCents?: number;
}

export interface KitPricingSummary {
  pricingMode: KitPricingMode;
  itemCount: number;
  totalQuantity: number;
  sumPriceCents: number;
  averagePriceCents: number;
  unitPriceCents: number;
  productsSumCostCents?: number;
  productsAverageCostCents?: number;
  productsCostCents?: number;
  ingredientsCostCents: number;
  hasIncompatibleIngredientUnits: boolean;
  missingIngredientsCount: number;
  sumCostCents?: number;
  averageCostCents?: number;
  costPriceCents?: number;
  allComponentsHaveCost: boolean;
  missingProductsCount: number;
  nestedKitsCount: number;
  lines: KitLineSummary[];
}

/**
 * Calcula o resumo financeiro de um kit (preço de venda, custo dos produtos agrupados
 * e custo dos ingredientes adicionais).
 *
 * Modos de cálculo:
 * - `sum`: soma os subtotais de todos os produtos componentes + ingredientes extras.
 * - `average`: calcula a média proporcional sobre os subtotais dos produtos componentes
 *   (dividida pela quantidade de itens componentes distintos do kit, preservando fatores
 *   fracionários como 0,5) + ingredientes extras.
 */
export function computeKitPricingSummary(
  kitLines: Array<{ componentProductId: string; quantity: number }>,
  productsById: Map<string, Product>,
  pricingMode: KitPricingMode = 'sum',
  ingredientLines: ReadonlyArray<{ ingredientId: string; quantity: number; unit: string }> = [],
  ingredientsById: Map<string, Ingredient> = new Map()
): KitPricingSummary {
  let totalQuantity = 0;
  let sumPriceCents = 0;
  let sumCostCentsAccumulator = 0;
  let allComponentsHaveCost = kitLines.length > 0;
  let missingProductsCount = 0;
  let nestedKitsCount = 0;
  const lines: KitLineSummary[] = [];

  for (const line of kitLines) {
    const qty = Number.isFinite(line.quantity) && line.quantity > 0 ? line.quantity : 0;
    const comp = productsById.get(line.componentProductId);

    if (!comp) {
      missingProductsCount += 1;
      allComponentsHaveCost = false;
      lines.push({
        componentProductId: line.componentProductId,
        missingProduct: true,
        isNestedKit: false,
        quantity: qty,
        unitPriceCents: 0,
        subtotalPriceCents: 0,
      });
      continue;
    }

    if (comp.isKit) {
      nestedKitsCount += 1;
    }

    const subtotalPriceCents = Math.round(qty * comp.unitPriceCents);
    sumPriceCents += subtotalPriceCents;
    totalQuantity += qty;

    let subtotalCostCents: number | undefined;
    if (comp.costPriceCents !== undefined) {
      subtotalCostCents = Math.round(qty * comp.costPriceCents);
      sumCostCentsAccumulator += subtotalCostCents;
    } else {
      allComponentsHaveCost = false;
    }

    lines.push({
      componentProductId: line.componentProductId,
      missingProduct: false,
      isNestedKit: Boolean(comp.isKit),
      quantity: qty,
      unitPriceCents: comp.unitPriceCents,
      subtotalPriceCents,
      unitCostCents: comp.costPriceCents,
      subtotalCostCents,
    });
  }

  const validComponentsCount = lines.filter((l) => !l.missingProduct && l.quantity > 0).length;

  const averagePriceCents =
    validComponentsCount > 0 ? Math.round(sumPriceCents / validComponentsCount) : 0;
  const unitPriceCents = pricingMode === 'average' ? averagePriceCents : sumPriceCents;

  const productsSumCostCents = allComponentsHaveCost ? sumCostCentsAccumulator : undefined;
  const productsAverageCostCents =
    allComponentsHaveCost && validComponentsCount > 0
      ? Math.round(sumCostCentsAccumulator / validComponentsCount)
      : undefined;
  const productsCostCents = allComponentsHaveCost
    ? pricingMode === 'average'
      ? productsAverageCostCents
      : productsSumCostCents
    : undefined;

  const ingSummary =
    ingredientLines.length > 0
      ? computeRecipeCostSummary([...ingredientLines], ingredientsById, 1)
      : null;
  const ingredientsCostCents = ingSummary ? ingSummary.batchCostCents : 0;
  const hasIncompatibleIngredientUnits = ingSummary ? ingSummary.hasIncompatibleUnits : false;
  const missingIngredientsCount = ingSummary ? ingSummary.missingIngredientsCount : 0;
  const hasValidIngredientsCost = !hasIncompatibleIngredientUnits && missingIngredientsCount === 0;

  const sumCostCents =
    allComponentsHaveCost && hasValidIngredientsCost && productsSumCostCents !== undefined
      ? productsSumCostCents + ingredientsCostCents
      : undefined;
  const averageCostCents =
    allComponentsHaveCost && hasValidIngredientsCost && productsAverageCostCents !== undefined
      ? productsAverageCostCents + ingredientsCostCents
      : undefined;
  const costPriceCents =
    allComponentsHaveCost && hasValidIngredientsCost
      ? pricingMode === 'average'
        ? averageCostCents
        : sumCostCents
      : undefined;

  return {
    pricingMode,
    itemCount: kitLines.length,
    totalQuantity,
    sumPriceCents,
    averagePriceCents,
    unitPriceCents,
    productsSumCostCents,
    productsAverageCostCents,
    productsCostCents,
    ingredientsCostCents,
    hasIncompatibleIngredientUnits,
    missingIngredientsCount,
    sumCostCents,
    averageCostCents,
    costPriceCents,
    allComponentsHaveCost,
    missingProductsCount,
    nestedKitsCount,
    lines,
  };
}

export function formatBRL(cents: number): string {
  const safeCents = Number.isFinite(cents) ? Math.round(cents) : 0;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(safeCents / 100);
}

/**
 * Formats an ingredient's normalized unit price cleanly (supports sub-cent costs like R$ 0,005 / g).
 */
export function formatIngredientNormalizedCost(
  packagePriceCents: number,
  packageQuantity: number,
  unit: MeasureUnit
): string {
  if (!Number.isFinite(packageQuantity) || packageQuantity <= 0 || !Number.isFinite(packagePriceCents)) {
    return '—';
  }
  const perUnitBRL = packagePriceCents / 100 / packageQuantity;
  const digits = perUnitBRL > 0 && perUnitBRL < 0.05 ? 4 : 2;
  const formatted = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: digits,
  }).format(perUnitBRL);
  return `${formatted} / ${unit}`;
}

/**
 * Parses a Brazilian or standard decimal string (e.g. "1.250,50", "45,90", "45.90")
 * into integer cents. Returns null if invalid or negative.
 */
export function parseBRLToCents(raw: string): number | null {
  const cleaned = raw.replace(/R\$/gi, '').replace(/\s+/g, '').trim();
  if (!cleaned) return null;

  let normalized = cleaned;
  if (cleaned.includes(',') && cleaned.includes('.')) {
    // Assume pt-BR thousand dots and decimal comma: 1.250,50
    normalized = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (cleaned.includes(',')) {
    normalized = cleaned.replace(',', '.');
  }

  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return null;
  }

  return Math.round(parsed * 100);
}

export function parsePositiveQuantity(raw: string): number | null {
  const cleaned = raw.replace(/\s+/g, '').replace(',', '.').trim();
  if (!cleaned || !/^\d+(\.\d{1,4})?$/.test(cleaned)) {
    return null;
  }
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return null;
  }
  return parsed;
}

export function centsToInputString(cents: number): string {
  const safe = Number.isFinite(cents) ? Math.max(0, Math.round(cents)) : 0;
  return (safe / 100).toFixed(2).replace('.', ',');
}

export function calculateLineSubtotalCents(quantity: number, unitPriceCents: number): number {
  if (!Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(unitPriceCents) || unitPriceCents < 0) {
    return 0;
  }
  return Math.round(quantity * Math.round(unitPriceCents));
}

export function getTodayISODate(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysISO(isoDate: string, days: number): string {
  if (!BLUEPRINT_LIMITS.ISO_DATE_PATTERN.test(isoDate)) {
    return getTodayISODate();
  }
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const year = dt.getUTCFullYear();
  const month = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const day = String(dt.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getFirstDayOfNextMonthISO(isoDate: string): string {
  const base = BLUEPRINT_LIMITS.ISO_DATE_PATTERN.test(isoDate) ? isoDate : getTodayISODate();
  const [y, m] = base.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m, 1));
  const year = dt.getUTCFullYear();
  const month = String(dt.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}-01`;
}

export function formatDateBR(isoDate: string | null | undefined): string {
  if (!isoDate || !BLUEPRINT_LIMITS.ISO_DATE_PATTERN.test(isoDate)) {
    return '—';
  }
  const [year, month, day] = isoDate.split('-');
  return `${day}/${month}/${year}`;
}

export function validateProductInput(input: ProductInput): { valid: boolean; errors: string[]; sanitized: ProductInput } {
  const errors: string[] = [];
  const name = input.name.trim().slice(0, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX);
  const sku = input.sku.trim().slice(0, BLUEPRINT_LIMITS.PRODUCT_SKU_MAX);
  const category = (input.category.trim() || 'Geral').slice(0, BLUEPRINT_LIMITS.PRODUCT_CATEGORY_MAX);
  const unit = (input.unit.trim() || 'un').slice(0, BLUEPRINT_LIMITS.PRODUCT_UNIT_MAX);
  const unitPriceCents = Math.round(input.unitPriceCents);

  if (!name) {
    errors.push('Informe o nome do produto.');
  }
  if (!isValidMeasureUnit(unit)) {
    errors.push('Selecione uma unidade de medida válida.');
  }
  if (!Number.isInteger(unitPriceCents) || unitPriceCents < 0 || unitPriceCents > BLUEPRINT_LIMITS.UNIT_PRICE_CENTS_MAX) {
    errors.push('Preço unitário inválido.');
  }

  let costPriceCents: number | undefined;
  if (input.costPriceCents !== undefined) {
    const roundedCost = Math.round(input.costPriceCents);
    if (!Number.isInteger(roundedCost) || roundedCost < 0 || roundedCost > BLUEPRINT_LIMITS.UNIT_PRICE_CENTS_MAX) {
      errors.push('Preço de custo inválido.');
    } else {
      costPriceCents = roundedCost;
    }
  }

  let recipeYield: number | undefined;
  if (input.recipeYield !== undefined) {
    if (!Number.isFinite(input.recipeYield) || input.recipeYield <= 0 || input.recipeYield > BLUEPRINT_LIMITS.SALE_QTY_MAX) {
      errors.push('Rendimento da receita inválido.');
    } else {
      recipeYield = Math.round(input.recipeYield * 10000) / 10000;
    }
  }

  const recipeNotesTrimmed =
    typeof input.recipeNotes === 'string'
      ? input.recipeNotes.trim().slice(0, BLUEPRINT_LIMITS.PRODUCT_RECIPE_NOTES_MAX)
      : '';

  if (input.kitPricingMode !== undefined && !isValidKitPricingMode(input.kitPricingMode)) {
    errors.push('Modo de cálculo de custo do kit inválido.');
  }

  const sanitized: ProductInput = {
    name,
    sku,
    category,
    unit,
    unitPriceCents,
    active: Boolean(input.active),
  };
  if (costPriceCents !== undefined) sanitized.costPriceCents = costPriceCents;
  if (recipeYield !== undefined) sanitized.recipeYield = recipeYield;
  if (recipeNotesTrimmed) sanitized.recipeNotes = recipeNotesTrimmed;
  if (typeof input.recipeCompleted === 'boolean') sanitized.recipeCompleted = input.recipeCompleted;
  if (typeof input.isKit === 'boolean') sanitized.isKit = input.isKit;
  if (isValidKitPricingMode(input.kitPricingMode)) sanitized.kitPricingMode = input.kitPricingMode;
  if (typeof input.showInSales === 'boolean') sanitized.showInSales = input.showInSales;

  return {
    valid: errors.length === 0,
    errors,
    sanitized,
  };
}

export function validateIngredientInput(input: IngredientInput): {
  valid: boolean;
  errors: string[];
  sanitized: IngredientInput & { recordedDate: string };
} {
  const errors: string[] = [];
  const name = input.name.trim().slice(0, BLUEPRINT_LIMITS.INGREDIENT_NAME_MAX);
  const notes = input.notes.trim().slice(0, BLUEPRINT_LIMITS.INGREDIENT_NOTES_MAX);
  const packagePriceCents = Math.round(input.packagePriceCents);
  const packageQuantity = Math.round(input.packageQuantity * 10000) / 10000;
  const recordedDate =
    input.recordedDate && BLUEPRINT_LIMITS.ISO_DATE_PATTERN.test(input.recordedDate)
      ? input.recordedDate
      : getTodayISODate();

  if (!name) {
    errors.push('Informe o nome do ingrediente.');
  }
  if (!isValidMeasureUnit(input.unit)) {
    errors.push('Selecione uma unidade de medida válida.');
  }
  if (
    !Number.isFinite(packageQuantity) ||
    packageQuantity <= 0 ||
    packageQuantity > BLUEPRINT_LIMITS.INGREDIENT_QTY_MAX
  ) {
    errors.push('Informe uma quantidade de embalagem/referência maior que zero.');
  }
  if (
    !Number.isInteger(packagePriceCents) ||
    packagePriceCents < 0 ||
    packagePriceCents > BLUEPRINT_LIMITS.UNIT_PRICE_CENTS_MAX
  ) {
    errors.push('Informe um valor válido para o ingrediente.');
  }
  if (input.recordedDate && !BLUEPRINT_LIMITS.ISO_DATE_PATTERN.test(input.recordedDate)) {
    errors.push('Data do registro de preço inválida.');
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: {
      name,
      unit: input.unit,
      packageQuantity,
      packagePriceCents,
      notes,
      recordedDate,
    },
  };
}

export function validateRecipeLines(
  lines: RecipeItemInput[],
  ingredientsById: Map<string, Ingredient>,
  recipeYield: number
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!Number.isFinite(recipeYield) || recipeYield <= 0 || recipeYield > BLUEPRINT_LIMITS.SALE_QTY_MAX) {
    errors.push('Informe um rendimento da receita maior que zero.');
  }
  if (lines.length > BLUEPRINT_LIMITS.RECIPE_MAX_ITEMS) {
    errors.push(`Máximo de ${BLUEPRINT_LIMITS.RECIPE_MAX_ITEMS} ingredientes por receita.`);
  }

  for (const line of lines) {
    if (!line.ingredientId || !BLUEPRINT_LIMITS.ID_PATTERN.test(line.ingredientId)) {
      errors.push('Selecione um ingrediente válido em todas as linhas da receita.');
      break;
    }
    const ingredient = ingredientsById.get(line.ingredientId);
    if (!ingredient) {
      errors.push('Um dos ingredientes selecionados na receita não foi encontrado.');
      break;
    }
    if (!Number.isFinite(line.quantity) || line.quantity <= 0 || line.quantity > BLUEPRINT_LIMITS.INGREDIENT_QTY_MAX) {
      errors.push(`Informe uma quantidade válida para "${ingredient.name}".`);
      break;
    }
    if (!isValidMeasureUnit(line.unit)) {
      errors.push(`Unidade inválida para "${ingredient.name}".`);
      break;
    }
    if (!areUnitsCompatible(line.unit, ingredient.unit)) {
      errors.push(
        `A unidade "${line.unit}" não é compatível com "${ingredient.unit}" do ingrediente "${ingredient.name}".`
      );
      break;
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function wouldCreateKitCycle(
  kitProductId: string | undefined,
  candidateComponentId: string,
  allKitItems: ReadonlyArray<Pick<KitItem, 'kitProductId' | 'componentProductId'>>
): boolean {
  if (!kitProductId || !candidateComponentId) return false;
  if (candidateComponentId === kitProductId) return true;

  const childrenByKit = new Map<string, string[]>();
  for (const item of allKitItems) {
    const list = childrenByKit.get(item.kitProductId) ?? [];
    list.push(item.componentProductId);
    childrenByKit.set(item.kitProductId, list);
  }

  const queue: string[] = [candidateComponentId];
  const visited = new Set<string>();

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    if (currentId === kitProductId) return true;
    if (visited.has(currentId)) continue;
    visited.add(currentId);
    const children = childrenByKit.get(currentId);
    if (children) {
      for (const childId of children) {
        if (!visited.has(childId)) {
          queue.push(childId);
        }
      }
    }
  }

  return false;
}

export function validateKitLines(
  lines: KitItemInput[],
  productsById: Map<string, Product>,
  kitProductId?: string,
  allKitItems: ReadonlyArray<Pick<KitItem, 'kitProductId' | 'componentProductId'>> = []
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (lines.length === 0) {
    errors.push('Adicione os produtos que compõem o kit.');
  } else if (lines.length > BLUEPRINT_LIMITS.KIT_MAX_ITEMS) {
    errors.push(`Máximo de ${BLUEPRINT_LIMITS.KIT_MAX_ITEMS} produtos diferentes por kit.`);
  }

  const seenIds = new Set<string>();

  for (const line of lines) {
    if (!line.componentProductId || !BLUEPRINT_LIMITS.ID_PATTERN.test(line.componentProductId)) {
      errors.push('Selecione um produto válido em todas as linhas do kit.');
      break;
    }
    if (kitProductId && line.componentProductId === kitProductId) {
      errors.push('Um kit não pode conter a si mesmo.');
      break;
    }
    if (seenIds.has(line.componentProductId)) {
      errors.push('Não repita o mesmo produto no kit; ajuste a quantidade na linha correspondente.');
      break;
    }
    seenIds.add(line.componentProductId);

    const comp = productsById.get(line.componentProductId);
    if (!comp) {
      errors.push('Um dos produtos selecionados no kit não foi encontrado.');
      break;
    }
    if (comp.isKit && kitProductId && wouldCreateKitCycle(kitProductId, line.componentProductId, allKitItems)) {
      errors.push(`"${comp.name}" cria uma referência circular com este kit.`);
      break;
    }
    if (!Number.isFinite(line.quantity) || line.quantity <= 0 || line.quantity > BLUEPRINT_LIMITS.SALE_QTY_MAX) {
      errors.push(`Informe uma quantidade válida para "${comp.name}".`);
      break;
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function validateCustomerInput(input: CustomerInput): { valid: boolean; errors: string[]; sanitized: CustomerInput } {
  const errors: string[] = [];
  const name = input.name.trim().slice(0, BLUEPRINT_LIMITS.CUSTOMER_NAME_MAX);
  const phone = input.phone.trim().slice(0, BLUEPRINT_LIMITS.CUSTOMER_PHONE_MAX);
  const document = input.document.trim().slice(0, BLUEPRINT_LIMITS.CUSTOMER_DOCUMENT_MAX);
  const address = input.address.trim().slice(0, BLUEPRINT_LIMITS.CUSTOMER_ADDRESS_MAX);
  const notes = input.notes.trim().slice(0, BLUEPRINT_LIMITS.CUSTOMER_NOTES_MAX);
  const creditLimitCents = Math.round(input.creditLimitCents);

  if (!name) {
    errors.push('Informe o nome do cliente.');
  }
  if (
    !Number.isInteger(creditLimitCents) ||
    creditLimitCents < 0 ||
    creditLimitCents > BLUEPRINT_LIMITS.CREDIT_LIMIT_CENTS_MAX
  ) {
    errors.push('Limite de crédito inválido.');
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: {
      name,
      phone,
      document,
      address,
      notes,
      creditLimitCents,
    },
  };
}

export function validateSaleInput(
  input: SaleInput,
  allowedPaymentMethods?: ReadonlyArray<Pick<WorkspacePaymentMethod, 'code' | 'active'>>
): {
  valid: boolean;
  errors: string[];
  grossTotalCents: number;
  discountCents: number;
  totalCents: number;
} {
  const errors: string[] = [];

  if (!input.customerId || !BLUEPRINT_LIMITS.ID_PATTERN.test(input.customerId)) {
    errors.push('Selecione um cliente válido.');
  }
  if (!BLUEPRINT_LIMITS.ISO_DATE_PATTERN.test(input.saleDate)) {
    errors.push('Data da venda inválida.');
  }
  if (!BLUEPRINT_LIMITS.ISO_DATE_PATTERN.test(input.dueDate)) {
    errors.push('Data de vencimento inválida.');
  }
  if (input.dueDate < input.saleDate) {
    errors.push('O vencimento não pode ser anterior à data da venda.');
  }
  if (input.items.length === 0) {
    errors.push('Adicione pelo menos um produto à venda.');
  }
  if (input.items.length > BLUEPRINT_LIMITS.SALE_MAX_ITEMS) {
    errors.push(`Máximo de ${BLUEPRINT_LIMITS.SALE_MAX_ITEMS} itens por venda.`);
  }

  let grossTotalCents = 0;
  for (const item of input.items) {
    if (!item.productId || !BLUEPRINT_LIMITS.ID_PATTERN.test(item.productId)) {
      errors.push('Produto inválido na lista de itens.');
      break;
    }
    if (!Number.isFinite(item.quantity) || item.quantity <= 0 || item.quantity > BLUEPRINT_LIMITS.SALE_QTY_MAX) {
      errors.push(`Quantidade inválida para "${item.productNameSnapshot}".`);
      break;
    }
    if (!Number.isInteger(item.unitPriceCents) || item.unitPriceCents < 0 || item.unitPriceCents > BLUEPRINT_LIMITS.UNIT_PRICE_CENTS_MAX) {
      errors.push(`Preço inválido para "${item.productNameSnapshot}".`);
      break;
    }
    grossTotalCents += calculateLineSubtotalCents(item.quantity, item.unitPriceCents);
  }

  const rawDiscount = input.discountCents ?? 0;
  const discountCents = Number.isFinite(rawDiscount) ? Math.round(rawDiscount) : -1;
  if (
    !Number.isInteger(discountCents) ||
    discountCents < 0 ||
    discountCents > BLUEPRINT_LIMITS.SALE_TOTAL_CENTS_MAX
  ) {
    errors.push('Informe um valor de desconto válido.');
  } else if (grossTotalCents > 0 && discountCents >= grossTotalCents) {
    errors.push('O desconto deve ser menor que o subtotal dos itens.');
  }

  const totalCents = Math.max(0, grossTotalCents - Math.max(0, discountCents));

  if (totalCents <= 0 || totalCents > BLUEPRINT_LIMITS.SALE_TOTAL_CENTS_MAX) {
    if (errors.length === 0) {
      errors.push('O valor total da venda deve ser maior que R$ 0,00.');
    }
  }

  if (input.cashPayment) {
    const methodCode = input.cashPayment.method;
    const isCodeValid = isValidPaymentMethodCode(methodCode);
    const hasConfigured = Boolean(allowedPaymentMethods && allowedPaymentMethods.length > 0);
    const isAllowed = hasConfigured
      ? allowedPaymentMethods!.some((m) => m.active && m.code === methodCode)
      : VALID_PAYMENT_METHODS.includes(methodCode);
    if (!isCodeValid || !isAllowed) {
      errors.push('Selecione uma forma de pagamento válida para a venda à vista.');
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    grossTotalCents,
    discountCents: Math.max(0, discountCents),
    totalCents,
  };
}

export function buildCashSalePaymentNotes(saleNotes: string): string {
  const trimmed = saleNotes.trim();
  if (!trimmed) return 'Venda à vista';
  return `Venda à vista — ${trimmed}`.slice(0, BLUEPRINT_LIMITS.PAYMENT_NOTES_MAX);
}

export function validatePaymentInput(
  input: PaymentInput,
  allowedPaymentMethods?: ReadonlyArray<Pick<WorkspacePaymentMethod, 'code' | 'active'>>
): { valid: boolean; errors: string[]; sanitized: PaymentInput } {
  const errors: string[] = [];
  const amountCents = Math.round(input.amountCents);
  const notes = input.notes.trim().slice(0, BLUEPRINT_LIMITS.PAYMENT_NOTES_MAX);
  const method = input.method.trim();

  if (!input.customerId || !BLUEPRINT_LIMITS.ID_PATTERN.test(input.customerId)) {
    errors.push('Selecione um cliente válido.');
  }
  if (!Number.isInteger(amountCents) || amountCents <= 0 || amountCents > BLUEPRINT_LIMITS.PAYMENT_AMOUNT_CENTS_MAX) {
    errors.push('Informe um valor de pagamento maior que zero.');
  }
  if (!BLUEPRINT_LIMITS.ISO_DATE_PATTERN.test(input.paymentDate)) {
    errors.push('Data do pagamento inválida.');
  }
  if (!isValidPaymentMethodCode(method)) {
    errors.push('Selecione uma forma de pagamento válida.');
  } else if (
    allowedPaymentMethods &&
    allowedPaymentMethods.length > 0 &&
    !allowedPaymentMethods.some((m) => m.active && m.code === method)
  ) {
    errors.push('A forma de pagamento selecionada não está ativa.');
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: {
      customerId: input.customerId,
      amountCents,
      paymentDate: input.paymentDate,
      method,
      notes,
    },
  };
}

/**
 * Allocates customer payments across open sales using FIFO (oldest saleDate/dueDate first)
 * so we know accurately which open sales remain unpaid and whether any unpaid portion is overdue.
 */
function allocatePaymentsFIFO(
  openSales: Sale[],
  totalPaidCents: number,
  todayIso: string
): {
  saleAllocations: Map<string, { unpaidPortionCents: number; isOverdue: boolean }>;
  overdueCents: number;
  nextDueDate: string | null;
} {
  const sortedSales = [...openSales].sort((a, b) => {
    if (a.dueDate !== b.dueDate) return a.dueDate.localeCompare(b.dueDate);
    if (a.saleDate !== b.saleDate) return a.saleDate.localeCompare(b.saleDate);
    return a.createdAtMs - b.createdAtMs;
  });

  let remainingCredit = Math.max(0, totalPaidCents);
  let overdueCents = 0;
  let nextDueDate: string | null = null;
  const saleAllocations = new Map<string, { unpaidPortionCents: number; isOverdue: boolean }>();

  for (const sale of sortedSales) {
    const applied = Math.min(sale.totalCents, remainingCredit);
    remainingCredit -= applied;
    const unpaidPortionCents = sale.totalCents - applied;
    const isOverdue = unpaidPortionCents > 0 && sale.dueDate < todayIso;

    if (isOverdue) {
      overdueCents += unpaidPortionCents;
    }
    if (unpaidPortionCents > 0 && !isOverdue && nextDueDate === null) {
      nextDueDate = sale.dueDate;
    }

    saleAllocations.set(sale.id, { unpaidPortionCents, isOverdue });
  }

  return { saleAllocations, overdueCents, nextDueDate };
}

/**
 * Consolida a posição financeira de cada cliente a partir das vendas ativas e pagamentos recebidos.
 * Utiliza alocação FIFO por data de vencimento para identificar parcelas em atraso, próximo vencimento
 * e excedente de limite de crédito.
 */
export function computeCustomerBalances(
  customers: Customer[],
  sales: Sale[],
  saleItems: SaleItem[],
  payments: Payment[],
  todayIso: string = getTodayISODate()
): CustomerBalanceSummary[] {
  const openSalesByCustomer = new Map<string, Sale[]>();
  const openSaleIds = new Set<string>();

  for (const sale of sales) {
    if (sale.status === 'cancelled') continue;
    openSaleIds.add(sale.id);
    const list = openSalesByCustomer.get(sale.customerId) ?? [];
    list.push(sale);
    openSalesByCustomer.set(sale.customerId, list);
  }

  const itemCountByCustomer = new Map<string, number>();
  for (const item of saleItems) {
    if (!openSaleIds.has(item.saleId)) continue;
    itemCountByCustomer.set(item.customerId, (itemCountByCustomer.get(item.customerId) ?? 0) + 1);
  }

  const paymentsByCustomer = new Map<string, Payment[]>();
  for (const payment of payments) {
    const list = paymentsByCustomer.get(payment.customerId) ?? [];
    list.push(payment);
    paymentsByCustomer.set(payment.customerId, list);
  }

  return customers
    .map((customer) => {
      const custSales = openSalesByCustomer.get(customer.id) ?? [];
      const custPayments = paymentsByCustomer.get(customer.id) ?? [];

      const totalPurchasedCents = custSales.reduce((acc, s) => acc + s.totalCents, 0);
      const totalPaidCents = custPayments.reduce((acc, p) => acc + p.amountCents, 0);
      const balanceDueCents = totalPurchasedCents - totalPaidCents;

      const { overdueCents, nextDueDate } = allocatePaymentsFIFO(custSales, totalPaidCents, todayIso);

      const lastSaleDate =
        custSales.length > 0
          ? custSales.reduce((max, s) => (s.saleDate > max ? s.saleDate : max), custSales[0].saleDate)
          : null;

      const lastPaymentDate =
        custPayments.length > 0
          ? custPayments.reduce((max, p) => (p.paymentDate > max ? p.paymentDate : max), custPayments[0].paymentDate)
          : null;

      let status: CustomerDebtStatus = 'quitado';
      if (balanceDueCents < 0) {
        status = 'credito';
      } else if (balanceDueCents === 0) {
        status = 'quitado';
      } else if (overdueCents > 0) {
        status = 'em_atraso';
      } else {
        status = 'em_dia';
      }

      const creditLimitExceeded = customer.creditLimitCents > 0 && balanceDueCents > customer.creditLimitCents;

      return {
        customer,
        totalPurchasedCents,
        totalPaidCents,
        balanceDueCents,
        overdueCents,
        openSalesCount: custSales.length,
        itemsCount: itemCountByCustomer.get(customer.id) ?? 0,
        lastSaleDate,
        lastPaymentDate,
        nextDueDate,
        status,
        creditLimitExceeded,
      };
    })
    .sort((a, b) => a.customer.name.localeCompare(b.customer.name, 'pt-BR', { sensitivity: 'base' }));
}

function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function filterCustomerBalancesByQuery(
  balances: CustomerBalanceSummary[],
  rawQuery: string
): CustomerBalanceSummary[] {
  const q = normalizeSearchText(rawQuery);
  if (!q) return balances;
  return balances.filter((item) => {
    const c = item.customer;
    return (
      normalizeSearchText(c.name).includes(q) ||
      normalizeSearchText(c.phone).includes(q) ||
      normalizeSearchText(c.document).includes(q)
    );
  });
}

export function filterCustomerBalancesByName(
  balances: CustomerBalanceSummary[],
  rawQuery: string
): CustomerBalanceSummary[] {
  const q = normalizeSearchText(rawQuery);
  if (!q) return balances;
  return balances.filter((item) => normalizeSearchText(item.customer.name).includes(q));
}

export function buildCustomerStatement(
  customer: Customer,
  sales: Sale[],
  saleItems: SaleItem[],
  payments: Payment[],
  todayIso: string = getTodayISODate(),
  generatedAtIso: string = new Date().toISOString(),
  paymentMethods: ReadonlyArray<Pick<WorkspacePaymentMethod, 'code' | 'label'>> = []
): CustomerStatement {
  const [summary] = computeCustomerBalances([customer], sales, saleItems, payments, todayIso);

  const customerOpenSales = sales
    .filter((s) => s.customerId === customer.id && s.status !== 'cancelled')
    .sort((a, b) => a.saleDate.localeCompare(b.saleDate) || a.createdAtMs - b.createdAtMs);

  const openSaleIds = new Set(customerOpenSales.map((s) => s.id));
  const customerItems = saleItems
    .filter((i) => i.customerId === customer.id && openSaleIds.has(i.saleId))
    .sort((a, b) => a.saleDate.localeCompare(b.saleDate) || a.createdAtMs - b.createdAtMs);

  const itemsBySaleId = new Map<string, SaleItem[]>();
  for (const item of customerItems) {
    const arr = itemsBySaleId.get(item.saleId) ?? [];
    arr.push(item);
    itemsBySaleId.set(item.saleId, arr);
  }

  const customerPayments = payments
    .filter((p) => p.customerId === customer.id)
    .sort((a, b) => a.paymentDate.localeCompare(b.paymentDate) || a.createdAtMs - b.createdAtMs);

  const { saleAllocations } = allocatePaymentsFIFO(customerOpenSales, summary.totalPaidCents, todayIso);

  const enrichedSales = customerOpenSales.map((sale) => {
    const alloc = saleAllocations.get(sale.id) ?? { unpaidPortionCents: sale.totalCents, isOverdue: false };
    return {
      ...sale,
      items: itemsBySaleId.get(sale.id) ?? [],
      isOverdue: alloc.isOverdue,
      unpaidPortionCents: alloc.unpaidPortionCents,
    };
  });

  type RawEntry = Omit<StatementLedgerEntry, 'runningBalanceCents'> & { sortTimestamp: number };
  const rawEntries: RawEntry[] = [];

  for (const sale of enrichedSales) {
    const itemSummary =
      sale.items.length > 0
        ? sale.items.map((i) => `${i.quantity} ${i.unitSnapshot} ${i.productNameSnapshot}`).join(', ')
        : `${sale.itemCount} item(ns)`;

    rawEntries.push({
      id: `sale-${sale.id}`,
      date: sale.saleDate,
      kind: 'sale',
      referenceId: sale.id,
      description: `Venda a prazo (${sale.itemCount} ${sale.itemCount === 1 ? 'item' : 'itens'})`,
      details: sale.notes ? `${itemSummary} — ${sale.notes}` : itemSummary,
      dueDate: sale.dueDate,
      debitCents: sale.totalCents,
      creditCents: 0,
      sortTimestamp: sale.createdAtMs,
    });
  }

  for (const payment of customerPayments) {
    rawEntries.push({
      id: `payment-${payment.id}`,
      date: payment.paymentDate,
      kind: 'payment',
      referenceId: payment.id,
      description: `Pagamento recebido (${getPaymentMethodLabel(payment.method, paymentMethods)})`,
      details: payment.notes || 'Abatimento de saldo devedor',
      debitCents: 0,
      creditCents: payment.amountCents,
      sortTimestamp: payment.createdAtMs,
    });
  }

  rawEntries.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    if (a.kind !== b.kind) return a.kind === 'sale' ? -1 : 1;
    return a.sortTimestamp - b.sortTimestamp;
  });

  let runningBalance = 0;
  const ledgerEntries: StatementLedgerEntry[] = rawEntries.map(({ sortTimestamp: _ts, ...entry }) => {
    runningBalance += entry.debitCents - entry.creditCents;
    return {
      ...entry,
      runningBalanceCents: runningBalance,
    };
  });

  return {
    summary,
    sales: enrichedSales,
    saleItems: customerItems,
    payments: customerPayments,
    ledgerEntries,
    generatedAtIso,
  };
}

export function getReceivableSales(statement: CustomerStatement): CustomerStatement['sales'] {
  return statement.sales.filter((sale) => sale.unpaidPortionCents > 0);
}

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildStatementCsv(statement: CustomerStatement): string {
  const { summary, ledgerEntries } = statement;
  const lines: string[] = [];

  lines.push(['Relatório Individual de Saldo Devedor', summary.customer.name].map(escapeCsvCell).join(';'));
  lines.push(['CPF/CNPJ', summary.customer.document || 'Não informado', 'Telefone', summary.customer.phone || 'Não informado'].map(escapeCsvCell).join(';'));
  lines.push(
    [
      'Total a Receber',
      formatBRL(Math.max(0, summary.balanceDueCents)),
      'Total em Atraso',
      formatBRL(summary.overdueCents),
    ]
      .map(escapeCsvCell)
      .join(';')
  );
  lines.push('');
  lines.push(['Data', 'Tipo', 'Descrição', 'Detalhes', 'Vencimento', 'Débito', 'Crédito', 'Saldo Acumulado'].map(escapeCsvCell).join(';'));

  for (const row of ledgerEntries) {
    lines.push(
      [
        formatDateBR(row.date),
        row.kind === 'sale' ? 'Venda' : 'Pagamento',
        row.description,
        row.details,
        row.dueDate ? formatDateBR(row.dueDate) : '—',
        row.debitCents > 0 ? formatBRL(row.debitCents) : '—',
        row.creditCents > 0 ? formatBRL(row.creditCents) : '—',
        formatBRL(row.runningBalanceCents),
      ]
        .map(escapeCsvCell)
        .join(';')
    );
  }

  return '\uFEFF' + lines.join('\n');
}

export function getGreetingByHour(now: Date = new Date()): 'Bom dia' | 'Boa tarde' | 'Boa noite' {
  const hour = now.getHours();
  if (hour >= 5 && hour < 12) return 'Bom dia';
  if (hour >= 12 && hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

export function buildWhatsAppDebtSummary(
  statement: CustomerStatement,
  workspaceName?: string,
  workspacePixKeyOrNow?: string | Date,
  nowArg?: Date
): string {
  const company = workspaceName?.trim() || 'Minha Empresa';
  const customerName = statement.summary.customer.name.trim();
  const totalDueCents = Math.max(0, statement.summary.balanceDueCents);
  const pixKey = typeof workspacePixKeyOrNow === 'string' ? workspacePixKeyOrNow.trim() : '';
  const now = workspacePixKeyOrNow instanceof Date ? workspacePixKeyOrNow : (nowArg ?? new Date());
  const greeting = getGreetingByHour(now);
  const greetingLine = customerName
    ? `${greeting}, ${customerName}, tudo bem? Estou enviando seu extrato desse mês. Obrigado!`
    : `${greeting}, tudo bem? Estou enviando seu extrato desse mês. Obrigado!`;

  const lines = [
    `${company} - Extrato`,
    '',
    greetingLine,
    '',
    `Valor total: ${formatBRL(totalDueCents)}`,
  ];

  if (pixKey) {
    lines.push(`PIX: ${pixKey}`);
  }

  return lines.join('\n');
}

export function buildDuplicateProductName(sourceName: string, existingNames: string[] = []): string {
  const trimmed = sourceName.trim() || 'Produto';
  const base = trimmed.replace(/\s+\(cópia(?:\s+\d+)?\)$/i, '').trim() || trimmed;
  const taken = new Set(existingNames.map((n) => n.trim().toLowerCase()).filter(Boolean));

  const firstSuffix = ' (cópia)';
  const firstCandidate = `${base.slice(0, Math.max(1, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX - firstSuffix.length))}${firstSuffix}`;
  if (!taken.has(firstCandidate.toLowerCase())) {
    return firstCandidate;
  }

  for (let i = 2; i < 1000; i += 1) {
    const suffix = ` (cópia ${i})`;
    const candidate = `${base.slice(0, Math.max(1, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX - suffix.length))}${suffix}`;
    if (!taken.has(candidate.toLowerCase())) {
      return candidate;
    }
  }

  return firstCandidate;
}

