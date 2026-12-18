/**
 * Utilitários puros de sanitização CSV/SQL e normalização de slug para arquivos de backup.
 */

export type CsvCellValue = string | number | boolean;

/** Escapa células CSV prevenindo injeção de fórmulas em planilhas. */
export function escapeCsvCell(value: CsvCellValue): string {
  const str = String(value);
  const safe = /^[=+\-@]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** Formata uma linha CSV separada por ponto e vírgula. */
export function csvRow(cells: CsvCellValue[]): string {
  return cells.map(escapeCsvCell).join(';');
}

/** Adiciona uma seção CSV completa quando houver linhas ou quando `includeEmpty` for verdadeiro. */
export function appendCsvSection(
  lines: string[],
  sectionHeader: string,
  columns: string[],
  rows: CsvCellValue[][],
  includeEmpty = false
): void {
  if (!includeEmpty && rows.length === 0) return;
  lines.push(sectionHeader);
  lines.push(csvRow(columns));
  for (const row of rows) lines.push(csvRow(row));
  lines.push('');
}

/** Escapa literais de texto para comandos INSERT SQL com segurança. */
export function escapeSqlString(value: string): string {
  return `'${value
    .replace(/\u0000/g, '')
    .replace(/'/g, "''")
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n')}'`;
}

/** Gera identificador ASCII amigável para compor o nome do arquivo de backup da empresa. */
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
