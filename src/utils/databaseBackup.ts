import { formatBRL, getTodayISODate } from '@/src/utils/formatters';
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

export interface WorkspaceBackupPayload {
  workspace: Workspace | null;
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
}

function escapeCsvCell(value: string | number | boolean): string {
  const str = String(value);
  const safe = /^[=+\-@]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

function csvRow(cells: Array<string | number | boolean>): string {
  return cells.map(escapeCsvCell).join(';');
}

function escapeSqlString(value: string): string {
  return `'${value
    .replace(/\u0000/g, '')
    .replace(/'/g, "''")
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n')}'`;
}

export function buildWorkspaceSlug(name: string | undefined): string {
  return (
    (name ?? 'empresa')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'empresa'
  );
}

export function buildWorkspaceCsvBackup(payload: WorkspaceBackupPayload): string {
  const {
    workspace,
    products,
    categories = [],
    customUnits = [],
    paymentMethods = [],
    ingredients = [],
    ingredientPriceHistory = [],
    recipeItems = [],
    kitItems = [],
    customers,
    sales,
    saleItems,
    payments,
  } = payload;
  const exportDate = getTodayISODate();
  const lines: string[] = [];

  lines.push(csvRow(['BACKUP COMPLETO DO BANCO DE DADOS', workspace?.name ?? 'Empresa', `Data: ${exportDate}`]));
  lines.push('');

  lines.push('[EMPRESA]');
  lines.push(csvRow(['id', 'owner_id', 'name', 'pix_key', 'created_at_ms', 'updated_at_ms']));
  if (workspace) {
    lines.push(csvRow([workspace.id, workspace.ownerId, workspace.name, workspace.pixKey ?? '', workspace.createdAtMs, workspace.updatedAtMs]));
  }
  lines.push('');

  lines.push('[PRODUTOS]');
  lines.push(
    csvRow([
      'id',
      'name',
      'sku',
      'category',
      'unit',
      'unit_price_cents',
      'unit_price_brl',
      'cost_price_cents',
      'cost_price_brl',
      'recipe_yield',
      'recipe_completed',
      'recipe_notes',
      'is_kit',
      'kit_pricing_mode',
      'active',
      'show_in_sales',
      'owner_id',
      'created_at_ms',
      'updated_at_ms',
    ])
  );
  for (const p of products) {
    lines.push(
      csvRow([
        p.id,
        p.name,
        p.sku,
        p.category,
        p.unit,
        p.unitPriceCents,
        formatBRL(p.unitPriceCents),
        p.costPriceCents ?? '',
        p.costPriceCents !== undefined ? formatBRL(p.costPriceCents) : '',
        p.recipeYield ?? '',
        p.recipeCompleted !== undefined ? (p.recipeCompleted ? 'true' : 'false') : '',
        p.recipeNotes ?? '',
        p.isKit ? 'true' : 'false',
        p.kitPricingMode ?? '',
        p.active ? 'true' : 'false',
        p.showInSales !== false ? 'true' : 'false',
        p.ownerId,
        p.createdAtMs,
        p.updatedAtMs,
      ])
    );
  }
  lines.push('');

  if (categories.length > 0) {
    lines.push('[CATEGORIAS]');
    lines.push(csvRow(['id', 'name', 'owner_id', 'created_at_ms', 'updated_at_ms']));
    for (const cat of categories) {
      lines.push(csvRow([cat.id, cat.name, cat.ownerId, cat.createdAtMs, cat.updatedAtMs]));
    }
    lines.push('');
  }

  if (customUnits.length > 0) {
    lines.push('[UNIDADES_PERSONALIZADAS]');
    lines.push(
      csvRow(['id', 'code', 'label', 'conversion_quantity', 'conversion_base_unit', 'owner_id', 'created_at_ms', 'updated_at_ms'])
    );
    for (const u of customUnits) {
      lines.push(
        csvRow([
          u.id,
          u.code,
          u.label,
          u.conversionQuantity ?? '',
          u.conversionBaseUnit ?? '',
          u.ownerId,
          u.createdAtMs,
          u.updatedAtMs,
        ])
      );
    }
    lines.push('');
  }

  if (paymentMethods.length > 0) {
    lines.push('[FORMAS_PAGAMENTO]');
    lines.push(csvRow(['id', 'code', 'label', 'active', 'owner_id', 'created_at_ms', 'updated_at_ms']));
    for (const pm of paymentMethods) {
      lines.push(
        csvRow([pm.id, pm.code, pm.label, pm.active ? 'true' : 'false', pm.ownerId, pm.createdAtMs, pm.updatedAtMs])
      );
    }
    lines.push('');
  }

  if (ingredients.length > 0) {
    lines.push('[INGREDIENTES]');
    lines.push(csvRow(['id', 'name', 'unit', 'package_quantity', 'package_price_cents', 'package_price_brl', 'notes', 'owner_id', 'created_at_ms', 'updated_at_ms']));
    for (const ing of ingredients) {
      lines.push(
        csvRow([
          ing.id,
          ing.name,
          ing.unit,
          ing.packageQuantity,
          ing.packagePriceCents,
          formatBRL(ing.packagePriceCents),
          ing.notes,
          ing.ownerId,
          ing.createdAtMs,
          ing.updatedAtMs,
        ])
      );
    }
    lines.push('');
  }

  if (kitItems.length > 0) {
    lines.push('[KITS_ITENS]');
    lines.push(
      csvRow([
        'id',
        'kit_product_id',
        'component_product_id',
        'component_product_name_snapshot',
        'component_unit_snapshot',
        'quantity',
        'owner_id',
        'created_at_ms',
        'updated_at_ms',
      ])
    );
    for (const k of kitItems) {
      lines.push(
        csvRow([
          k.id,
          k.kitProductId,
          k.componentProductId,
          k.componentProductNameSnapshot,
          k.componentUnitSnapshot,
          k.quantity,
          k.ownerId,
          k.createdAtMs,
          k.updatedAtMs,
        ])
      );
    }
    lines.push('');
  }

  if (ingredientPriceHistory.length > 0) {
    lines.push('[HISTORICO_PRECOS_INGREDIENTES]');
    lines.push(csvRow(['id', 'ingredient_id', 'ingredient_name_snapshot', 'unit', 'package_quantity', 'package_price_cents', 'recorded_date', 'notes', 'owner_id', 'created_at_ms']));
    for (const h of ingredientPriceHistory) {
      lines.push(
        csvRow([
          h.id,
          h.ingredientId,
          h.ingredientNameSnapshot,
          h.unit,
          h.packageQuantity,
          h.packagePriceCents,
          h.recordedDate,
          h.notes,
          h.ownerId,
          h.createdAtMs,
        ])
      );
    }
    lines.push('');
  }

  if (recipeItems.length > 0) {
    lines.push('[RECEITAS_ITENS]');
    lines.push(csvRow(['id', 'product_id', 'ingredient_id', 'ingredient_name_snapshot', 'quantity', 'unit', 'owner_id', 'created_at_ms', 'updated_at_ms']));
    for (const r of recipeItems) {
      lines.push(
        csvRow([
          r.id,
          r.productId,
          r.ingredientId,
          r.ingredientNameSnapshot,
          r.quantity,
          r.unit,
          r.ownerId,
          r.createdAtMs,
          r.updatedAtMs,
        ])
      );
    }
    lines.push('');
  }

  lines.push('[CLIENTES]');
  lines.push(
    csvRow([
      'id',
      'name',
      'phone',
      'document',
      'address',
      'notes',
      'credit_limit_cents',
      'credit_limit_brl',
      'last_contact_date',
      'last_contact_note',
      'owner_id',
      'created_at_ms',
      'updated_at_ms',
    ])
  );
  for (const c of customers) {
    lines.push(
      csvRow([
        c.id,
        c.name,
        c.phone,
        c.document,
        c.address,
        c.notes,
        c.creditLimitCents,
        formatBRL(c.creditLimitCents),
        c.lastContactDate ?? '',
        c.lastContactNote ?? '',
        c.ownerId,
        c.createdAtMs,
        c.updatedAtMs,
      ])
    );
  }
  lines.push('');

  lines.push('[VENDAS]');
  lines.push(csvRow(['id', 'customer_id', 'customer_name_snapshot', 'sale_date', 'due_date', 'discount_cents', 'cost_total_cents', 'total_cents', 'total_brl', 'item_count', 'status', 'notes', 'owner_id', 'created_at_ms', 'updated_at_ms']));
  for (const s of sales) {
    lines.push(
      csvRow([
        s.id,
        s.customerId,
        s.customerNameSnapshot,
        s.saleDate,
        s.dueDate,
        s.discountCents ?? 0,
        s.costTotalCents ?? '',
        s.totalCents,
        formatBRL(s.totalCents),
        s.itemCount,
        s.status,
        s.notes,
        s.ownerId,
        s.createdAtMs,
        s.updatedAtMs,
      ])
    );
  }
  lines.push('');

  lines.push('[ITENS_VENDIDOS]');
  lines.push(csvRow(['id', 'sale_id', 'customer_id', 'product_id', 'product_name_snapshot', 'unit_snapshot', 'quantity', 'unit_price_cents', 'subtotal_cents', 'unit_cost_cents', 'cost_subtotal_cents', 'sale_date', 'due_date', 'owner_id', 'created_at_ms']));
  for (const item of saleItems) {
    lines.push(
      csvRow([
        item.id,
        item.saleId,
        item.customerId,
        item.productId,
        item.productNameSnapshot,
        item.unitSnapshot,
        item.quantity,
        item.unitPriceCents,
        item.subtotalCents,
        item.unitCostCents ?? '',
        item.costSubtotalCents ?? '',
        item.saleDate,
        item.dueDate,
        item.ownerId,
        item.createdAtMs,
      ])
    );
  }
  lines.push('');

  lines.push('[PAGAMENTOS]');
  lines.push(csvRow(['id', 'customer_id', 'amount_cents', 'amount_brl', 'payment_date', 'method', 'notes', 'owner_id', 'created_at_ms']));
  for (const pay of payments) {
    lines.push(
      csvRow([
        pay.id,
        pay.customerId,
        pay.amountCents,
        formatBRL(pay.amountCents),
        pay.paymentDate,
        pay.method,
        pay.notes,
        pay.ownerId,
        pay.createdAtMs,
      ])
    );
  }

  return '\uFEFF' + lines.join('\n');
}

export function buildWorkspaceSqlBackup(payload: WorkspaceBackupPayload): string {
  const { workspace, products, customers, sales, saleItems, payments } = payload;
  const exportDate = getTodayISODate();
  const lines: string[] = [
    `-- Backup SQL do Banco de Dados`,
    `-- Empresa: ${workspace?.name ?? 'Empresa'}`,
    `-- Gerado em: ${exportDate}`,
    `-- Registros: ${products.length} produto(s), ${customers.length} cliente(s), ${sales.length} venda(s), ${saleItems.length} item(ns), ${payments.length} pagamento(s)`,
    '',
    'BEGIN;',
    '',
    `CREATE TABLE IF NOT EXISTS workspaces (`,
    `  id VARCHAR(128) PRIMARY KEY,`,
    `  owner_id VARCHAR(128) NOT NULL,`,
    `  name VARCHAR(120) NOT NULL,`,
    `  pix_key VARCHAR(140) NOT NULL DEFAULT '',`,
    `  created_at_ms BIGINT NOT NULL,`,
    `  updated_at_ms BIGINT NOT NULL`,
    `);`,
    '',
    `CREATE TABLE IF NOT EXISTS products (`,
    `  id VARCHAR(128) PRIMARY KEY,`,
    `  owner_id VARCHAR(128) NOT NULL,`,
    `  name VARCHAR(120) NOT NULL,`,
    `  sku VARCHAR(40) NOT NULL,`,
    `  category VARCHAR(60) NOT NULL,`,
    `  unit VARCHAR(20) NOT NULL,`,
    `  unit_price_cents INTEGER NOT NULL,`,
    `  cost_price_cents INTEGER NULL,`,
    `  is_kit BOOLEAN NOT NULL DEFAULT FALSE,`,
    `  kit_pricing_mode VARCHAR(20) NULL,`,
    `  active BOOLEAN NOT NULL,`,
    `  show_in_sales BOOLEAN NOT NULL DEFAULT TRUE,`,
    `  created_at_ms BIGINT NOT NULL,`,
    `  updated_at_ms BIGINT NOT NULL`,
    `);`,
    '',
    `CREATE TABLE IF NOT EXISTS customers (`,
    `  id VARCHAR(128) PRIMARY KEY,`,
    `  owner_id VARCHAR(128) NOT NULL,`,
    `  name VARCHAR(120) NOT NULL,`,
    `  phone VARCHAR(30) NOT NULL,`,
    `  document VARCHAR(25) NOT NULL,`,
    `  address VARCHAR(200) NOT NULL,`,
    `  notes VARCHAR(400) NOT NULL,`,
    `  credit_limit_cents INTEGER NOT NULL,`,
    `  created_at_ms BIGINT NOT NULL,`,
    `  updated_at_ms BIGINT NOT NULL`,
    `);`,
    '',
    `CREATE TABLE IF NOT EXISTS sales (`,
    `  id VARCHAR(128) PRIMARY KEY,`,
    `  owner_id VARCHAR(128) NOT NULL,`,
    `  customer_id VARCHAR(128) NOT NULL,`,
    `  customer_name_snapshot VARCHAR(120) NOT NULL,`,
    `  sale_date DATE NOT NULL,`,
    `  due_date DATE NOT NULL,`,
    `  discount_cents INTEGER NOT NULL DEFAULT 0,`,
    `  total_cents INTEGER NOT NULL,`,
    `  item_count INTEGER NOT NULL,`,
    `  status VARCHAR(20) NOT NULL,`,
    `  notes VARCHAR(300) NOT NULL,`,
    `  created_at_ms BIGINT NOT NULL,`,
    `  updated_at_ms BIGINT NOT NULL`,
    `);`,
    '',
    `CREATE TABLE IF NOT EXISTS sale_items (`,
    `  id VARCHAR(128) PRIMARY KEY,`,
    `  owner_id VARCHAR(128) NOT NULL,`,
    `  sale_id VARCHAR(128) NOT NULL,`,
    `  customer_id VARCHAR(128) NOT NULL,`,
    `  product_id VARCHAR(128) NOT NULL,`,
    `  product_name_snapshot VARCHAR(120) NOT NULL,`,
    `  unit_snapshot VARCHAR(20) NOT NULL,`,
    `  quantity NUMERIC(12, 4) NOT NULL,`,
    `  unit_price_cents INTEGER NOT NULL,`,
    `  subtotal_cents INTEGER NOT NULL,`,
    `  sale_date DATE NOT NULL,`,
    `  due_date DATE NOT NULL,`,
    `  created_at_ms BIGINT NOT NULL`,
    `);`,
    '',
    `CREATE TABLE IF NOT EXISTS payments (`,
    `  id VARCHAR(128) PRIMARY KEY,`,
    `  owner_id VARCHAR(128) NOT NULL,`,
    `  customer_id VARCHAR(128) NOT NULL,`,
    `  amount_cents INTEGER NOT NULL,`,
    `  payment_date DATE NOT NULL,`,
    `  method VARCHAR(30) NOT NULL,`,
    `  notes VARCHAR(300) NOT NULL,`,
    `  created_at_ms BIGINT NOT NULL`,
    `);`,
    '',
  ];

  if (workspace) {
    lines.push(
      `INSERT INTO workspaces (id, owner_id, name, pix_key, created_at_ms, updated_at_ms) VALUES (${escapeSqlString(
        workspace.id
      )}, ${escapeSqlString(workspace.ownerId)}, ${escapeSqlString(workspace.name)}, ${escapeSqlString(
        workspace.pixKey ?? ''
      )}, ${Math.round(workspace.createdAtMs)}, ${Math.round(workspace.updatedAtMs)});`
    );
    lines.push('');
  }

  for (const p of products) {
    lines.push(
      `INSERT INTO products (id, owner_id, name, sku, category, unit, unit_price_cents, cost_price_cents, is_kit, kit_pricing_mode, active, show_in_sales, created_at_ms, updated_at_ms) VALUES (${escapeSqlString(
        p.id
      )}, ${escapeSqlString(p.ownerId)}, ${escapeSqlString(p.name)}, ${escapeSqlString(p.sku)}, ${escapeSqlString(
        p.category
      )}, ${escapeSqlString(p.unit)}, ${Math.round(p.unitPriceCents)}, ${
        p.costPriceCents !== undefined ? Math.round(p.costPriceCents) : 'NULL'
      }, ${p.isKit ? 'TRUE' : 'FALSE'}, ${
        p.kitPricingMode ? escapeSqlString(p.kitPricingMode) : 'NULL'
      }, ${p.active ? 'TRUE' : 'FALSE'}, ${p.showInSales !== false ? 'TRUE' : 'FALSE'}, ${Math.round(
        p.createdAtMs
      )}, ${Math.round(p.updatedAtMs)});`
    );
  }
  if (products.length > 0) lines.push('');

  for (const c of customers) {
    lines.push(
      `INSERT INTO customers (id, owner_id, name, phone, document, address, notes, credit_limit_cents, created_at_ms, updated_at_ms) VALUES (${escapeSqlString(
        c.id
      )}, ${escapeSqlString(c.ownerId)}, ${escapeSqlString(c.name)}, ${escapeSqlString(c.phone)}, ${escapeSqlString(
        c.document
      )}, ${escapeSqlString(c.address)}, ${escapeSqlString(c.notes)}, ${Math.round(
        c.creditLimitCents
      )}, ${Math.round(c.createdAtMs)}, ${Math.round(c.updatedAtMs)});`
    );
  }
  if (customers.length > 0) lines.push('');

  for (const s of sales) {
    lines.push(
      `INSERT INTO sales (id, owner_id, customer_id, customer_name_snapshot, sale_date, due_date, discount_cents, total_cents, item_count, status, notes, created_at_ms, updated_at_ms) VALUES (${escapeSqlString(
        s.id
      )}, ${escapeSqlString(s.ownerId)}, ${escapeSqlString(s.customerId)}, ${escapeSqlString(
        s.customerNameSnapshot
      )}, ${escapeSqlString(s.saleDate)}, ${escapeSqlString(s.dueDate)}, ${Math.round(
        s.discountCents ?? 0
      )}, ${Math.round(s.totalCents)}, ${Math.round(
        s.itemCount
      )}, ${escapeSqlString(s.status)}, ${escapeSqlString(s.notes)}, ${Math.round(s.createdAtMs)}, ${Math.round(
        s.updatedAtMs
      )});`
    );
  }
  if (sales.length > 0) lines.push('');

  for (const item of saleItems) {
    lines.push(
      `INSERT INTO sale_items (id, owner_id, sale_id, customer_id, product_id, product_name_snapshot, unit_snapshot, quantity, unit_price_cents, subtotal_cents, sale_date, due_date, created_at_ms) VALUES (${escapeSqlString(
        item.id
      )}, ${escapeSqlString(item.ownerId)}, ${escapeSqlString(item.saleId)}, ${escapeSqlString(
        item.customerId
      )}, ${escapeSqlString(item.productId)}, ${escapeSqlString(item.productNameSnapshot)}, ${escapeSqlString(
        item.unitSnapshot
      )}, ${Number(item.quantity)}, ${Math.round(item.unitPriceCents)}, ${Math.round(
        item.subtotalCents
      )}, ${escapeSqlString(item.saleDate)}, ${escapeSqlString(item.dueDate)}, ${Math.round(item.createdAtMs)});`
    );
  }
  if (saleItems.length > 0) lines.push('');

  for (const pay of payments) {
    lines.push(
      `INSERT INTO payments (id, owner_id, customer_id, amount_cents, payment_date, method, notes, created_at_ms) VALUES (${escapeSqlString(
        pay.id
      )}, ${escapeSqlString(pay.ownerId)}, ${escapeSqlString(pay.customerId)}, ${Math.round(
        pay.amountCents
      )}, ${escapeSqlString(pay.paymentDate)}, ${escapeSqlString(pay.method)}, ${escapeSqlString(
        pay.notes
      )}, ${Math.round(pay.createdAtMs)});`
    );
  }
  if (payments.length > 0) lines.push('');

  lines.push('COMMIT;');
  lines.push('');

  return lines.join('\n');
}
