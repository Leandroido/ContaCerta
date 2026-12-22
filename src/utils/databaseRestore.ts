import type { CsvSectionParseContext, ParsedWorkspaceBackup } from '@/src/types/databaseRestore';
import { dispatchBackupSection } from '@/src/utils/restore/backupSectionDispatcher';
import {
  buildBackupSummary,
  createEmptyBackupResult,
  parseCsvLine,
} from '@/src/utils/restore/csvRestoreHelpers';
import { parseWorkspaceJsonBackup } from '@/src/utils/restore/parseJsonBackup';
import { parseWorkspaceSqlBackup } from '@/src/utils/restore/parseSqlBackup';

export type { ParsedWorkspaceBackup };
export { parseWorkspaceJsonBackup, parseWorkspaceSqlBackup };

/**
 * Detecta automaticamente o formato do backup (CSV, JSON ou SQL) pela extensão ou conteúdo
 * e delega para o parser correspondente.
 */
export function parseWorkspaceBackup(content: string, fileName = ''): ParsedWorkspaceBackup {
  const lowerName = fileName.trim().toLowerCase();
  const sample = content.replace(/^\uFEFF/, '').trimStart();

  if (lowerName.endsWith('.json') || sample.startsWith('{')) {
    return parseWorkspaceJsonBackup(content);
  }
  if (
    lowerName.endsWith('.sql') ||
    /^(--\s*Backup SQL|BEGIN;|CREATE\s+TABLE|INSERT\s+INTO)/i.test(sample)
  ) {
    return parseWorkspaceSqlBackup(content);
  }
  return parseWorkspaceCsvBackup(content);
}

/**
 * Faz o parse completo de um arquivo CSV de backup gerado pelo ContaCerta,
 * validando linhas e registrando avisos sem interromper a importação.
 */
export function parseWorkspaceCsvBackup(csvContent: string): ParsedWorkspaceBackup {
  const cleanContent = csvContent.replace(/^\uFEFF/, '');
  const rawLines = cleanContent.split(/\r?\n/);
  const warnings: string[] = [];
  const result = createEmptyBackupResult(warnings);

  let currentSection: string | null = null;
  let sectionHeaders: string[] = [];

  for (let lineIndex = 0; lineIndex < rawLines.length; lineIndex += 1) {
    const rawLine = rawLines[lineIndex].trim();
    if (!rawLine) continue;

    if (
      rawLine.startsWith('"BACKUP COMPLETO DO BANCO DE DADOS"') ||
      rawLine.startsWith('BACKUP COMPLETO DO BANCO DE DADOS')
    ) {
      const cells = parseCsvLine(rawLine);
      result.metadata = {
        workspaceName: cells[1] || 'Empresa',
        exportDate: cells[2]?.replace(/^Data:\s*/i, '') || '',
      };
      continue;
    }

    if (rawLine.startsWith('[') && rawLine.endsWith(']')) {
      currentSection = rawLine.slice(1, -1).trim();
      sectionHeaders = [];
      continue;
    }

    if (!currentSection) continue;

    const cells = parseCsvLine(rawLine);
    if (sectionHeaders.length === 0) {
      sectionHeaders = cells.map((header) => header.toLowerCase());
      continue;
    }

    const ctx: CsvSectionParseContext = {
      headers: sectionHeaders,
      cells,
      rowNum: lineIndex + 1,
      result,
      warnings,
    };

    dispatchBackupSection(currentSection, ctx);
  }

  result.summary = buildBackupSummary(result);
  return result;
}
