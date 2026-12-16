import {
  BLUEPRINT_LIMITS,
  DEFAULT_PAYMENT_METHODS,
  isValidKitPricingMode,
  MASTER_USER_EMAIL,
  PAYMENT_METHOD_LABELS,
  VALID_PAYMENT_METHODS,
} from '@/src/utils/constants';
import { calculateLineSubtotalCents, getTodayISODate } from '@/src/utils/formatters';
import {
  areUnitsCompatible,
  convertQuantityBetweenUnits,
  isValidMeasureUnit,
  type CustomUnitConversionSpec,
} from '@/src/utils/unitConversion';
import type {
  CustomerInput,
  Ingredient,
  IngredientInput,
  KitItem,
  KitItemInput,
  KitPricingMode,
  PaymentInput,
  PaymentMethod,
  PlatformAdmin,
  PlatformAdminInput,
  Product,
  ProductCategory,
  ProductCategoryInput,
  ProductInput,
  RecipeCostSummary,
  RecipeItemInput,
  RecipeLineCostBreakdown,
  SaleInput,
  WorkspacePaymentMethod,
  WorkspacePaymentMethodInput,
} from '@/src/types/ledger';

export type { RecipeCostSummary, RecipeLineCostBreakdown };

export function isValidId(id?: string): boolean {
  return (
    typeof id === 'string' &&
    id.trim().length >= 1 &&
    id.trim().length <= BLUEPRINT_LIMITS.ID_MAX &&
    BLUEPRINT_LIMITS.ID_PATTERN.test(id.trim())
  );
}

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

/** Calcula o custo proporcional de uma linha de ingrediente convertendo unidades compatíveis. */
export function computeIngredientLineCost(
  recipeQuantity: number,
  recipeUnit: string,
  ingredient: Pick<Ingredient, 'unit' | 'packageQuantity' | 'packagePriceCents'>,
  customUnits: ReadonlyArray<CustomUnitConversionSpec> = []
): { compatible: boolean; exactCents: number; roundedCents: number } {
  if (
    !Number.isFinite(recipeQuantity) ||
    recipeQuantity <= 0 ||
    !Number.isFinite(ingredient.packageQuantity) ||
    ingredient.packageQuantity <= 0 ||
    !Number.isFinite(ingredient.packagePriceCents) ||
    ingredient.packagePriceCents < 0
  ) {
    return {
      compatible: areUnitsCompatible(recipeUnit, ingredient.unit, customUnits),
      exactCents: 0,
      roundedCents: 0,
    };
  }

  const convertedQty = convertQuantityBetweenUnits(recipeQuantity, recipeUnit, ingredient.unit, customUnits);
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


export function computeRecipeCostSummary(
  recipeLines: Array<{ ingredientId: string; quantity: number; unit: string }>,
  ingredientsById: Map<string, Ingredient>,
  recipeYield: number = 1,
  customUnits: ReadonlyArray<CustomUnitConversionSpec> = []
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

    const res = computeIngredientLineCost(line.quantity, line.unit, ingredient, customUnits);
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

export function computeKitPricingSummary(
  kitLines: Array<{ componentProductId: string; quantity: number }>,
  productsById: Map<string, Product>,
  pricingMode: KitPricingMode = 'sum',
  ingredientLines: ReadonlyArray<{ ingredientId: string; quantity: number; unit: string }> = [],
  ingredientsById: Map<string, Ingredient> = new Map(),
  customUnits: ReadonlyArray<CustomUnitConversionSpec> = []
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
      ? computeRecipeCostSummary([...ingredientLines], ingredientsById, 1, customUnits)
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
  recipeYield: number,
  customUnits: ReadonlyArray<CustomUnitConversionSpec> = []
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
    if (!areUnitsCompatible(line.unit, ingredient.unit, customUnits)) {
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
