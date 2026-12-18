/**
 * Editor interativo das linhas de ingredientes e rendimento da receita do produto.
 */
import type React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { ProductRecipeCostSummary } from '@/src/components/productFormModal/ProductRecipeCostSummary';
import { ProductRecipeRowItem } from '@/src/components/productFormModal/ProductRecipeRowItem';
import type { ProductFormState, RecipeDraftRow } from '@/src/hooks/useProductsCatalog';
import type { CustomUnit, Ingredient, RecipeCostSummary } from '@/src/types/ledger';

interface ProductRecipeEditorViewProps {
  form: ProductFormState;
  setForm: React.Dispatch<React.SetStateAction<ProductFormState>>;
  recipeRows: RecipeDraftRow[];
  setRecipeRows: React.Dispatch<React.SetStateAction<RecipeDraftRow[]>>;
  ingredients: Ingredient[];
  ingredientsById: Map<string, Ingredient>;
  customUnits: CustomUnit[];
  liveRecipeSummary: RecipeCostSummary | null;
  sellingPriceCentsDraft: number | null;
  effectiveDraftCostCents: number | undefined;
  onChangeRecipeIngredient: (key: string, nextIngredientId: string) => void;
  onRemoveRecipeRow: (key: string) => void;
  onConcludeRecipe: () => void;
}

/**
 * Lista editável de ingredientes da receita, cálculo de rendimento e conclusão.
 */
export function ProductRecipeEditorView({
  form,
  setForm,
  recipeRows,
  setRecipeRows,
  ingredients,
  ingredientsById,
  customUnits,
  liveRecipeSummary,
  sellingPriceCentsDraft,
  effectiveDraftCostCents,
  onChangeRecipeIngredient,
  onRemoveRecipeRow,
  onConcludeRecipe,
}: ProductRecipeEditorViewProps) {
  return (
    <div className="space-y-3">
      <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
        {recipeRows.map((row) => (
          <ProductRecipeRowItem
            key={row.key}
            row={row}
            ingredients={ingredients}
            ingredientsById={ingredientsById}
            customUnits={customUnits}
            setRecipeRows={setRecipeRows}
            onChangeRecipeIngredient={onChangeRecipeIngredient}
            onRemoveRecipeRow={onRemoveRecipeRow}
          />
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 bg-slate-50 border border-slate-200 rounded-lg p-3.5 items-center">
        <div className="sm:col-span-4">
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            Rendimento da receita ({form.unit})
          </label>
          <input
            type="text"
            inputMode="decimal"
            value={form.recipeYieldText}
            onChange={(e) => setForm((f) => ({ ...f, recipeYieldText: e.target.value }))}
            placeholder="1"
            className="w-full px-2.5 py-2 sm:py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>

        <div className="sm:col-span-8 flex flex-wrap items-center justify-between sm:justify-end gap-4 text-xs">
          <ProductRecipeCostSummary
            unit={form.unit}
            liveRecipeSummary={liveRecipeSummary}
            sellingPriceCentsDraft={sellingPriceCentsDraft}
            effectiveDraftCostCents={effectiveDraftCostCents}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-slate-500">
          Ao finalizar os ingredientes e o rendimento, marque a receita como concluída.
        </span>
        <button
          type="button"
          onClick={onConcludeRecipe}
          className="min-h-[40px] sm:min-h-[36px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg whitespace-nowrap"
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          Concluir receita
        </button>
      </div>
    </div>
  );
}
