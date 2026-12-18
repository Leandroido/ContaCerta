import type React from 'react';
import { Plus } from 'lucide-react';
import { BLUEPRINT_LIMITS, normalizeCustomUnitCode } from '@/src/utils/ledger';
import type { UnitOption } from '@/src/types/ledger';

interface SettingsUnitCreateFormProps {
  newUnitCode: string;
  setNewUnitCode: (v: string) => void;
  newUnitLabel: string;
  setNewUnitLabel: (v: string) => void;
  newUnitConvQty: string;
  setNewUnitConvQty: (v: string) => void;
  newUnitConvBase: string;
  setNewUnitConvBase: (v: string) => void;
  createConversionOptions: UnitOption[];
  savingUnit: boolean;
  onCreateUnitSubmit: (e: React.FormEvent) => Promise<void>;
}

/**
 * Formulário de cadastro de nova unidade de medida com equivalência de conversão opcional.
 */
export function SettingsUnitCreateForm({
  newUnitCode,
  setNewUnitCode,
  newUnitLabel,
  setNewUnitLabel,
  newUnitConvQty,
  setNewUnitConvQty,
  newUnitConvBase,
  setNewUnitConvBase,
  createConversionOptions,
  savingUnit,
  onCreateUnitSubmit,
}: SettingsUnitCreateFormProps) {
  return (
    <form onSubmit={onCreateUnitSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
      <input
        type="text"
        required
        maxLength={BLUEPRINT_LIMITS.PRODUCT_UNIT_MAX}
        value={newUnitCode}
        onChange={(e) => setNewUnitCode(e.target.value)}
        placeholder="Sigla (ex.: dz, bdj, cx)"
        className="sm:col-span-4 min-h-[42px] sm:min-h-0 px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
      />
      <input
        type="text"
        maxLength={40}
        value={newUnitLabel}
        onChange={(e) => setNewUnitLabel(e.target.value)}
        placeholder="Descrição (ex.: Dúzia, Bandeja, Caixa)"
        className="sm:col-span-5 min-h-[42px] sm:min-h-0 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
      />
      <button
        type="submit"
        disabled={savingUnit}
        className="sm:col-span-3 min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-60 whitespace-nowrap"
      >
        <Plus className="w-3.5 h-3.5 shrink-0" />
        Adicionar Unidade
      </button>

      <div className="sm:col-span-12 flex flex-wrap items-center gap-2 pt-1 text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
        <span className="font-medium text-slate-700">Equivalência opcional:</span>
        <span>1 {normalizeCustomUnitCode(newUnitCode) || 'unidade'} =</span>
        <input
          type="text"
          inputMode="decimal"
          value={newUnitConvQty}
          onChange={(e) => setNewUnitConvQty(e.target.value)}
          placeholder="Qtd (ex: 12)"
          className="w-28 px-2 py-1 text-xs bg-white border border-slate-300 rounded font-mono"
        />
        <select
          value={newUnitConvBase}
          onChange={(e) => setNewUnitConvBase(e.target.value)}
          className="px-2 py-1 text-xs bg-white border border-slate-300 rounded"
        >
          <option value="">Selecione a unidade base...</option>
          {createConversionOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      </div>
    </form>
  );
}
