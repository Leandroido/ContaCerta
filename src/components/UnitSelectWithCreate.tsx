import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  normalizeCustomUnitCode,
  parsePositiveQuantity,
} from '@/src/utils/ledger';
import type { CustomUnit, CustomUnitInput, MeasureUnit, UnitOption } from '@/src/types/ledger';

interface UnitSelectWithCreateProps {
  value: string;
  onChange: (unitCode: string) => void;
  options: UnitOption[];
  onCreateUnit?: (input: CustomUnitInput) => Promise<CustomUnit>;
  enableConversion?: boolean;
  shortLabel?: boolean;
  selectClassName?: string;
  ariaLabel?: string;
}

/**
 * Seletor de unidade de medida com criação rápida inline no banco da empresa.
 * Permite cadastrar opcionalmente um fator de conversão para outra unidade já existente.
 */
export function UnitSelectWithCreate({
  value,
  onChange,
  options,
  onCreateUnit,
  enableConversion = true,
  shortLabel = false,
  selectClassName,
  ariaLabel,
}: UnitSelectWithCreateProps) {
  const [creating, setCreating] = useState(false);
  const [code, setCode] = useState('');
  const [label, setLabel] = useState('');
  const [conversionQtyText, setConversionQtyText] = useState('');
  const [conversionBaseUnit, setConversionBaseUnit] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasCurrentValueInOptions = options.some((o) => o.value === value);
  const normalizedDraftCode = normalizeCustomUnitCode(code);

  /** Valida e salva a nova unidade no catálogo da empresa, aplicando conversão quando informada. */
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
      onChange(created.code);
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

  return (
    <div className="space-y-1.5">
      <div className="flex items-stretch gap-1.5">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label={ariaLabel}
          className={
            selectClassName ??
            'flex-1 min-w-0 px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900'
          }
        >
          {!hasCurrentValueInOptions && value && (
            <option value={value}>{value}</option>
          )}
          {options.map((u) => (
            <option key={u.value} value={u.value}>
              {shortLabel ? u.value : u.label}
            </option>
          ))}
        </select>

        {onCreateUnit && (
          <button
            type="button"
            onClick={() => {
              setError(null);
              setCreating((prev) => !prev);
            }}
            title="Criar nova unidade"
            aria-label="Criar nova unidade"
            className="min-h-[42px] sm:min-h-[36px] px-2.5 inline-flex items-center justify-center gap-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg shrink-0 whitespace-nowrap transition-colors"
          >
            {creating ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{creating ? 'Fechar' : 'Unidade'}</span>
          </button>
        )}
      </div>

      {creating && onCreateUnit && (
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 space-y-2">
          <p className="text-[11px] font-semibold text-slate-800">Nova unidade de medida</p>
          {error && (
            <div className="p-1.5 text-[11px] text-red-800 bg-red-50 border border-red-200 rounded">
              {error}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              maxLength={BLUEPRINT_LIMITS.PRODUCT_UNIT_MAX}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  e.stopPropagation();
                  void handleSaveCustomUnit();
                }
              }}
              placeholder="Sigla * (ex.: dz, bdj)"
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
            <input
              type="text"
              maxLength={40}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  e.stopPropagation();
                  void handleSaveCustomUnit();
                }
              }}
              placeholder="Nome (ex.: Dúzia)"
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          {enableConversion && (
            <div className="pt-1 border-t border-slate-200/80 space-y-1">
              <span className="block text-[11px] text-slate-600">
                Equivalência para receitas (opcional)
              </span>
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="font-mono text-slate-700 whitespace-nowrap">
                  1 {normalizedDraftCode || 'unid.'} =
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={conversionQtyText}
                  onChange={(e) => setConversionQtyText(e.target.value)}
                  placeholder="Ex.: 12"
                  className="w-20 px-2 py-1 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
                <select
                  value={conversionBaseUnit}
                  onChange={(e) => setConversionBaseUnit(e.target.value)}
                  aria-label="Unidade equivalente da conversão"
                  className="flex-1 min-w-[90px] px-2 py-1 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                >
                  <option value="">Sem conversão</option>
                  {options
                    .filter((opt) => normalizeCustomUnitCode(opt.value) !== normalizedDraftCode)
                    .map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.value} — {opt.label}
                      </option>
                    ))}
                </select>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setCreating(false);
                setError(null);
              }}
              className="px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveCustomUnit()}
              className="px-3 py-1 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-60"
            >
              {saving ? 'Salvando...' : 'Criar unidade'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
