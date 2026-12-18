import type { ParsedWorkspaceBackup } from '@/src/types/databaseRestore';

/** Remove aspas externas, desescapa aspas duplas e neutraliza prefixo anti-fórmula. */
export function sanitizeCsvValue(raw: string): string {
  let val = raw.trim();
  if (val.startsWith('"') && val.endsWith('"') && val.length >= 2) {
    val = val.slice(1, -1).replace(/""/g, '"');
  }
  if (/^'[=+\-@]/.test(val)) {
    val = val.slice(1);
  }
  return val.trim();
}

/** Faz o parse de uma linha CSV delimitada por ponto e vírgula respeitando aspas. */
export function parseCsvLine(line: string): string[] {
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

/** Obtém célula pelo nome do cabeçalho ou índice de fallback. */
export function getCsvCol(headers: string[], cells: string[], name: string, fallbackIdx = -1): string {
  const idx = headers.indexOf(name);
  if (idx >= 0 && idx < cells.length) return cells[idx];
  if (fallbackIdx >= 0 && fallbackIdx < cells.length) return cells[fallbackIdx];
  return '';
}

/** Converte texto numérico aceitando vírgula decimal com fallback seguro. */
export function parseCsvNumber(val: string, fallback = 0): number {
  const num = Number(val.replace(',', '.'));
  return Number.isFinite(num) ? num : fallback;
}

/** Converte texto para inteiro não negativo. */
export function parseCsvPositiveInt(val: string): number {
  const num = parseInt(val, 10);
  return Number.isFinite(num) && num >= 0 ? num : 0;
}

/** Cria estrutura inicial vazia para o backup parseado. */
export function createEmptyBackupResult(warnings: string[]): ParsedWorkspaceBackup {
  return {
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
    summary: { totalEntities: 0, counts: {} },
    warnings,
  };
}

/** Calcula contagem por entidade e total consolidado do backup. */
export function buildBackupSummary(result: ParsedWorkspaceBackup): ParsedWorkspaceBackup['summary'] {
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
  const totalEntities = Object.values(counts).reduce((sum, count) => sum + count, 0);
  return { totalEntities, counts };
}
