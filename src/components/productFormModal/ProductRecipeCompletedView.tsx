/**
 * Visualização resumida da receita após ser marcada como concluída.
 */
import { CheckCircle2, Pencil } from 'lucide-react';
import { ProductRecipeCostSummary } from '@/src/components/productFormModal/ProductRecipeCostSummary';
import type { RecipeDraftRow } from '@/src/hooks/useProductsCatalog';
import type { CustomUnit, Ingredient, RecipeCostSummary } from '@/src/types/ledger';
import {
  computeIngredientLineCost,
  formatBRL,
  parsePositiveQuantity,
} from '@/src/utils/ledger';

interface ProductRecipeCompletedViewProps {
  unit: string;
  recipeYieldText: string;
  recipeRows: RecipeDraftRow[];
  ingredientsById: Map<string, Ingredient>;
  customUnits: CustomUnit[];
  liveRecipeSummary: RecipeCostSummary | null;
  sellingPriceCentsDraft: number | null;
  effectiveDraftCostCents: number | undefined;
  onReopenRecipe: () => void;
}

/**
 * Cartão de revisão da receita concluída com custos por ingrediente e botão de reabertura.
 */
export function ProductRecipeCompletedView({
  unit,
  recipeYieldText,
  recipeRows,
  ingredientsById,
  customUnits,
  liveRecipeSummary,
  sellingPriceCentsDraft,
  effectiveDraftCostCents,
  onReopenRecipe,
}: ProductRecipeCompletedViewProps) {
  return (
    <div className="bg-emerald-50/60 border border-emerald-200 rounded-lg p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <div className="text-xs">
            <p className="font-semibold text-emerald-900">Receita concluída</p>
            <p className="text-emerald-800">
              {recipeRows.length} {recipeRows.length === 1 ? 'ingrediente' : 'ingredientes'} · Rendimento:{' '}
              <span className="font-mono tabular-nums font-medium">
                {recipeYieldText || '1'} {unit}
              </span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onReopenRecipe}
          className="min-h-[38px] inline-flex items-center gap-1.5 px-3 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap"
        >
          <Pencil className="w-3.5 h-3.5" />
          Reabrir receita
        </button>
      </div>

      <div className="bg-white border border-emerald-200/80 rounded-lg divide-y divide-slate-100">
        {recipeRows.map((row) => {
          const ing = ingredientsById.get(row.ingredientId);
          const qty = parsePositiveQuantity(row.quantityText) ?? 0;
          const lineCost = ing ? computeIngredientLineCost(qty, row.unit, ing, customUnits) : null;
          return (
            <div
              key={row.key}
              className="px-3 py-2 flex items-center justify-between gap-3 text-xs"
            >
              <div className="min-w-0">
                <span className="font-medium text-slate-900">{ing?.name ?? 'Ingrediente'}</span>
                <span className="text-slate-500 ml-2 font-mono tabular-nums">
                  {row.quantityText} {row.unit}
                </span>
              </div>
              <span className="font-mono tabular-nums font-medium text-slate-900 shrink-0">
                {lineCost?.compatible ? formatBRL(lineCost.roundedCents) : '—'}
              </span>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 pt-1 text-xs">
        <ProductRecipeCostSummary
          unit={unit}
          liveRecipeSummary={liveRecipeSummary}
          sellingPriceCentsDraft={sellingPriceCentsDraft}
          effectiveDraftCostCents={effectiveDraftCostCents}
        />
      </div>
    </div>
  );
}
