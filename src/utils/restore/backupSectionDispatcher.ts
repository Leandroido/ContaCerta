import type { CsvSectionParseContext } from '@/src/types/databaseRestore';
import { parseCatalogCsvSection } from '@/src/utils/restore/parseCatalogSections';
import { parseCustomerSaleCsvSection } from '@/src/utils/restore/parseCustomerSaleSections';
import { parseProductCsvSection } from '@/src/utils/restore/parseProductSections';
import { parseRecipeKitCsvSection } from '@/src/utils/restore/parseRecipeKitSections';
import { parseSaleItemPaymentCsvSection } from '@/src/utils/restore/parseSaleItemPaymentSections';

const SECTION_PARSERS = [
  parseCatalogCsvSection,
  parseProductCsvSection,
  parseRecipeKitCsvSection,
  parseCustomerSaleCsvSection,
  parseSaleItemPaymentCsvSection,
];

/**
 * Roteia uma linha normalizada (CSV, JSON ou SQL) para o parser de domínio da seção correspondente.
 */
export function dispatchBackupSection(section: string, ctx: CsvSectionParseContext): boolean {
  for (const parseSection of SECTION_PARSERS) {
    if (parseSection(section, ctx)) return true;
  }
  return false;
}
