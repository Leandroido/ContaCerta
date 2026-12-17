import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { UnitSelectWithCreate } from '@/src/components/UnitSelectWithCreate';
import type { KitIngredientDraftRow } from '@/src/hooks/useKitModalForm';
import {
  BLUEPRINT_LIMITS,
  computeIngredientLineCost,
  formatBRL,
  getCompatibleUnits,
  parsePositiveQuantity,
} from '@/src/utils/ledger';
import type { CustomUnit, CustomUnitInput, Ingredient, MeasureUnit } from '@/src/types/ledger';

interface InlineIngredientFormState {
  name: string;
  unit: MeasureUnit;
  packageQuantityText: string;
  packagePriceText: string;
  notes: string;
  recordedDate: string;
}

interface KitExtraIngredientsSectionProps {
  ingredients: Ingredient[];
  ingredientsById: Map<string, Ingredient>;
  customUnits: CustomUnit[];
  measureUnitOptions: Array<{ value: string; label: string; shortLabel?: string }>;
  ingredientRows: KitIngredientDraftRow[];
  setIngredientRows: React.Dispatch<React.SetStateAction<KitIngredientDraftRow[]>>;
  showInlineIngForm: boolean;
  setShowInlineIngForm: React.Dispatch<React.SetStateAction<boolean>>;
  inlineIngForm: InlineIngredientFormState;
  setInlineIngForm: React.Dispatch<React.SetStateAction<InlineIngredientFormState>>;
  inlineIngError: string | null;
  setInlineIngError: React.Dispatch<React.SetStateAction<string | null>>;
  savingInlineIng: boolean;
  canCreateIngredient: boolean;
  onCreateCustomUnit?: (input: CustomUnitInput) => Promise<CustomUnit>;
  onAddIngredientRow: () => void;
  onRemoveIngredientRow: (key: string) => void;
  onChangeKitIngredient: (key: string, nextIngredientId: string) => void;
  onSaveInlineIngredient: () => Promise<void>;
}

function formatQtyText(qty: number): string {
  return String(qty).replace('.', ',');
}

/**
 * Seção de ingredientes adicionais opcionais (embalagens, laços, insumos) dentro do modal de Kit.
 */
export function KitExtraIngredientsSection({
  ingredients,
  ingredientsById,
  customUnits,
  measureUnitOptions,
  ingredientRows,
  setIngredientRows,
  showInlineIngForm,
  setShowInlineIngForm,
  inlineIngForm,
  setInlineIngForm,
  inlineIngError,
  setInlineIngError,
  savingInlineIng,
  canCreateIngredient,
  onCreateCustomUnit,
  onAddIngredientRow,
  onRemoveIngredientRow,
  onChangeKitIngredient,
  onSaveInlineIngredient,
}: KitExtraIngredientsSectionProps) {
  return (
    <div className="border-t border-slate-200 pt-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Ingredientes adicionais do kit (opcional)</h3>
          <p className="text-xs text-slate-500">
            Embalagens, laços ou insumos extras adicionados ao kit têm seu custo somado ao custo dos produtos.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canCreateIngredient && (
            <button
              type="button"
              onClick={() => {
                setInlineIngError(null);
                setShowInlineIngForm((v) => !v);
              }}
              className="min-h-[38px] inline-flex items-center gap-1 px-2.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Novo ingrediente
            </button>
          )}
          <button
            type="button"
            disabled={ingredients.length === 0}
            onClick={onAddIngredientRow}
            className="min-h-[38px] inline-flex items-center gap-1 px-2.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-40 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Adicionar ingrediente
          </button>
        </div>
      </div>

      {showInlineIngForm && canCreateIngredient && (
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-900">Cadastrar novo ingrediente</span>
            <button
              type="button"
              onClick={() => setShowInlineIngForm(false)}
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
                placeholder="Ex.: Caixa de Presente"
                className="w-full px-2.5 py-2 sm:py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-medium text-slate-600 mb-1">Qtd. Ref. *</label>
              <input
                type="text"
                inputMode="decimal"
                value={inlineIngForm.packageQuantityText}
                onChange={(e) => setInlineIngForm((f) => ({ ...f, packageQuantityText: e.target.value }))}
                placeholder="1"
                className="w-full px-2.5 py-2 sm:py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-[11px] font-medium text-slate-600 mb-1">Medida *</label>
              <UnitSelectWithCreate
                value={inlineIngForm.unit}
                onChange={(nextUnit) => setInlineIngForm((f) => ({ ...f, unit: nextUnit as MeasureUnit }))}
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
                onChange={(e) => setInlineIngForm((f) => ({ ...f, packagePriceText: e.target.value }))}
                placeholder="Ex.: 4,50"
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
              {savingInlineIng ? 'Salvando...' : 'Salvar e adicionar ao kit'}
            </button>
          </div>
        </div>
      )}

      {ingredientRows.length === 0 ? (
        <p className="text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg px-3 py-2.5">
          {ingredients.length === 0
            ? 'Nenhum ingrediente cadastrado. Use "+ Novo ingrediente" se precisar somar embalagens ou insumos ao kit.'
            : 'Nenhum ingrediente adicional vinculado a este kit.'}
        </p>
      ) : (
        <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
          {ingredientRows.map((row) => {
            const ing = ingredientsById.get(row.ingredientId);
            const compatibleUnits = ing ? getCompatibleUnits(ing.unit, customUnits) : [row.unit];
            const qty = parsePositiveQuantity(row.quantityText) ?? 0;
            const lineCost = ing ? computeIngredientLineCost(qty, row.unit, ing, customUnits) : null;

            return (
              <div key={row.key} className="p-3 grid grid-cols-12 gap-2 items-end">
                <div className="col-span-12 sm:col-span-5">
                  <label className="block text-[11px] text-slate-500 mb-1">Ingrediente</label>
                  <select
                    value={row.ingredientId}
                    onChange={(e) => onChangeKitIngredient(row.key, e.target.value)}
                    className="w-full px-2.5 py-2 sm:py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                  >
                    {ingredients.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name} ({formatBRL(item.packagePriceCents)} / {formatQtyText(item.packageQuantity)}{' '}
                        {item.unit})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-span-4 sm:col-span-2">
                  <label className="block text-[11px] text-slate-500 mb-1">Qtd.</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={row.quantityText}
                    onChange={(e) =>
                      setIngredientRows((prev) =>
                        prev.map((r) => (r.key === row.key ? { ...r, quantityText: e.target.value } : r))
                      )
                    }
                    className="w-full px-2.5 py-2 sm:py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>

                <div className="col-span-4 sm:col-span-2">
                  <label className="block text-[11px] text-slate-500 mb-1">Medida</label>
                  <select
                    value={row.unit}
                    onChange={(e) =>
                      setIngredientRows((prev) =>
                        prev.map((r) =>
                          r.key === row.key ? { ...r, unit: e.target.value as MeasureUnit } : r
                        )
                      )
                    }
                    className="w-full px-2 py-2 sm:py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                  >
                    {compatibleUnits.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-span-3 sm:col-span-2 text-right">
                  <span className="block text-[11px] text-slate-500 mb-1">Custo linha</span>
                  <span className="inline-block py-2 sm:py-1.5 text-xs font-mono tabular-nums font-medium text-slate-900">
                    {lineCost?.compatible ? formatBRL(lineCost.roundedCents) : 'Incomp.'}
                  </span>
                </div>

                <div className="col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => onRemoveIngredientRow(row.key)}
                    aria-label={`Remover ${ing?.name ?? 'ingrediente'} do kit`}
                    className="min-h-[40px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-red-700 rounded-lg"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
