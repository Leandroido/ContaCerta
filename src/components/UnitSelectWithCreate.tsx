import React from 'react';
import { Plus, X } from 'lucide-react';
import { useInlineUnitCreation } from '@/src/hooks/useInlineUnitCreation';
import { InlineUnitCreateBox } from '@/src/components/units/InlineUnitCreateBox';
import type { CustomUnit, CustomUnitInput, UnitOption } from '@/src/types/ledger';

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
  const inline = useInlineUnitCreation({
    enableConversion,
    onCreateUnit,
    onCreated: onChange,
  });

  const hasCurrentValueInOptions = options.some((o) => o.value === value);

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
          {!hasCurrentValueInOptions && value && <option value={value}>{value}</option>}
          {options.map((u) => (
            <option key={u.value} value={u.value}>
              {shortLabel ? u.value : u.label}
            </option>
          ))}
        </select>

        {onCreateUnit && (
          <button
            type="button"
            onClick={inline.toggleCreating}
            title="Criar nova unidade"
            aria-label="Criar nova unidade"
            className="min-h-[42px] sm:min-h-[36px] px-2.5 inline-flex items-center justify-center gap-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg shrink-0 whitespace-nowrap transition-colors"
          >
            {inline.creating ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{inline.creating ? 'Fechar' : 'Unidade'}</span>
          </button>
        )}
      </div>

      {inline.creating && onCreateUnit && (
        <InlineUnitCreateBox
          options={options}
          enableConversion={enableConversion}
          code={inline.code}
          onCodeChange={inline.setCode}
          label={inline.label}
          onLabelChange={inline.setLabel}
          conversionQtyText={inline.conversionQtyText}
          onConversionQtyTextChange={inline.setConversionQtyText}
          conversionBaseUnit={inline.conversionBaseUnit}
          onConversionBaseUnitChange={inline.setConversionBaseUnit}
          normalizedDraftCode={inline.normalizedDraftCode}
          saving={inline.saving}
          error={inline.error}
          onCancel={inline.cancelCreating}
          onSave={inline.handleSaveCustomUnit}
        />
      )}
    </div>
  );
}
