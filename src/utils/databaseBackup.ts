/**
 * Orquestrador dos geradores de backup completo da empresa nos formatos CSV, JSON e SQL.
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
  const { categories = [], customUnits = [], paymentMethods = [], ingredients = [], recipeItems = [], kitItems = [], ingredientPriceHistory = [] } = payload;
  const exportDate = getTodayISODate();
  const lines: string[] = [
    '-- Backup SQL do Banco de Dados',
    `-- Empresa: ${workspace?.name ?? 'Empresa'}`,
    `-- Gerado em: ${exportDate}`,
    `-- Registros: ${products.length} produto(s), ${customers.length} cliente(s), ${sales.length} venda(s), ${saleItems.length} item(ns), ${payments.length} pagamento(s), ${categories.length} categoria(s), ${customUnits.length} unidade(s), ${paymentMethods.length} forma(s) pag., ${ingredients.length} ingrediente(s), ${recipeItems.length} item(ns) receita, ${kitItems.length} item(ns) kit, ${ingredientPriceHistory.length} histórico(s)`,
    '',
    'BEGIN;',
    '',
  ];

  appendSqlCreateTables(lines);
  appendSqlInsertStatements(lines, payload);

  lines.push('COMMIT;', '');
  return lines.join('\n');
}

/** Gera snapshot JSON completo e estruturado da empresa com metadados e contagens por coleção. */
export function buildWorkspaceJsonBackup(payload: WorkspaceBackupPayload): string {
  const data = {
    products: payload.products,
    categories: payload.categories ?? [],
    customUnits: payload.customUnits ?? [],
    paymentMethods: payload.paymentMethods ?? [],
    ingredients: payload.ingredients ?? [],
    ingredientPriceHistory: payload.ingredientPriceHistory ?? [],
    recipeItems: payload.recipeItems ?? [],
    kitItems: payload.kitItems ?? [],
    customers: payload.customers,
    sales: payload.sales,
    saleItems: payload.saleItems,
    payments: payload.payments,
  };
  const counts = Object.fromEntries(Object.entries(data).map(([key, items]) => [key, items.length]));
  const snapshot = {
    format: 'contacerta-backup',
    version: 1,
    exportedAt: getTodayISODate(),
    workspace: payload.workspace,
    counts,
    data,
  };
  return `${JSON.stringify(snapshot, null, 2)}\n`;
}
