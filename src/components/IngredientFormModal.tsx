import React from 'react';
import { X } from 'lucide-react';
import { UnitSelectWithCreate } from '@/src/components/UnitSelectWithCreate';
import type { IngredientFormState } from '@/src/hooks/useProductsCatalog';
import { BLUEPRINT_LIMITS, formatIngredientNormalizedCost } from '@/src/utils/ledger';
import type { CustomUnit, CustomUnitInput, Ingredient, MeasureUnit, UnitOption } from '@/src/types/ledger';

interface IngredientFormModalProps {
  open: boolean;
  onClose: () => void;
  editingIngredient: Ingredient | null;
  ingForm: IngredientFormState;
  setIngForm: React.Dispatch<React.SetStateAction<IngredientFormState>>;
  forceLogHistory: boolean;
  setForceLogHistory: (checked: boolean) => void;
  ingSubmitting: boolean;
  ingFormError: string | null;
  measureUnitOptions: UnitOption[];
  ingPreviewQty: number | null;
  ingPreviewPrice: number | null;
  onCreateCustomUnit?: (input: CustomUnitInput) => Promise<CustomUnit>;
  onSubmit: (e: React.FormEvent) => Promise<void>;
}

/**
 * Modal de criação, edição e atualização de preço de ingredientes.
 */
export function IngredientFormModal({
  open,
  onClose,
  editingIngredient,
  ingForm,
  setIngForm,
  forceLogHistory,
  setForceLogHistory,
  ingSubmitting,
  ingFormError,
  measureUnitOptions,
  ingPreviewQty,
  ingPreviewPrice,
  onCreateCustomUnit,
  onSubmit,
}: IngredientFormModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/50">
      <div className="bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl w-full max-w-lg p-5 sm:p-6 space-y-5 max-h-[92dvh] overflow-y-auto pb-safe">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            {editingIngredient ? 'Editar Ingrediente / Atualizar Preço' : 'Novo Ingrediente'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {ingFormError && (
          <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">{ingFormError}</div>
        )}

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Nome do ingrediente *</label>
            <input
              type="text"
              required
              maxLength={BLUEPRINT_LIMITS.INGREDIENT_NAME_MAX}
              value={ingForm.name}
              onChange={(e) => setIngForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Ex.: Leite Condensado 395g"
              className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Data de referência</label>
              <input
                type="date"
                value={ingForm.recordedDate}
                onChange={(e) => setIngForm((f) => ({ ...f, recordedDate: e.target.value }))}
                className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Observação / Fornecedor</label>
              <input
                type="text"
                maxLength={BLUEPRINT_LIMITS.INGREDIENT_NOTES_MAX}
                value={ingForm.notes}
                onChange={(e) => setIngForm((f) => ({ ...f, notes: e.target.value }))}
                placeholder="Ex.: Atacado Centro"
                className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </div>

          {editingIngredient && (
            <div className="space-y-2">
              <p className="text-xs text-slate-500">
                Alterar o valor ou medida registra automaticamente o novo preço no histórico e recalcula o custo dos produtos vinculados (sem alterar lucros de vendas anteriores).
              </p>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={forceLogHistory}
                  onChange={(e) => setForceLogHistory(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                />
                Registrar cotação no histórico mesmo se o valor não mudar
              </label>
            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] sm:min-h-0 px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={ingSubmitting}
              className="min-h-[44px] sm:min-h-0 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-60"
            >
              {ingSubmitting ? 'Salvando...' : editingIngredient ? 'Salvar Alterações' : 'Salvar Ingrediente'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
