import type { CsvSectionParseContext } from '@/src/types/databaseRestore';
import type { CustomUnit } from '@/src/types/ledger';
import { BLUEPRINT_LIMITS } from '@/src/utils/constants';
import { getCsvCol, parseCsvNumber, parseCsvPositiveInt } from '@/src/utils/restore/csvRestoreHelpers';
import { isValidMeasureUnit, normalizeCustomUnitCode } from '@/src/utils/unitConversion';
import { isValidId, normalizePaymentMethodCode } from '@/src/utils/validators';

/** Faz parse das seções institucionais e catálogos auxiliares do CSV. */
export function parseCatalogCsvSection(section: string, ctx: CsvSectionParseContext): boolean {
  const { headers, cells, rowNum, result, warnings } = ctx;
  const col = (name: string, fallbackIdx = -1) => getCsvCol(headers, cells, name, fallbackIdx);

  if (section === 'EMPRESA') {
    const id = col('id', 0);
    if (id && isValidId(id)) {
      result.workspace = {
        id,
        ownerId: col('owner_id', 1),
        name: col('name', 2) || 'Empresa Importada',
        pixKey: col('pix_key', 3),
        createdAtMs: parseCsvPositiveInt(col('created_at_ms', 4)) || Date.now(),
        updatedAtMs: parseCsvPositiveInt(col('updated_at_ms', 5)) || Date.now(),
      };
    }
    return true;
  }

  if (section === 'CATEGORIAS') {
    const id = col('id', 0);
    const name = col('name', 1).slice(0, BLUEPRINT_LIMITS.PRODUCT_CATEGORY_MAX);
    if (!id || !isValidId(id) || !name) {
      warnings.push(`Linha ${rowNum}: categoria com identificador ou nome inválido ignorada.`);
      return true;
    }
    result.categories.push({
      id,
      ownerId: col('owner_id', 2),
      name,
      createdAtMs: parseCsvPositiveInt(col('created_at_ms', 3)) || Date.now(),
      updatedAtMs: parseCsvPositiveInt(col('updated_at_ms', 4)) || Date.now(),
    });
    return true;
  }

  if (section === 'UNIDADES_PERSONALIZADAS') {
    const id = col('id', 0);
    const code = normalizeCustomUnitCode(col('code', 1));
    const label = col('label', 2).slice(0, 40) || code;
    if (!id || !isValidId(id) || !code || !isValidMeasureUnit(code)) {
      warnings.push(`Linha ${rowNum}: unidade personalizada com sigla inválida "${code}" ignorada.`);
      return true;
    }
    const rawConvQty = col('conversion_quantity', 3);
    const rawConvBase = col('conversion_base_unit', 4);
    const parsedConvQty = rawConvQty ? parseCsvNumber(rawConvQty) : undefined;
    const normalizedBase = rawConvBase ? normalizeCustomUnitCode(rawConvBase) : undefined;
    const colOrLegacy = (name: string, primaryIdx: number, legacyIdx: number) =>
      headers.includes(name) ? col(name, primaryIdx) : col(name, primaryIdx) || col(name, legacyIdx);
    const customUnit: CustomUnit = {
      id, ownerId: colOrLegacy('owner_id', 5, 3), code, label,
      createdAtMs: parseCsvPositiveInt(colOrLegacy('created_at_ms', 6, 4)) || Date.now(),
      updatedAtMs: parseCsvPositiveInt(colOrLegacy('updated_at_ms', 7, 5)) || Date.now(),
    };
    if (
      parsedConvQty !== undefined &&
      parsedConvQty > 0 &&
      normalizedBase &&
      isValidMeasureUnit(normalizedBase) &&
      normalizedBase !== code
    ) {
      customUnit.conversionQuantity = parsedConvQty;
      customUnit.conversionBaseUnit = normalizedBase;
    }
    result.customUnits.push(customUnit);
    return true;
  }

  if (section === 'FORMAS_PAGAMENTO') {
    const id = col('id', 0);
    const label = col('label', 2).slice(0, BLUEPRINT_LIMITS.PAYMENT_METHOD_LABEL_MAX);
    const code = normalizePaymentMethodCode(col('code', 1) || label);
    if (!id || !isValidId(id) || !code || !label) {
      warnings.push(`Linha ${rowNum}: forma de pagamento inválida ignorada.`);
      return true;
    }
    result.paymentMethods.push({
      id,
      code,
      label,
      active: col('active', 3).toLowerCase() !== 'false',
      ownerId: col('owner_id', 4),
      createdAtMs: parseCsvPositiveInt(col('created_at_ms', 5)) || Date.now(),
      updatedAtMs: parseCsvPositiveInt(col('updated_at_ms', 6)) || Date.now(),
    });
    return true;
  }

  return false;
}
