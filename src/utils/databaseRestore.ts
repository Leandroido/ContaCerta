import { BLUEPRINT_LIMITS, isValidKitPricingMode } from '@/src/utils/constants';
import { isValidMeasureUnit, normalizeCustomUnitCode } from '@/src/utils/unitConversion';
import { isValidId, normalizePaymentMethodCode } from '@/src/utils/validators';
import type {
  Customer,
  CustomUnit,
  Ingredient,
  IngredientPriceHistoryEntry,
  KitItem,
  MeasureUnit,
  Payment,
  Product,
  ProductCategory,
  RecipeItem,
  Sale,
  SaleItem,
  Workspace,
  WorkspacePaymentMethod,
} from '@/src/types/ledger';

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

function sanitizeCsvValue(raw: string): string {
  let val = raw.trim();
  if (val.startsWith('"') && val.endsWith('"') && val.length >= 2) {
    val = val.slice(1, -1).replace(/""/g, '"');
  }
  if (/^'[=+\-@]/.test(val)) {
    val = val.slice(1);
  }
  return val.trim();
}

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ';' && !inQuotes) {
      cells.push(sanitizeCsvValue(current));
      current = '';
    } else {
      current += char;
    }
  }
  cells.push(sanitizeCsvValue(current));
  return cells;
}

export function parseWorkspaceCsvBackup(csvContent: string): ParsedWorkspaceBackup {
  const cleanContent = csvContent.replace(/^\uFEFF/, '');
  const rawLines = cleanContent.split(/\r?\n/);
  const warnings: string[] = [];

  let currentSection: string | null = null;
  let sectionHeaders: string[] = [];

  const result: ParsedWorkspaceBackup = {
    products: [],
    categories: [],
    customUnits: [],
    paymentMethods: [],
    ingredients: [],
    recipeItems: [],
    kitItems: [],
    ingredientPriceHistory: [],
    customers: [],
    sales: [],
    saleItems: [],
    payments: [],
    summary: {
      totalEntities: 0,
      counts: {},
    },
    warnings,
  };

  const getCol = (cells: string[], name: string, fallbackIdx = -1): string => {
    const idx = sectionHeaders.indexOf(name);
    if (idx >= 0 && idx < cells.length) return cells[idx];
    if (fallbackIdx >= 0 && fallbackIdx < cells.length) return cells[fallbackIdx];
    return '';
  };

  const parseNumber = (val: string, fallback = 0): number => {
    const num = Number(val.replace(',', '.'));
    return Number.isFinite(num) ? num : fallback;
  };

  const parsePositiveInt = (val: string): number => {
    const num = parseInt(val, 10);
    return Number.isFinite(num) && num >= 0 ? num : 0;
  };

  for (let lineIndex = 0; lineIndex < rawLines.length; lineIndex += 1) {
    const rawLine = rawLines[lineIndex].trim();
    if (!rawLine) continue;

    if (rawLine.startsWith('"BACKUP COMPLETO DO BANCO DE DADOS"') || rawLine.startsWith('BACKUP COMPLETO DO BANCO DE DADOS')) {
      const cells = parseCsvLine(rawLine);
      result.metadata = {
        workspaceName: cells[1] || 'Empresa',
        exportDate: cells[2]?.replace(/^Data:\s*/i, '') || '',
      };
      continue;
    }

    if (rawLine.startsWith('[') && rawLine.endsWith(']')) {
      currentSection = rawLine.slice(1, -1).trim();
      sectionHeaders = [];
      continue;
    }

    if (!currentSection) continue;

    const cells = parseCsvLine(rawLine);
    if (sectionHeaders.length === 0) {
      sectionHeaders = cells.map((c) => c.toLowerCase());
      continue;
    }

    const rowNum = lineIndex + 1;

    switch (currentSection) {
      case 'EMPRESA': {
        const id = getCol(cells, 'id', 0);
        const name = getCol(cells, 'name', 2);
        if (id && isValidId(id)) {
          result.workspace = {
            id,
            ownerId: getCol(cells, 'owner_id', 1),
            name: name || 'Empresa Importada',
            pixKey: getCol(cells, 'pix_key', 3),
            createdAtMs: parsePositiveInt(getCol(cells, 'created_at_ms', 4)) || Date.now(),
            updatedAtMs: parsePositiveInt(getCol(cells, 'updated_at_ms', 5)) || Date.now(),
          };
        }
        break;
      }

      case 'CATEGORIAS': {
        const id = getCol(cells, 'id', 0);
        const name = getCol(cells, 'name', 1).slice(0, BLUEPRINT_LIMITS.PRODUCT_CATEGORY_MAX);
        if (!id || !isValidId(id) || !name) {
          warnings.push(`Linha ${rowNum}: categoria com identificador ou nome inválido ignorada.`);
          break;
        }
        result.categories.push({
          id,
          ownerId: getCol(cells, 'owner_id', 2),
          name,
          createdAtMs: parsePositiveInt(getCol(cells, 'created_at_ms', 3)) || Date.now(),
          updatedAtMs: parsePositiveInt(getCol(cells, 'updated_at_ms', 4)) || Date.now(),
        });
        break;
      }

      case 'UNIDADES_PERSONALIZADAS': {
        const id = getCol(cells, 'id', 0);
        const code = normalizeCustomUnitCode(getCol(cells, 'code', 1));
        const label = getCol(cells, 'label', 2).slice(0, 40) || code;
        if (!id || !isValidId(id) || !code || !isValidMeasureUnit(code)) {
          warnings.push(`Linha ${rowNum}: unidade personalizada com sigla inválida "${code}" ignorada.`);
          break;
        }

        const rawConvQty = getCol(cells, 'conversion_quantity', 3);
        const rawConvBase = getCol(cells, 'conversion_base_unit', 4);
        const parsedConvQty = rawConvQty ? parseNumber(rawConvQty) : undefined;
        const normalizedBase = rawConvBase ? normalizeCustomUnitCode(rawConvBase) : undefined;

        const customUnit: CustomUnit = {
          id,
          ownerId: getCol(cells, 'owner_id', 5) || getCol(cells, 'owner_id', 3),
          code,
          label,
          createdAtMs: parsePositiveInt(getCol(cells, 'created_at_ms', 6) || getCol(cells, 'created_at_ms', 4)) || Date.now(),
          updatedAtMs: parsePositiveInt(getCol(cells, 'updated_at_ms', 7) || getCol(cells, 'updated_at_ms', 5)) || Date.now(),
        };

        if (
          parsedConvQty !== undefined &&
          parsedConvQty > 0 &&
          normalizedBase &&
          isValidMeasureUnit(normalizedBase) &&
          normalizedBase !== code
        ) {
          customUnit.conversionQuantity = parsedConvQty;
          customUnit.conversionBaseUnit = normalizedBase;
        }

        result.customUnits.push(customUnit);
        break;
      }

      case 'FORMAS_PAGAMENTO': {
        const id = getCol(cells, 'id', 0);
        const label = getCol(cells, 'label', 2).slice(0, BLUEPRINT_LIMITS.PAYMENT_METHOD_LABEL_MAX);
        const code = normalizePaymentMethodCode(getCol(cells, 'code', 1) || label);
        if (!id || !isValidId(id) || !code || !label) {
          warnings.push(`Linha ${rowNum}: forma de pagamento inválida ignorada.`);
          break;
        }
        result.paymentMethods.push({
          id,
          code,
          label,
          active: getCol(cells, 'active', 3).toLowerCase() !== 'false',
          ownerId: getCol(cells, 'owner_id', 4),
          createdAtMs: parsePositiveInt(getCol(cells, 'created_at_ms', 5)) || Date.now(),
          updatedAtMs: parsePositiveInt(getCol(cells, 'updated_at_ms', 6)) || Date.now(),
        });
        break;
      }

      case 'PRODUTOS': {
        const id = getCol(cells, 'id', 0);
        const name = getCol(cells, 'name', 1).slice(0, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX);
        const sku = getCol(cells, 'sku', 2).slice(0, BLUEPRINT_LIMITS.PRODUCT_SKU_MAX);
        const category = getCol(cells, 'category', 3).slice(0, BLUEPRINT_LIMITS.PRODUCT_CATEGORY_MAX) || 'Geral';
        const unit = getCol(cells, 'unit', 4).slice(0, BLUEPRINT_LIMITS.PRODUCT_UNIT_MAX) || 'un';
        const unitPriceCents = parsePositiveInt(getCol(cells, 'unit_price_cents', 5));
        if (!id || !isValidId(id) || !name) {
          warnings.push(`Linha ${rowNum}: produto com dados essenciais ausentes ignorado.`);
          break;
        }

        const costRaw = getCol(cells, 'cost_price_cents', 7);
        const costPriceCents = costRaw !== '' ? parsePositiveInt(costRaw) : undefined;
        const yieldRaw = getCol(cells, 'recipe_yield', 9);
        const recipeYield = yieldRaw !== '' ? parseNumber(yieldRaw) : undefined;
        const recipeCompletedRaw = getCol(cells, 'recipe_completed', 10);
        const recipeNotesRaw = getCol(cells, 'recipe_notes', 11);
        const isKitRaw = getCol(cells, 'is_kit', 12);
        const kitModeRaw = getCol(cells, 'kit_pricing_mode', 13);

        const prod: Product = {
          id,
          name,
          sku,
          category,
          unit,
          unitPriceCents,
          active: getCol(cells, 'active', 14).toLowerCase() !== 'false',
          showInSales: getCol(cells, 'show_in_sales', 15).toLowerCase() !== 'false',
          ownerId: getCol(cells, 'owner_id', 16),
          createdAtMs: parsePositiveInt(getCol(cells, 'created_at_ms', 17)) || Date.now(),
          updatedAtMs: parsePositiveInt(getCol(cells, 'updated_at_ms', 18)) || Date.now(),
        };
        if (costPriceCents !== undefined) prod.costPriceCents = costPriceCents;
        if (recipeYield !== undefined && recipeYield > 0) prod.recipeYield = recipeYield;
        if (recipeCompletedRaw === 'true') prod.recipeCompleted = true;
        if (recipeNotesRaw) prod.recipeNotes = recipeNotesRaw.slice(0, BLUEPRINT_LIMITS.PRODUCT_RECIPE_NOTES_MAX);
        if (isKitRaw === 'true') prod.isKit = true;
        if (isValidKitPricingMode(kitModeRaw)) prod.kitPricingMode = kitModeRaw;

        result.products.push(prod);
        break;
      }

      case 'INGREDIENTES': {
        const id = getCol(cells, 'id', 0);
        const name = getCol(cells, 'name', 1).slice(0, BLUEPRINT_LIMITS.INGREDIENT_NAME_MAX);
        const rawUnit = getCol(cells, 'unit', 2);
        const unit: MeasureUnit = isValidMeasureUnit(rawUnit) ? rawUnit : 'un';
        const qty = parseNumber(getCol(cells, 'package_quantity', 3), 1);
        const priceCents = parsePositiveInt(getCol(cells, 'package_price_cents', 4));
        if (!id || !isValidId(id) || !name) {
          warnings.push(`Linha ${rowNum}: ingrediente inválido ignorado.`);
          break;
        }
        result.ingredients.push({
          id,
          name,
          unit,
          packageQuantity: qty > 0 ? qty : 1,
          packagePriceCents: priceCents,
          notes: getCol(cells, 'notes', 6).slice(0, BLUEPRINT_LIMITS.INGREDIENT_NOTES_MAX),
          ownerId: getCol(cells, 'owner_id', 7),
          createdAtMs: parsePositiveInt(getCol(cells, 'created_at_ms', 8)) || Date.now(),
          updatedAtMs: parsePositiveInt(getCol(cells, 'updated_at_ms', 9)) || Date.now(),
        });
        break;
      }

      case 'RECEITAS_ITENS': {
        const id = getCol(cells, 'id', 0);
        const productId = getCol(cells, 'product_id', 1);
        const ingredientId = getCol(cells, 'ingredient_id', 2);
        const qty = parseNumber(getCol(cells, 'quantity', 4), 1);
        const rawUnit = getCol(cells, 'unit', 5);
        const unit: MeasureUnit = isValidMeasureUnit(rawUnit) ? rawUnit : 'un';
        if (!id || !isValidId(id) || !productId || !ingredientId) {
          warnings.push(`Linha ${rowNum}: item de receita com referências inválidas ignorado.`);
          break;
        }
        result.recipeItems.push({
          id,
          productId,
          ingredientId,
          ingredientNameSnapshot: getCol(cells, 'ingredient_name_snapshot', 3).slice(0, BLUEPRINT_LIMITS.INGREDIENT_NAME_MAX),
          quantity: qty > 0 ? qty : 1,
          unit,
          ownerId: getCol(cells, 'owner_id', 6),
          createdAtMs: parsePositiveInt(getCol(cells, 'created_at_ms', 7)) || Date.now(),
          updatedAtMs: parsePositiveInt(getCol(cells, 'updated_at_ms', 8)) || Date.now(),
        });
        break;
      }

      case 'KITS_ITENS': {
        const id = getCol(cells, 'id', 0);
        const kitProductId = getCol(cells, 'kit_product_id', 1);
        const componentProductId = getCol(cells, 'component_product_id', 2);
        const qty = parseNumber(getCol(cells, 'quantity', 5), 1);
        if (!id || !isValidId(id) || !kitProductId || !componentProductId) {
          warnings.push(`Linha ${rowNum}: item de kit com referências inválidas ignorado.`);
          break;
        }
        result.kitItems.push({
          id,
          kitProductId,
          componentProductId,
          componentProductNameSnapshot: getCol(cells, 'component_product_name_snapshot', 3).slice(0, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX),
          componentUnitSnapshot: getCol(cells, 'component_unit_snapshot', 4).slice(0, BLUEPRINT_LIMITS.PRODUCT_UNIT_MAX) || 'un',
          quantity: qty > 0 ? qty : 1,
          ownerId: getCol(cells, 'owner_id', 6),
          createdAtMs: parsePositiveInt(getCol(cells, 'created_at_ms', 7)) || Date.now(),
          updatedAtMs: parsePositiveInt(getCol(cells, 'updated_at_ms', 8)) || Date.now(),
        });
        break;
      }

      case 'HISTORICO_PRECOS_INGREDIENTES': {
        const id = getCol(cells, 'id', 0);
        const ingredientId = getCol(cells, 'ingredient_id', 1);
        const rawUnit = getCol(cells, 'unit', 3);
        const unit: MeasureUnit = isValidMeasureUnit(rawUnit) ? rawUnit : 'un';
        const qty = parseNumber(getCol(cells, 'package_quantity', 4), 1);
        const priceCents = parsePositiveInt(getCol(cells, 'package_price_cents', 5));
        const recordedDate = getCol(cells, 'recorded_date', 6);
        if (!id || !isValidId(id) || !ingredientId) {
          warnings.push(`Linha ${rowNum}: registro de histórico de preço inválido ignorado.`);
          break;
        }
        result.ingredientPriceHistory.push({
          id,
          ingredientId,
          ingredientNameSnapshot: getCol(cells, 'ingredient_name_snapshot', 2).slice(0, BLUEPRINT_LIMITS.INGREDIENT_NAME_MAX),
          unit,
          packageQuantity: qty > 0 ? qty : 1,
          packagePriceCents: priceCents,
          recordedDate: BLUEPRINT_LIMITS.ISO_DATE_PATTERN.test(recordedDate) ? recordedDate : '2026-01-01',
          notes: getCol(cells, 'notes', 7).slice(0, BLUEPRINT_LIMITS.INGREDIENT_NOTES_MAX),
          ownerId: getCol(cells, 'owner_id', 8),
          createdAtMs: parsePositiveInt(getCol(cells, 'created_at_ms', 9)) || Date.now(),
        });
        break;
      }

      case 'CLIENTES': {
        const id = getCol(cells, 'id', 0);
        const name = getCol(cells, 'name', 1).slice(0, BLUEPRINT_LIMITS.CUSTOMER_NAME_MAX);
        if (!id || !isValidId(id) || !name) {
          warnings.push(`Linha ${rowNum}: cliente sem nome ou ID válido ignorado.`);
          break;
        }

        const rawContactDate = getCol(cells, 'last_contact_date', 8);
        const rawContactNote = getCol(cells, 'last_contact_note', 9);

        const customer: Customer = {
          id,
          name,
          phone: getCol(cells, 'phone', 2).slice(0, BLUEPRINT_LIMITS.CUSTOMER_PHONE_MAX),
          document: getCol(cells, 'document', 3).slice(0, BLUEPRINT_LIMITS.CUSTOMER_DOCUMENT_MAX),
          address: getCol(cells, 'address', 4).slice(0, BLUEPRINT_LIMITS.CUSTOMER_ADDRESS_MAX),
          notes: getCol(cells, 'notes', 5).slice(0, BLUEPRINT_LIMITS.CUSTOMER_NOTES_MAX),
          creditLimitCents: parsePositiveInt(getCol(cells, 'credit_limit_cents', 6)),
          ownerId: getCol(cells, 'owner_id', 10) || getCol(cells, 'owner_id', 8),
          createdAtMs: parsePositiveInt(getCol(cells, 'created_at_ms', 11) || getCol(cells, 'created_at_ms', 9)) || Date.now(),
          updatedAtMs: parsePositiveInt(getCol(cells, 'updated_at_ms', 12) || getCol(cells, 'updated_at_ms', 10)) || Date.now(),
        };

        if (rawContactDate && BLUEPRINT_LIMITS.ISO_DATE_PATTERN.test(rawContactDate)) {
          customer.lastContactDate = rawContactDate;
        }
        if (rawContactNote) {
          customer.lastContactNote = rawContactNote.slice(0, BLUEPRINT_LIMITS.CUSTOMER_CONTACT_NOTE_MAX);
        }

        result.customers.push(customer);
        break;
      }

      case 'VENDAS': {
        const id = getCol(cells, 'id', 0);
        const customerId = getCol(cells, 'customer_id', 1);
        const saleDate = getCol(cells, 'sale_date', 3);
        const dueDate = getCol(cells, 'due_date', 4);
        const totalCents = parsePositiveInt(getCol(cells, 'total_cents', 7));
        if (!id || !isValidId(id) || !customerId || !BLUEPRINT_LIMITS.ISO_DATE_PATTERN.test(saleDate)) {
          warnings.push(`Linha ${rowNum}: venda com datas ou identificador inválidos ignorada.`);
          break;
        }
        const costRaw = getCol(cells, 'cost_total_cents', 6);
        const costTotalCents = costRaw !== '' ? parsePositiveInt(costRaw) : undefined;
        const statusRaw = getCol(cells, 'status', 10);

        const sale: Sale = {
          id,
          customerId,
          customerNameSnapshot: getCol(cells, 'customer_name_snapshot', 2).slice(0, BLUEPRINT_LIMITS.CUSTOMER_NAME_MAX),
          saleDate,
          dueDate: BLUEPRINT_LIMITS.ISO_DATE_PATTERN.test(dueDate) ? dueDate : saleDate,
          discountCents: parsePositiveInt(getCol(cells, 'discount_cents', 5)),
          totalCents,
          itemCount: parsePositiveInt(getCol(cells, 'item_count', 9)) || 1,
          status: statusRaw === 'cancelled' ? 'cancelled' : 'open',
          notes: getCol(cells, 'notes', 11).slice(0, BLUEPRINT_LIMITS.SALE_NOTES_MAX),
          ownerId: getCol(cells, 'owner_id', 12),
          createdAtMs: parsePositiveInt(getCol(cells, 'created_at_ms', 13)) || Date.now(),
          updatedAtMs: parsePositiveInt(getCol(cells, 'updated_at_ms', 14)) || Date.now(),
        };
        if (costTotalCents !== undefined) sale.costTotalCents = costTotalCents;
        result.sales.push(sale);
        break;
      }

      case 'ITENS_VENDIDOS': {
        const id = getCol(cells, 'id', 0);
        const saleId = getCol(cells, 'sale_id', 1);
        const customerId = getCol(cells, 'customer_id', 2);
        const productId = getCol(cells, 'product_id', 3);
        const qty = parseNumber(getCol(cells, 'quantity', 6), 1);
        const unitPriceCents = parsePositiveInt(getCol(cells, 'unit_price_cents', 7));
        const subtotalCents = parsePositiveInt(getCol(cells, 'subtotal_cents', 8));
        if (!id || !isValidId(id) || !saleId || !productId) {
          warnings.push(`Linha ${rowNum}: item de venda inválido ignorado.`);
          break;
        }
        const unitCostRaw = getCol(cells, 'unit_cost_cents', 9);
        const costSubRaw = getCol(cells, 'cost_subtotal_cents', 10);

        const saleItem: SaleItem = {
          id,
          saleId,
          customerId,
          productId,
          productNameSnapshot: getCol(cells, 'product_name_snapshot', 4).slice(0, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX),
          unitSnapshot: getCol(cells, 'unit_snapshot', 5).slice(0, BLUEPRINT_LIMITS.PRODUCT_UNIT_MAX) || 'un',
          quantity: qty > 0 ? qty : 1,
          unitPriceCents,
          subtotalCents: subtotalCents || Math.round(qty * unitPriceCents),
          saleDate: getCol(cells, 'sale_date', 11) || '2026-01-01',
          dueDate: getCol(cells, 'due_date', 12) || '2026-01-01',
          ownerId: getCol(cells, 'owner_id', 13),
          createdAtMs: parsePositiveInt(getCol(cells, 'created_at_ms', 14)) || Date.now(),
        };
        if (unitCostRaw !== '') saleItem.unitCostCents = parsePositiveInt(unitCostRaw);
        if (costSubRaw !== '') saleItem.costSubtotalCents = parsePositiveInt(costSubRaw);
        result.saleItems.push(saleItem);
        break;
      }

      case 'PAGAMENTOS': {
        const id = getCol(cells, 'id', 0);
        const customerId = getCol(cells, 'customer_id', 1);
        const amountCents = parsePositiveInt(getCol(cells, 'amount_cents', 2));
        const paymentDate = getCol(cells, 'payment_date', 4);
        if (!id || !isValidId(id) || !customerId || amountCents <= 0) {
          warnings.push(`Linha ${rowNum}: pagamento inválido ignorado.`);
          break;
        }
        result.payments.push({
          id,
          customerId,
          amountCents,
          paymentDate: BLUEPRINT_LIMITS.ISO_DATE_PATTERN.test(paymentDate) ? paymentDate : '2026-01-01',
          method: (getCol(cells, 'method', 5) || 'dinheiro') as Payment['method'],
          notes: getCol(cells, 'notes', 6).slice(0, BLUEPRINT_LIMITS.PAYMENT_NOTES_MAX),
          ownerId: getCol(cells, 'owner_id', 7),
          createdAtMs: parsePositiveInt(getCol(cells, 'created_at_ms', 8)) || Date.now(),
        });
        break;
      }

      default:
        break;
    }
  }

  const counts: Record<string, number> = {
    products: result.products.length,
    categories: result.categories.length,
    customUnits: result.customUnits.length,
    paymentMethods: result.paymentMethods.length,
    ingredients: result.ingredients.length,
    recipeItems: result.recipeItems.length,
    kitItems: result.kitItems.length,
    ingredientPriceHistory: result.ingredientPriceHistory.length,
    customers: result.customers.length,
    sales: result.sales.length,
    saleItems: result.saleItems.length,
    payments: result.payments.length,
  };

  const totalEntities = Object.values(counts).reduce((a, b) => a + b, 0);
  result.summary = { totalEntities, counts };

  return result;
}
