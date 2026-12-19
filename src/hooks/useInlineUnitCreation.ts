import { useState } from 'react';
import { normalizeCustomUnitCode, parsePositiveQuantity } from '@/src/utils/ledger';
import type { CustomUnit, CustomUnitInput, MeasureUnit } from '@/src/types/ledger';

interface UseInlineUnitCreationParams {
  enableConversion: boolean;
  onCreateUnit?: (input: CustomUnitInput) => Promise<CustomUnit>;
  onCreated: (unitCode: string) => void;
}

/**
 * Gerencia estado, validação de fator de conversão e persistência da criação
 * rápida inline de unidades de medida dentro do seletor.
 */
export function useInlineUnitCreation({
  enableConversion,
  onCreateUnit,
  onCreated,
}: UseInlineUnitCreationParams) {
  const [creating, setCreating] = useState(false);
  const [code, setCode] = useState('');
  const [label, setLabel] = useState('');
  const [conversionQtyText, setConversionQtyText] = useState('');
  const [conversionBaseUnit, setConversionBaseUnit] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const normalizedDraftCode = normalizeCustomUnitCode(code);

  function toggleCreating() {
    setError(null);
    setCreating((prev) => !prev);
  }

  function cancelCreating() {
    setCreating(false);
    setError(null);
  }

  /** Valida sigla, conversão opcional e registra a nova unidade no catálogo. */
  async function handleSaveCustomUnit() {
    if (!onCreateUnit) return;
    setError(null);
    const normalized = normalizeCustomUnitCode(code);
    if (!normalized) {
      setError('Informe a sigla da unidade (ex.: dz, bdj).');
      return;
    }

    let conversionQuantity: number | undefined;
    let normalizedBaseUnit: MeasureUnit | undefined;

    if (enableConversion && (conversionQtyText.trim() || conversionBaseUnit.trim())) {
      const parsedQty = parsePositiveQuantity(conversionQtyText);
      const baseCode = normalizeCustomUnitCode(conversionBaseUnit);
      if (parsedQty === null || !baseCode) {
        setError('Para configurar conversão, informe o fator numérico e a unidade equivalente.');
        return;
      }
      if (baseCode === normalized) {
        setError('A unidade equivalente não pode ser igual à própria sigla.');
        return;
      }
      conversionQuantity = parsedQty;
      normalizedBaseUnit = baseCode;
    }

    setSaving(true);
    try {
      const created = await onCreateUnit({
        code: normalized,
        label: label.trim() || normalized,
        ...(conversionQuantity !== undefined && normalizedBaseUnit
          ? { conversionQuantity, conversionBaseUnit: normalizedBaseUnit }
          : {}),
      });
      onCreated(created.code);
      setCode('');
      setLabel('');
      setConversionQtyText('');
      setConversionBaseUnit('');
      setCreating(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar unidade.');
    } finally {
      setSaving(false);
    }
  }

  return {
    creating,
    code,
    setCode,
    label,
    setLabel,
    conversionQtyText,
    setConversionQtyText,
    conversionBaseUnit,
    setConversionBaseUnit,
    saving,
    error,
    normalizedDraftCode,
    toggleCreating,
    cancelCreating,
    handleSaveCustomUnit,
  };
}
