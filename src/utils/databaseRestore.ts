import type { CsvSectionParseContext, ParsedWorkspaceBackup } from '@/src/types/databaseRestore';
import {
  buildBackupSummary,
  createEmptyBackupResult,
  parseCsvLine,
} from '@/src/utils/restore/csvRestoreHelpers';
import { parseCatalogCsvSection } from '@/src/utils/restore/parseCatalogSections';
import { parseCustomerSaleCsvSection } from '@/src/utils/restore/parseCustomerSaleSections';
import { parseProductCsvSection } from '@/src/utils/restore/parseProductSections';
import { parseRecipeKitCsvSection } from '@/src/utils/restore/parseRecipeKitSections';
import { parseSaleItemPaymentCsvSection } from '@/src/utils/restore/parseSaleItemPaymentSections';

export type { ParsedWorkspaceBackup };

const SECTION_PARSERS = [
  parseCatalogCsvSection,
  parseProductCsvSection,
  parseRecipeKitCsvSection,
  parseCustomerSaleCsvSection,
  parseSaleItemPaymentCsvSection,
];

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

    for (const parseSection of SECTION_PARSERS) {
      if (parseSection(currentSection, ctx)) break;
    }
  }

  result.summary = buildBackupSummary(result);
  return result;
}
