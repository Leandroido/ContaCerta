/**
 * Definições DDL (CREATE TABLE) completas do backup SQL cobrindo todas as coleções da empresa.
 */

const SQL_TABLES: Array<[string, string[]]> = [
  ['workspaces', ['id VARCHAR(128) PRIMARY KEY', 'owner_id VARCHAR(128) NOT NULL', 'name VARCHAR(120) NOT NULL', "pix_key VARCHAR(140) NOT NULL DEFAULT ''", 'created_at_ms BIGINT NOT NULL', 'updated_at_ms BIGINT NOT NULL']],
  ['categories', ['id VARCHAR(128) PRIMARY KEY', 'owner_id VARCHAR(128) NOT NULL', 'name VARCHAR(60) NOT NULL', 'created_at_ms BIGINT NOT NULL', 'updated_at_ms BIGINT NOT NULL']],
  ['custom_units', ['id VARCHAR(128) PRIMARY KEY', 'owner_id VARCHAR(128) NOT NULL', 'code VARCHAR(20) NOT NULL', 'label VARCHAR(40) NOT NULL', 'conversion_quantity NUMERIC(12, 4) NULL', 'conversion_base_unit VARCHAR(20) NULL', 'created_at_ms BIGINT NOT NULL', 'updated_at_ms BIGINT NOT NULL']],
  ['payment_methods', ['id VARCHAR(128) PRIMARY KEY', 'owner_id VARCHAR(128) NOT NULL', 'code VARCHAR(30) NOT NULL', 'label VARCHAR(60) NOT NULL', 'active BOOLEAN NOT NULL DEFAULT TRUE', 'created_at_ms BIGINT NOT NULL', 'updated_at_ms BIGINT NOT NULL']],
  ['ingredients', ['id VARCHAR(128) PRIMARY KEY', 'owner_id VARCHAR(128) NOT NULL', 'name VARCHAR(120) NOT NULL', 'unit VARCHAR(20) NOT NULL', 'package_quantity NUMERIC(12, 4) NOT NULL', 'package_price_cents INTEGER NOT NULL', "notes VARCHAR(400) NOT NULL DEFAULT ''", 'created_at_ms BIGINT NOT NULL', 'updated_at_ms BIGINT NOT NULL']],
  ['products', ['id VARCHAR(128) PRIMARY KEY', 'owner_id VARCHAR(128) NOT NULL', 'name VARCHAR(120) NOT NULL', 'sku VARCHAR(40) NOT NULL', 'category VARCHAR(60) NOT NULL', 'unit VARCHAR(20) NOT NULL', 'unit_price_cents INTEGER NOT NULL', 'cost_price_cents INTEGER NULL', 'recipe_yield NUMERIC(12, 4) NULL', 'recipe_completed BOOLEAN NULL', 'recipe_notes VARCHAR(1000) NULL', 'is_kit BOOLEAN NOT NULL DEFAULT FALSE', 'kit_pricing_mode VARCHAR(20) NULL', 'active BOOLEAN NOT NULL', 'show_in_sales BOOLEAN NOT NULL DEFAULT TRUE', 'created_at_ms BIGINT NOT NULL', 'updated_at_ms BIGINT NOT NULL']],
  ['recipe_items', ['id VARCHAR(128) PRIMARY KEY', 'owner_id VARCHAR(128) NOT NULL', 'product_id VARCHAR(128) NOT NULL', 'ingredient_id VARCHAR(128) NOT NULL', 'ingredient_name_snapshot VARCHAR(120) NOT NULL', 'quantity NUMERIC(12, 4) NOT NULL', 'unit VARCHAR(20) NOT NULL', 'created_at_ms BIGINT NOT NULL', 'updated_at_ms BIGINT NOT NULL']],
  ['kit_items', ['id VARCHAR(128) PRIMARY KEY', 'owner_id VARCHAR(128) NOT NULL', 'kit_product_id VARCHAR(128) NOT NULL', 'component_product_id VARCHAR(128) NOT NULL', 'component_product_name_snapshot VARCHAR(120) NOT NULL', 'component_unit_snapshot VARCHAR(20) NOT NULL', 'quantity NUMERIC(12, 4) NOT NULL', 'created_at_ms BIGINT NOT NULL', 'updated_at_ms BIGINT NOT NULL']],
  ['ingredient_price_history', ['id VARCHAR(128) PRIMARY KEY', 'owner_id VARCHAR(128) NOT NULL', 'ingredient_id VARCHAR(128) NOT NULL', 'ingredient_name_snapshot VARCHAR(120) NOT NULL', 'unit VARCHAR(20) NOT NULL', 'package_quantity NUMERIC(12, 4) NOT NULL', 'package_price_cents INTEGER NOT NULL', 'recorded_date DATE NOT NULL', "notes VARCHAR(400) NOT NULL DEFAULT ''", 'created_at_ms BIGINT NOT NULL']],
  ['customers', ['id VARCHAR(128) PRIMARY KEY', 'owner_id VARCHAR(128) NOT NULL', 'name VARCHAR(120) NOT NULL', 'phone VARCHAR(30) NOT NULL', 'document VARCHAR(25) NOT NULL', 'address VARCHAR(200) NOT NULL', 'notes VARCHAR(400) NOT NULL', 'credit_limit_cents INTEGER NOT NULL', 'last_contact_date DATE NULL', 'last_contact_note VARCHAR(300) NULL', 'created_at_ms BIGINT NOT NULL', 'updated_at_ms BIGINT NOT NULL']],
  ['sales', ['id VARCHAR(128) PRIMARY KEY', 'owner_id VARCHAR(128) NOT NULL', 'customer_id VARCHAR(128) NOT NULL', 'customer_name_snapshot VARCHAR(120) NOT NULL', 'sale_date DATE NOT NULL', 'due_date DATE NOT NULL', 'discount_cents INTEGER NOT NULL DEFAULT 0', 'cost_total_cents INTEGER NULL', 'total_cents INTEGER NOT NULL', 'item_count INTEGER NOT NULL', 'status VARCHAR(20) NOT NULL', 'notes VARCHAR(300) NOT NULL', 'created_at_ms BIGINT NOT NULL', 'updated_at_ms BIGINT NOT NULL']],
  ['sale_items', ['id VARCHAR(128) PRIMARY KEY', 'owner_id VARCHAR(128) NOT NULL', 'sale_id VARCHAR(128) NOT NULL', 'customer_id VARCHAR(128) NOT NULL', 'product_id VARCHAR(128) NOT NULL', 'product_name_snapshot VARCHAR(120) NOT NULL', 'unit_snapshot VARCHAR(20) NOT NULL', 'quantity NUMERIC(12, 4) NOT NULL', 'unit_price_cents INTEGER NOT NULL', 'subtotal_cents INTEGER NOT NULL', 'unit_cost_cents INTEGER NULL', 'cost_subtotal_cents INTEGER NULL', 'sale_date DATE NOT NULL', 'due_date DATE NOT NULL', 'created_at_ms BIGINT NOT NULL']],
  ['payments', ['id VARCHAR(128) PRIMARY KEY', 'owner_id VARCHAR(128) NOT NULL', 'customer_id VARCHAR(128) NOT NULL', 'amount_cents INTEGER NOT NULL', 'payment_date DATE NOT NULL', 'method VARCHAR(30) NOT NULL', 'notes VARCHAR(300) NOT NULL', 'created_at_ms BIGINT NOT NULL']],
];

/** Anexa instruções CREATE TABLE IF NOT EXISTS para todas as 13 tabelas do backup SQL. */
export function appendSqlCreateTables(lines: string[]): void {
  for (const [tableName, columns] of SQL_TABLES) {
    lines.push(`CREATE TABLE IF NOT EXISTS ${tableName} (`);
    columns.forEach((col, idx) => {
      lines.push(`  ${col}${idx < columns.length - 1 ? ',' : ''}`);
    });
    lines.push(');', '');
  }
}
