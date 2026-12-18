import React from 'react';
import { Plus } from 'lucide-react';
import { KitExtraIngredientRow } from '@/src/components/kits/KitExtraIngredientRow';
import { KitInlineIngredientForm } from '@/src/components/kits/KitInlineIngredientForm';
import type { KitExtraIngredientsSectionProps } from '@/src/types/kitExtraIngredients';

/**
 * Seção de ingredientes adicionais opcionais (embalagens, laços, insumos) dentro do modal de Kit.
 */
export function KitExtraIngredientsSection(props: KitExtraIngredientsSectionProps) {
  const {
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
  } = props;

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
        <KitInlineIngredientForm
          form={inlineIngForm}
          setForm={setInlineIngForm}
          measureUnitOptions={measureUnitOptions}
          error={inlineIngError}
          saving={savingInlineIng}
          onCancel={() => setShowInlineIngForm(false)}
          onSave={onSaveInlineIngredient}
          onCreateCustomUnit={onCreateCustomUnit}
        />
      )}

      {ingredientRows.length === 0 ? (
        <p className="text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg px-3 py-2.5">
          {ingredients.length === 0
            ? 'Nenhum ingrediente cadastrado. Use "+ Novo ingrediente" se precisar somar embalagens ou insumos ao kit.'
            : 'Nenhum ingrediente adicional vinculado a este kit.'}
        </p>
      ) : (
        <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
          {ingredientRows.map((row) => (
            <KitExtraIngredientRow
              key={row.key}
              row={row}
              ingredients={ingredients}
              ingredient={ingredientsById.get(row.ingredientId)}
              customUnits={customUnits}
              onChangeIngredient={onChangeKitIngredient}
              onChangeQuantity={(key, quantityText) =>
                setIngredientRows((prev) => prev.map((r) => (r.key === key ? { ...r, quantityText } : r)))
              }
              onChangeUnit={(key, unit) =>
                setIngredientRows((prev) => prev.map((r) => (r.key === key ? { ...r, unit } : r)))
              }
              onRemove={onRemoveIngredientRow}
            />
          ))}
        </div>
      )}
    </div>
  );
}
