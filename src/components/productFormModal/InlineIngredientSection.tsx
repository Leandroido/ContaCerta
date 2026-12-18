/**
 * Formulário inline de cadastro rápido de ingrediente dentro da ficha técnica do produto.
 */
import type React from 'react';
import { UnitSelectWithCreate } from '@/src/components/UnitSelectWithCreate';
import type { IngredientFormState } from '@/src/hooks/useProductsCatalog';
import type {
  CustomUnit,
  CustomUnitInput,
  MeasureUnit,
  UnitOption,
} from '@/src/types/ledger';
import { BLUEPRINT_LIMITS } from '@/src/utils/ledger';

interface InlineIngredientSectionProps {
  inlineIngForm: IngredientFormState;
  setInlineIngForm: React.Dispatch<React.SetStateAction<IngredientFormState>>;
  inlineIngError: string | null;
  savingInlineIng: boolean;
  measureUnitOptions: UnitOption[];
  onCreateCustomUnit?: (input: CustomUnitInput) => Promise<CustomUnit>;
  onCancel: () => void;
  onSaveInlineIngredient: () => Promise<void>;
}

/**
 * Painel inline para cadastrar um novo ingrediente e adicioná-lo direto na receita.
 */
export function InlineIngredientSection({
  inlineIngForm,
  setInlineIngForm,
  inlineIngError,
  savingInlineIng,
  measureUnitOptions,
  onCreateCustomUnit,
  onCancel,
  onSaveInlineIngredient,
}: InlineIngredientSectionProps) {
  return (
    <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-900">Cadastrar novo ingrediente</span>
        <button
          type="button"
          onClick={onCancel}
          className="text-xs text-slate-500 hover:text-slate-900"
        >
          Cancelar
        </button>
      </div>
      {inlineIngError && (
        <div className="p-2 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">
          {inlineIngError}
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
        <div className="sm:col-span-4">
          <label className="block text-[11px] font-medium text-slate-600 mb-1">Nome *</label>
          <input
            type="text"
            maxLength={BLUEPRINT_LIMITS.INGREDIENT_NAME_MAX}
            value={inlineIngForm.name}
            onChange={(e) => setInlineIngForm((f) => ({ ...f, name: e.target.value }))}
            placeholder="Ex.: Farinha de Trigo"
            className="w-full px-2.5 py-2 sm:py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-[11px] font-medium text-slate-600 mb-1">Qtd. Ref. *</label>
          <input
            type="text"
            inputMode="decimal"
            value={inlineIngForm.packageQuantityText}
            onChange={(e) =>
              setInlineIngForm((f) => ({ ...f, packageQuantityText: e.target.value }))
            }
            placeholder="1"
            className="w-full px-2.5 py-2 sm:py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
        <div className="sm:col-span-3">
          <label className="block text-[11px] font-medium text-slate-600 mb-1">Medida *</label>
          <UnitSelectWithCreate
            value={inlineIngForm.unit}
            onChange={(nextUnit) =>
              setInlineIngForm((f) => ({ ...f, unit: nextUnit as MeasureUnit }))
            }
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
            value={inlineIngForm.packagePriceText}
            onChange={(e) =>
              setInlineIngForm((f) => ({ ...f, packagePriceText: e.target.value }))
            }
            placeholder="Ex.: 6,50"
            className="w-full px-2.5 py-2 sm:py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
      </div>
      <div className="flex justify-end">
        <button
          type="button"
          disabled={savingInlineIng}
          onClick={() => void onSaveInlineIngredient()}
          className="min-h-[40px] sm:min-h-0 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-60"
        >
          {savingInlineIng ? 'Salvando...' : 'Salvar e adicionar na receita'}
        </button>
      </div>
    </div>
  );
}
