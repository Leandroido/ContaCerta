/**
 * Orquestrador dos geradores de backup completo da empresa nos formatos CSV e SQL.
 */
import type { WorkspaceBackupPayload } from '@/src/types/databaseBackup';
import { buildWorkspaceSlug, csvRow } from '@/src/utils/backup/backupFormatters';
import { appendCsvFinancialSections } from '@/src/utils/backup/csvFinancialSections';
import { appendCsvProductCatalogSections } from '@/src/utils/backup/csvProductCatalogSections';
import { appendCsvRecipeKitSections } from '@/src/utils/backup/csvRecipeKitSections';
import { appendSqlInsertStatements } from '@/src/utils/backup/sqlInsertBuilder';
import { appendSqlCreateTables } from '@/src/utils/backup/sqlSchemaBuilder';
import { getTodayISODate } from '@/src/utils/formatters';

export type { WorkspaceBackupPayload } from '@/src/types/databaseBackup';
export { buildWorkspaceSlug };

/** Gera o arquivo CSV completo (com BOM UTF-8 e proteção anti-fórmula) de todos os dados da empresa. */
export function buildWorkspaceCsvBackup(payload: WorkspaceBackupPayload): string {
  const exportDate = getTodayISODate();
  const lines: string[] = [
    csvRow(['BACKUP COMPLETO DO BANCO DE DADOS', payload.workspace?.name ?? 'Empresa', `Data: ${exportDate}`]),
    '',
  ];

  appendCsvProductCatalogSections(lines, payload);
  appendCsvRecipeKitSections(lines, payload);
  appendCsvFinancialSections(lines, payload);

  return '\uFEFF' + lines.join('\n');
}

/** Gera script SQL transacional (CREATE TABLE + INSERT INTO) compatível com bancos relacionais. */
export function buildWorkspaceSqlBackup(payload: WorkspaceBackupPayload): string {
  const { workspace, products, customers, sales, saleItems, payments } = payload;
  const exportDate = getTodayISODate();
  const lines: string[] = [
    '-- Backup SQL do Banco de Dados',
    `-- Empresa: ${workspace?.name ?? 'Empresa'}`,
    `-- Gerado em: ${exportDate}`,
    `-- Registros: ${products.length} produto(s), ${customers.length} cliente(s), ${sales.length} venda(s), ${saleItems.length} item(ns), ${payments.length} pagamento(s)`,
    '',
    'BEGIN;',
    '',
  ];

  appendSqlCreateTables(lines);
  appendSqlInsertStatements(lines, payload);

  lines.push('COMMIT;', '');
  return lines.join('\n');
}
