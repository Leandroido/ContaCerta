import { describe, expect, it } from 'vitest';
import { appendSqlCreateTables } from '@/src/utils/backup/sqlSchemaBuilder';

describe('sqlSchemaBuilder', () => {
  it('gera definições CREATE TABLE IF NOT EXISTS para todas as 13 tabelas do backup', () => {
    const lines: string[] = [];
    appendSqlCreateTables(lines);
    const sql = lines.join('\n');

    for (const table of [
      'workspaces',
      'categories',
      'custom_units',
      'payment_methods',
      'ingredients',
      'products',
      'recipe_items',
      'kit_items',
      'ingredient_price_history',
      'customers',
      'sales',
      'sale_items',
      'payments',
    ]) {
      expect(sql).toContain(`CREATE TABLE IF NOT EXISTS ${table}`);
    }
  });
});
