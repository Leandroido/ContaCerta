import React from 'react';
import { UnitSelectWithCreate } from '@/src/components/UnitSelectWithCreate';
import type { InlineIngredientFormState } from '@/src/types/kitExtraIngredients';
import type { CustomUnit, CustomUnitInput, MeasureUnit } from '@/src/types/ledger';
import { BLUEPRINT_LIMITS } from '@/src/utils/ledger';

interface KitInlineIngredientFormProps {
  form: InlineIngredientFormState;
  setForm: React.Dispatch<React.SetStateAction<InlineIngredientFormState>>;
  measureUnitOptions: Array<{ value: string; label: string; shortLabel?: string }>;
  error: string | null;
  saving: boolean;
  onCancel: () => void;
  onSave: () => Promise<void>;
  onCreateCustomUnit?: (input: CustomUnitInput) => Promise<CustomUnit>;
}

/**
 * Formulário inline para cadastro rápido de um novo ingrediente diretamente no modal de kit.
 */
export function KitInlineIngredientForm({
  form,
  setForm,
  measureUnitOptions,
  error,
  saving,
  onCancel,
  onSave,
  onCreateCustomUnit,
}: KitInlineIngredientFormProps) {
  return (
    <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-900">Cadastrar novo ingrediente</span>
        <button type="button" onClick={onCancel} className="text-xs text-slate-500 hover:text-slate-900">
          Cancelar
        </button>
      </div>
      {error && (
        <div className="p-2 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">
          {error}
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
        <div className="sm:col-span-4">
          <label className="block text-[11px] font-medium text-slate-600 mb-1">Nome *</label>
          <input
            type="text"
            maxLength={BLUEPRINT_LIMITS.INGREDIENT_NAME_MAX}
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            placeholder="Ex.: Caixa de Presente"
            className="w-full px-2.5 py-2 sm:py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-[11px] font-medium text-slate-600 mb-1">Qtd. Ref. *</label>
          <input
            type="text"
            inputMode="decimal"
            value={form.packageQuantityText}
            onChange={(e) => setForm((f) => ({ ...f, packageQuantityText: e.target.value }))}
            placeholder="1"
            className="w-full px-2.5 py-2 sm:py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
        <div className="sm:col-span-3">
          <label className="block text-[11px] font-medium text-slate-600 mb-1">Medida *</label>
          <UnitSelectWithCreate
            value={form.unit}
            onChange={(nextUnit) => setForm((f) => ({ ...f, unit: nextUnit as MeasureUnit }))}
            options={measureUnitOptions}
            onCreateUnit={onCreateCustomUnit}
            shortLabel
            selectClassName="flex-1 min-w-0 px-2 py-2 sm:py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            ariaLabel="Medida do ingrediente"
          />
        </div>
        <div className="sm:col-span-3">
          <label className="block text-[11px] font-medium text-slate-600 mb-1">Valor pago (R$) *</label>
          <input
            type="text"
            inputMode="decimal"
            value={form.packagePriceText}
            onChange={(e) => setForm((f) => ({ ...f, packagePriceText: e.target.value }))}
            placeholder="Ex.: 4,50"
            className="w-full px-2.5 py-2 sm:py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
      </div>
      <div className="flex justify-end">
        <button
          type="button"
          disabled={saving}
          onClick={() => void onSave()}
          className="min-h-[40px] sm:min-h-0 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-60"
        >
          {saving ? 'Salvando...' : 'Salvar e adicionar ao kit'}
        </button>
      </div>
    </div>
  );
}
