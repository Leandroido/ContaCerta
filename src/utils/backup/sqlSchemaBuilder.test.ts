import { describe, expect, it } from 'vitest';
import { appendSqlCreateTables } from '@/src/utils/backup/sqlSchemaBuilder';

describe('sqlSchemaBuilder', () => {
  it('gera definições CREATE TABLE IF NOT EXISTS para todas as tabelas centrais', () => {
    const lines: string[] = [];
    appendSqlCreateTables(lines);
    const sql = lines.join('\n');

    expect(sql).toContain('CREATE TABLE IF NOT EXISTS workspaces');
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS products');
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS customers');
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS sales');
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS sale_items');
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS payments');
  });
});
