import { UnitSelectWithCreate } from '@/src/components/UnitSelectWithCreate';
import { BLUEPRINT_LIMITS } from '@/src/utils/ledger';
import type { CustomUnit, CustomUnitInput, MeasureUnit, UnitOption } from '@/src/types/ledger';

interface PurchaseInlineIngredientFormProps {
  name: string;
  setName: (v: string) => void;
  qtyText: string;
  setQtyText: (v: string) => void;
  unit: MeasureUnit;
  setUnit: (v: MeasureUnit) => void;
  priceText: string;
  setPriceText: (v: string) => void;
  error: string | null;
  saving: boolean;
  measureUnitOptions: UnitOption[];
  onCreateCustomUnit?: (input: CustomUnitInput) => Promise<CustomUnit>;
  onCancel: () => void;
  onSave: () => Promise<void>;
}

/**
 * Formulário inline para cadastrar um novo ingrediente diretamente durante a entrada de compra.
 */
export function PurchaseInlineIngredientForm({
  name, setName, qtyText, setQtyText, unit, setUnit, priceText, setPriceText,
  error, saving, measureUnitOptions, onCreateCustomUnit, onCancel, onSave,
}: PurchaseInlineIngredientFormProps) {
  return (
    <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-900">
          Cadastrar ingrediente que ainda não está na lista
        </span>
        <button type="button" onClick={onCancel} className="text-xs text-slate-500 hover:text-slate-900">
          Cancelar
        </button>
      </div>
      {error && (
        <div className="p-2 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">{error}</div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
        <div className="sm:col-span-5">
          <label className="block text-[11px] font-medium text-slate-600 mb-1">Nome *</label>
          <input
            type="text"
            maxLength={BLUEPRINT_LIMITS.INGREDIENT_NAME_MAX}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex.: Chocolate em Pó 50%"
            className="w-full px-2.5 py-2 sm:py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-[11px] font-medium text-slate-600 mb-1">Qtd. *</label>
          <input
            type="text"
            inputMode="decimal"
            value={qtyText}
            onChange={(e) => setQtyText(e.target.value)}
            className="w-full px-2.5 py-2 sm:py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
        <div className="sm:col-span-3">
          <label className="block text-[11px] font-medium text-slate-600 mb-1">Medida *</label>
          <UnitSelectWithCreate
            value={unit}
            onChange={(val) => setUnit(val as MeasureUnit)}
            options={measureUnitOptions}
            onCreateUnit={onCreateCustomUnit}
            shortLabel
            selectClassName="flex-1 min-w-0 px-2 py-2 sm:py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            ariaLabel="Unidade do novo ingrediente"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-[11px] font-medium text-slate-600 mb-1">Valor pago (R$) *</label>
          <input
            type="text"
            inputMode="decimal"
            value={priceText}
            onChange={(e) => setPriceText(e.target.value)}
            placeholder="Ex.: 24,90"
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
          {saving ? 'Cadastrando...' : 'Cadastrar e incluir na compra'}
        </button>
      </div>
    </div>
  );
}
