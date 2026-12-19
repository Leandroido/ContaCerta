import React from 'react';
import { BLUEPRINT_LIMITS, normalizeCustomUnitCode } from '@/src/utils/ledger';
import type { UnitOption } from '@/src/types/ledger';

interface InlineUnitCreateBoxProps {
  options: UnitOption[];
  enableConversion: boolean;
  code: string;
  onCodeChange: (value: string) => void;
  label: string;
  onLabelChange: (value: string) => void;
  conversionQtyText: string;
  onConversionQtyTextChange: (value: string) => void;
  conversionBaseUnit: string;
  onConversionBaseUnitChange: (value: string) => void;
  normalizedDraftCode: string;
  saving: boolean;
  error: string | null;
  onCancel: () => void;
  onSave: () => Promise<void>;
}

/**
 * Painel compacto inline para cadastro de nova unidade de medida e fator
 * opcional de conversão dentro do seletor de unidades.
 */
export function InlineUnitCreateBox({
  options,
  enableConversion,
  code,
  onCodeChange,
  label,
  onLabelChange,
  conversionQtyText,
  onConversionQtyTextChange,
  conversionBaseUnit,
  onConversionBaseUnitChange,
  normalizedDraftCode,
  saving,
  error,
  onCancel,
  onSave,
}: InlineUnitCreateBoxProps) {
  function handleEnterKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      void onSave();
    }
  }

  return (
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
          onChange={(e) => onCodeChange(e.target.value)}
          onKeyDown={handleEnterKey}
          placeholder="Sigla * (ex.: dz, bdj)"
          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-slate-900"
        />
        <input
          type="text"
          maxLength={40}
          value={label}
          onChange={(e) => onLabelChange(e.target.value)}
          onKeyDown={handleEnterKey}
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
              onChange={(e) => onConversionQtyTextChange(e.target.value)}
              placeholder="Ex.: 12"
              className="w-20 px-2 py-1 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
            <select
              value={conversionBaseUnit}
              onChange={(e) => onConversionBaseUnitChange(e.target.value)}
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
          onClick={onCancel}
          className="px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          Cancelar
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => void onSave()}
          className="px-3 py-1 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-60"
        >
          {saving ? 'Salvando...' : 'Criar unidade'}
        </button>
      </div>
    </div>
  );
}
