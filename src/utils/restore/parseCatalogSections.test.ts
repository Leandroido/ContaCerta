import { describe, expect, it } from 'vitest';
import { createEmptyBackupResult } from '@/src/utils/restore/csvRestoreHelpers';
import { parseCatalogCsvSection } from '@/src/utils/restore/parseCatalogSections';

describe('parseCatalogCsvSection', () => {
  it('faz parse de empresa, categoria, unidade com conversão e forma de pagamento', () => {
    const warnings: string[] = [];
    const result = createEmptyBackupResult(warnings);

    expect(
      parseCatalogCsvSection('EMPRESA', {
        headers: ['id', 'owner_id', 'name', 'pix_key', 'created_at_ms', 'updated_at_ms'],
        cells: ['ws_1', 'u_1', 'Doceria Sol', 'pix@sol.com', '100', '200'],
        rowNum: 2,
        result,
        warnings,
      })
    ).toBe(true);
    parseCatalogCsvSection('CATEGORIAS', {
      headers: ['id', 'name', 'owner_id', 'created_at_ms', 'updated_at_ms'],
      cells: ['cat_1', 'Bolos', 'u_1', '100', '200'],
      rowNum: 3,
      result,
      warnings,
    });
    parseCatalogCsvSection('UNIDADES_PERSONALIZADAS', {
      headers: ['id', 'code', 'label', 'conversion_quantity', 'conversion_base_unit', 'owner_id', 'created_at_ms', 'updated_at_ms'],
      cells: ['cu_1', 'cx', 'Caixa', '12', 'un', 'u_1', '100', '200'],
      rowNum: 4,
      result,
      warnings,
    });
    parseCatalogCsvSection('FORMAS_PAGAMENTO', {
      headers: ['id', 'code', 'label', 'active', 'owner_id', 'created_at_ms', 'updated_at_ms'],
      cells: ['pm_1', 'pix', 'Pix', 'true', 'u_1', '100', '200'],
      rowNum: 5,
      result,
      warnings,
    });

    expect(result.workspace?.name).toBe('Doceria Sol');
    expect(result.categories[0]?.name).toBe('Bolos');
    expect(result.customUnits[0]?.conversionQuantity).toBe(12);
    expect(result.paymentMethods[0]?.code).toBe('pix');
    expect(warnings).toHaveLength(0);
  });

  it('gera avisos para registros inválidos de catálogo e retorna false para seção desconhecida', () => {
    const warnings: string[] = [];
    const result = createEmptyBackupResult(warnings);

    parseCatalogCsvSection('CATEGORIAS', {
      headers: ['id', 'name'],
      cells: ['', ''],
      rowNum: 2,
      result,
      warnings,
    });
    parseCatalogCsvSection('UNIDADES_PERSONALIZADAS', {
      headers: ['id', 'code', 'label'],
      cells: ['cu_bad', '   ', 'Inválida'],
      rowNum: 3,
      result,
      warnings,
    });
    parseCatalogCsvSection('FORMAS_PAGAMENTO', {
      headers: ['id', 'code', 'label'],
      cells: ['pm_bad', '', ''],
      rowNum: 4,
      result,
      warnings,
    });

    expect(warnings).toHaveLength(3);
    expect(
      parseCatalogCsvSection('DESCONHECIDA', {
        headers: [],
        cells: [],
        rowNum: 5,
        result,
        warnings,
      })
    ).toBe(false);
  });

  it('aplica fallbacks em empresa, categoria, unidade sem conversão e forma de pagamento inativa', () => {
    const warnings: string[] = [];
    const result = createEmptyBackupResult(warnings);

    parseCatalogCsvSection('EMPRESA', {
      headers: ['id', 'owner_id', 'name', 'pix_key', 'created_at_ms', 'updated_at_ms'],
      cells: ['ws_2', 'u_1', '', '', '', ''],
      rowNum: 2,
      result,
      warnings,
    });
    expect(result.workspace?.name).toBe('Empresa Importada');
    expect(result.workspace?.createdAtMs).toBeGreaterThan(0);
    expect(result.workspace?.updatedAtMs).toBeGreaterThan(0);

    parseCatalogCsvSection('CATEGORIAS', {
      headers: ['id', 'name', 'owner_id', 'created_at_ms', 'updated_at_ms'],
      cells: ['cat_2', 'Doces', 'u_1', '', ''],
      rowNum: 3,
      result,
      warnings,
    });
    expect(result.categories[0]?.createdAtMs).toBeGreaterThan(0);
    expect(result.categories[0]?.updatedAtMs).toBeGreaterThan(0);

    parseCatalogCsvSection('UNIDADES_PERSONALIZADAS', {
      headers: [],
      cells: ['cu_2', 'fd', '', 'u_legacy'],
      rowNum: 4,
      result,
      warnings,
    });
    const cu2 = result.customUnits[0];
    expect(cu2?.label).toBe('fd');
    expect(cu2?.ownerId).toBe('u_legacy');
    expect(cu2?.conversionQuantity).toBeUndefined();

    parseCatalogCsvSection('UNIDADES_PERSONALIZADAS', {
      headers: ['id', 'code', 'label', 'conversion_quantity', 'conversion_base_unit', 'owner_id', 'created_at_ms', 'updated_at_ms'],
      cells: ['cu_3', 'bd', 'Balde', '10', 'bd', 'u_1', '', ''],
      rowNum: 5,
      result,
      warnings,
    });
    expect(result.customUnits[1]?.conversionBaseUnit).toBeUndefined();
    expect(result.customUnits[1]?.createdAtMs).toBeGreaterThan(0);

    parseCatalogCsvSection('FORMAS_PAGAMENTO', {
      headers: ['id', 'code', 'label', 'active', 'owner_id', 'created_at_ms', 'updated_at_ms'],
      cells: ['pm_2', '', 'Cartão Débito', 'false', 'u_1', '', ''],
      rowNum: 6,
      result,
      warnings,
    });
    expect(result.paymentMethods[0]?.code).toBeTruthy();
    expect(result.paymentMethods[0]?.active).toBe(false);
    expect(result.paymentMethods[0]?.createdAtMs).toBeGreaterThan(0);
  });

  it('não lê conversion_quantity como ownerId quando owner_id está vazio no cabeçalho explícito', () => {
    const warnings: string[] = [];
    const result = createEmptyBackupResult(warnings);

    parseCatalogCsvSection('UNIDADES_PERSONALIZADAS', {
      headers: ['id', 'code', 'label', 'conversion_quantity', 'conversion_base_unit', 'owner_id', 'created_at_ms', 'updated_at_ms'],
      cells: ['cu_empty_owner', 'pct', 'Pacote', '12', 'un', '', '', ''],
      rowNum: 2,
      result,
      warnings,
    });

    expect(result.customUnits[0]?.ownerId).toBe('');
    expect(result.customUnits[0]?.conversionQuantity).toBe(12);
    expect(result.customUnits[0]?.conversionBaseUnit).toBe('un');
  });
});
