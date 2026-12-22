import type { ParsedWorkspaceBackup } from '@/src/types/databaseRestore';
import { dispatchBackupSection } from '@/src/utils/restore/backupSectionDispatcher';
import { buildBackupSummary, createEmptyBackupResult } from '@/src/utils/restore/csvRestoreHelpers';

const JSON_SECTION_MAP: Array<[string, string]> = [
  ['categories', 'CATEGORIAS'], ['customUnits', 'UNIDADES_PERSONALIZADAS'], ['paymentMethods', 'FORMAS_PAGAMENTO'],
  ['ingredients', 'INGREDIENTES'], ['products', 'PRODUTOS'], ['recipeItems', 'RECEITAS_ITENS'],
  ['kitItems', 'KITS_ITENS'], ['ingredientPriceHistory', 'HISTORICO_PRECOS_INGREDIENTES'],
  ['customers', 'CLIENTES'], ['sales', 'VENDAS'], ['saleItems', 'ITENS_VENDIDOS'], ['payments', 'PAGAMENTOS'],
];

const toSnakeCase = (key: string) => key.replace(/([A-Z])/g, '_$1').toLowerCase();
const toCellString = (value: unknown) =>
  value === null || value === undefined ? '' : typeof value === 'boolean' ? String(value) : typeof value === 'number' || typeof value === 'string' ? String(value) : '';

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function feedJsonRecord(section: string, record: unknown, rowNum: number, result: ParsedWorkspaceBackup, warnings: string[]): void {
  if (!isPlainObject(record)) {
    warnings.push(`Registro ${rowNum} em ${section}: formato inválido ignorado.`);
    return;
  }
  const entries = Object.entries(record);
  dispatchBackupSection(section, {
    headers: entries.map(([key]) => toSnakeCase(key)),
    cells: entries.map(([, val]) => toCellString(val)),
    rowNum,
    result,
    warnings,
  });
}

/**
 * Faz o parse completo de um snapshot JSON gerado pelo ContaCerta,
 * reaproveitando as validações de domínio de cada coleção.
 */
export function parseWorkspaceJsonBackup(jsonContent: string): ParsedWorkspaceBackup {
  const cleanContent = jsonContent.replace(/^\uFEFF/, '').trim();
  if (!cleanContent) throw new Error('O arquivo JSON está vazio.');

  let parsedRaw: unknown;
  try {
    parsedRaw = JSON.parse(cleanContent);
  } catch {
    throw new Error('Arquivo JSON inválido ou corrompido.');
  }
  if (!isPlainObject(parsedRaw)) throw new Error('Formato de backup JSON não reconhecido.');

  const data = isPlainObject(parsedRaw.data) ? parsedRaw.data : parsedRaw;
  const warnings: string[] = [];
  const result = createEmptyBackupResult(warnings);
  const workspaceObj = isPlainObject(parsedRaw.workspace) ? parsedRaw.workspace : undefined;

  result.metadata = {
    workspaceName: typeof workspaceObj?.name === 'string' ? workspaceObj.name : 'Empresa',
    exportDate: typeof parsedRaw.exportedAt === 'string' ? parsedRaw.exportedAt : '',
  };
  if (workspaceObj) feedJsonRecord('EMPRESA', workspaceObj, 1, result, warnings);

  for (const [key, section] of JSON_SECTION_MAP) {
    const items = data[key];
    if (items === undefined || items === null) continue;
    if (!Array.isArray(items)) {
      warnings.push(`Coleção "${key}" ignorada por não ser uma lista.`);
      continue;
    }
    items.forEach((item, index) => feedJsonRecord(section, item, index + 1, result, warnings));
  }

  result.summary = buildBackupSummary(result);
  return result;
}
