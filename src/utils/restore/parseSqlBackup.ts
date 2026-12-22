import type { ParsedWorkspaceBackup } from '@/src/types/databaseRestore';
import { dispatchBackupSection } from '@/src/utils/restore/backupSectionDispatcher';
import { buildBackupSummary, createEmptyBackupResult } from '@/src/utils/restore/csvRestoreHelpers';

const SQL_TABLE_SECTION_MAP: Record<string, string> = {
  workspaces: 'EMPRESA', categories: 'CATEGORIAS', custom_units: 'UNIDADES_PERSONALIZADAS',
  payment_methods: 'FORMAS_PAGAMENTO', ingredients: 'INGREDIENTES', products: 'PRODUTOS',
  recipe_items: 'RECEITAS_ITENS', kit_items: 'KITS_ITENS', ingredient_price_history: 'HISTORICO_PRECOS_INGREDIENTES',
  customers: 'CLIENTES', sales: 'VENDAS', sale_items: 'ITENS_VENDIDOS', payments: 'PAGAMENTOS',
};

const INSERT_PATTERN = /^INSERT\s+INTO\s+[`"]?(\w+)[`"]?\s*\(([^)]+)\)\s*VALUES\s*\(([\s\S]*)\)\s*;?$/i;

function unescapeSqlLiteral(raw: string): string {
  const token = raw.trim();
  if (/^null$/i.test(token)) return '';
  if (/^(true|false)$/i.test(token)) return token.toLowerCase();
  if (token.startsWith("'") && token.endsWith("'") && token.length >= 2) {
    return token.slice(1, -1).replace(/''/g, "'").replace(/\\r/g, '\r').replace(/\\n/g, '\n');
  }
  return token;
}

function splitSqlValues(valuesClause: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inString = false;

  for (let i = 0; i < valuesClause.length; i += 1) {
    const char = valuesClause[i];
    if (char === "'") {
      current += char;
      if (inString && valuesClause[i + 1] === "'") {
        current += "'";
        i += 1;
      } else {
        inString = !inString;
      }
    } else if (char === ',' && !inString) {
      cells.push(unescapeSqlLiteral(current));
      current = '';
    } else {
      current += char;
    }
  }
  cells.push(unescapeSqlLiteral(current));
  return cells;
}

/**
 * Faz o parse de comandos INSERT INTO de um script SQL gerado pelo ContaCerta,
 * reaproveitando as validações de domínio de cada coleção.
 */
export function parseWorkspaceSqlBackup(sqlContent: string): ParsedWorkspaceBackup {
  const rawLines = sqlContent.replace(/^\uFEFF/, '').split(/\r?\n/);
  const warnings: string[] = [];
  const result = createEmptyBackupResult(warnings);
  let workspaceName = 'Empresa';
  let exportDate = '';

  rawLines.forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (!line) return;
    if (line.startsWith('--')) {
      const wsMatch = line.match(/^--\s*Empresa:\s*(.+)$/i);
      const dateMatch = line.match(/^--\s*Gerado em:\s*(.+)$/i);
      if (wsMatch) workspaceName = wsMatch[1].trim();
      if (dateMatch) exportDate = dateMatch[1].trim();
      return;
    }
    if (!/^INSERT\s+INTO\s+/i.test(line)) return;

    const match = line.match(INSERT_PATTERN);
    if (!match) {
      warnings.push(`Linha ${index + 1}: comando INSERT SQL não reconhecido.`);
      return;
    }
    const section = SQL_TABLE_SECTION_MAP[match[1].toLowerCase()];
    if (!section) return;

    const headers = match[2].split(',').map((col) => col.trim().replace(/[`"]/g, '').toLowerCase());
    dispatchBackupSection(section, { headers, cells: splitSqlValues(match[3]), rowNum: index + 1, result, warnings });
  });

  result.metadata = { workspaceName, exportDate };
  result.summary = buildBackupSummary(result);
  return result;
}
