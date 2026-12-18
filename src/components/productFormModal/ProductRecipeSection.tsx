/**
 * Seção de receita, custo unitário (automático ou manual) e observações de preparo do produto.
 */
import { CheckCircle2, Plus, Scale } from 'lucide-react';
import { InlineIngredientSection } from '@/src/components/productFormModal/InlineIngredientSection';
import { ProductManualCostAndNotes } from '@/src/components/productFormModal/ProductManualCostAndNotes';
import { ProductRecipeCompletedView } from '@/src/components/productFormModal/ProductRecipeCompletedView';
import { ProductRecipeEditorView } from '@/src/components/productFormModal/ProductRecipeEditorView';
import type { ProductRecipeSectionProps } from '@/src/types/productFormModal';

/**
 * Orquestra cabeçalho da receita, cadastro inline de ingrediente, edição e observações.
 */
export function ProductRecipeSection(props: ProductRecipeSectionProps) {
  const {
    form, setForm, recipeRows, setRecipeRows, recipeActionError, setRecipeActionError,
    showInlineIngForm, setShowInlineIngForm, inlineIngForm, setInlineIngForm,
    inlineIngError, setInlineIngError, savingInlineIng, ingredients, ingredientsById,
    customUnits, measureUnitOptions, liveRecipeSummary, sellingPriceCentsDraft,
    effectiveDraftCostCents, onCreateCustomUnit, onAddRecipeRow, onRemoveRecipeRow,
    onChangeRecipeIngredient, onConcludeRecipe, onSaveInlineIngredient,
  } = props;

  return (
    <div className="border-t border-slate-200 pt-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5">
              <Scale className="w-4 h-4 text-slate-600" />
              Receita e Preço de Custo
            </span>
            {recipeRows.length > 0 && form.recipeCompleted && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Concluída
              </span>
            )}
          </h3>
          <p className="text-xs text-slate-500">
            Cadastre ou adicione ingredientes para calcular o custo automaticamente ou informe um custo manual.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setInlineIngError(null);
              setShowInlineIngForm((v) => !v);
            }}
            className="min-h-[38px] px-2.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap"
          >
            {showInlineIngForm ? 'Fechar novo ingr.' : '+ Novo ingrediente'}
          </button>
          <button
            type="button"
            disabled={ingredients.length === 0}
            onClick={onAddRecipeRow}
            className="min-h-[38px] inline-flex items-center gap-1 px-2.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-40 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Adicionar na receita
          </button>
        </div>
      </div>

      {recipeActionError && (
        <div className="p-2.5 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">
          {recipeActionError}
        </div>
      )}

      {showInlineIngForm && (
        <InlineIngredientSection
          inlineIngForm={inlineIngForm}
          setInlineIngForm={setInlineIngForm}
          inlineIngError={inlineIngError}
          savingInlineIng={savingInlineIng}
          measureUnitOptions={measureUnitOptions}
          onCreateCustomUnit={onCreateCustomUnit}
          onCancel={() => setShowInlineIngForm(false)}
          onSaveInlineIngredient={onSaveInlineIngredient}
        />
      )}

      {recipeRows.length > 0 &&
        (form.recipeCompleted ? (
          <ProductRecipeCompletedView
            unit={form.unit}
            recipeYieldText={form.recipeYieldText}
            recipeRows={recipeRows}
            ingredientsById={ingredientsById}
            customUnits={customUnits}
            liveRecipeSummary={liveRecipeSummary}
            sellingPriceCentsDraft={sellingPriceCentsDraft}
            effectiveDraftCostCents={effectiveDraftCostCents}
            onReopenRecipe={() => {
              setRecipeActionError(null);
              setForm((f) => ({ ...f, recipeCompleted: false }));
            }}
          />
        ) : (
          <ProductRecipeEditorView
            form={form}
            setForm={setForm}
            recipeRows={recipeRows}
            setRecipeRows={setRecipeRows}
            ingredients={ingredients}
            ingredientsById={ingredientsById}
            customUnits={customUnits}
            liveRecipeSummary={liveRecipeSummary}
            sellingPriceCentsDraft={sellingPriceCentsDraft}
            effectiveDraftCostCents={effectiveDraftCostCents}
            onChangeRecipeIngredient={onChangeRecipeIngredient}
            onRemoveRecipeRow={onRemoveRecipeRow}
            onConcludeRecipe={onConcludeRecipe}
          />
        ))}

      <ProductManualCostAndNotes
        hasRecipeRows={recipeRows.length > 0}
        form={form}
        setForm={setForm}
        sellingPriceCentsDraft={sellingPriceCentsDraft}
        effectiveDraftCostCents={effectiveDraftCostCents}
      />
    </div>
  );
}
