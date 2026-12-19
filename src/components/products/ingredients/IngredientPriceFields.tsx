import React from 'react';
import { UnitSelectWithCreate } from '@/src/components/UnitSelectWithCreate';
import type { IngredientFormState } from '@/src/hooks/useProductsCatalog';
import { formatIngredientNormalizedCost } from '@/src/utils/ledger';
import type { CustomUnit, CustomUnitInput, MeasureUnit, UnitOption } from '@/src/types/ledger';

interface IngredientPriceFieldsProps {
  ingForm: IngredientFormState;
  setIngForm: React.Dispatch<React.SetStateAction<IngredientFormState>>;
  measureUnitOptions: UnitOption[];
  ingPreviewQty: number | null;
  ingPreviewPrice: number | null;
  onCreateCustomUnit?: (input: CustomUnitInput) => Promise<CustomUnit>;
}

/**
 * Grupo de campos de quantidade, unidade, valor pago e pré-visualização do custo equivalente do ingrediente.
 */
export function IngredientPriceFields({
  ingForm,
  setIngForm,
  measureUnitOptions,
  ingPreviewQty,
  ingPreviewPrice,
  onCreateCustomUnit,
}: IngredientPriceFieldsProps) {
  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-3">
          <label className="block text-sm font-medium text-slate-700 mb-1">Qtd. ref. *</label>
          <input
            type="text"
            inputMode="decimal"
            required
            value={ingForm.packageQuantityText}
            onChange={(e) => setIngForm((f) => ({ ...f, packageQuantityText: e.target.value }))}
            placeholder="Ex.: 1 ou 395"
            className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
        <div className="sm:col-span-5">
          <label className="block text-sm font-medium text-slate-700 mb-1">Unidade *</label>
          <UnitSelectWithCreate
            value={ingForm.unit}
            onChange={(nextUnit) => setIngForm((f) => ({ ...f, unit: nextUnit as MeasureUnit }))}
            options={measureUnitOptions}
            onCreateUnit={onCreateCustomUnit}
            ariaLabel="Unidade do ingrediente"
          />
        </div>
        <div className="sm:col-span-4">
          <label className="block text-sm font-medium text-slate-700 mb-1">Valor pago (R$) *</label>
          <input
            type="text"
            inputMode="decimal"
            required
            value={ingForm.packagePriceText}
            onChange={(e) => setIngForm((f) => ({ ...f, packagePriceText: e.target.value }))}
            placeholder="Ex.: 6,90"
            className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
      </div>

      {ingPreviewQty !== null && ingPreviewPrice !== null && (
        <p className="text-xs text-slate-600 font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
          Custo equivalente:{' '}
          <strong className="text-slate-900">
            {formatIngredientNormalizedCost(ingPreviewPrice, ingPreviewQty, ingForm.unit)}
          </strong>
        </p>
      )}
    </>
  );
}
