/**
 * Bloco de custo manual (sem receita), observações de preparo e alerta de preço abaixo do custo.
 */
import type React from 'react';
import type { ProductFormState } from '@/src/hooks/useProductsCatalog';
import { BLUEPRINT_LIMITS, formatBRL } from '@/src/utils/ledger';

interface ProductManualCostAndNotesProps {
  hasRecipeRows: boolean;
  form: ProductFormState;
  setForm: React.Dispatch<React.SetStateAction<ProductFormState>>;
  sellingPriceCentsDraft: number | null;
  effectiveDraftCostCents: number | undefined;
}

/**
 * Renderiza custo manual opcional quando não há receita, notas de preparo e alerta de margem.
 */
export function ProductManualCostAndNotes({
  hasRecipeRows,
  form,
  setForm,
  sellingPriceCentsDraft,
  effectiveDraftCostCents,
}: ProductManualCostAndNotesProps) {
  return (
    <>
      {!hasRecipeRows && (
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
          <div className="text-xs text-slate-600">
            Sem receita vinculada. Você pode cadastrar ingredientes acima ou informar o custo unitário manualmente para itens de revenda.
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Custo unitário manual (R$)
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={form.manualCostText}
              onChange={(e) => setForm((f) => ({ ...f, manualCostText: e.target.value }))}
              placeholder="Opcional (ex.: 15,00)"
              className="w-full px-3 py-2 sm:py-1.5 text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
        </div>
      )}

      <div>
        <div className="flex items-center justify-between mb-1">
          <label htmlFor="product-recipe-notes" className="block text-xs font-medium text-slate-700">
            Observação da receita
          </label>
          <span className="text-[11px] font-mono tabular-nums text-slate-400">
            {form.recipeNotes.length}/{BLUEPRINT_LIMITS.PRODUCT_RECIPE_NOTES_MAX}
          </span>
        </div>
        <textarea
          id="product-recipe-notes"
          rows={2}
          maxLength={BLUEPRINT_LIMITS.PRODUCT_RECIPE_NOTES_MAX}
          value={form.recipeNotes}
          onChange={(e) => setForm((f) => ({ ...f, recipeNotes: e.target.value }))}
          placeholder="Ex.: Modo de preparo, tempo de forno, ponto da massa ou observações de rendimento..."
          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 resize-y"
        />
      </div>

      {sellingPriceCentsDraft !== null &&
        effectiveDraftCostCents !== undefined &&
        sellingPriceCentsDraft < effectiveDraftCostCents && (
          <p className="text-xs font-medium text-red-700">
            Atenção: o preço de venda ({formatBRL(sellingPriceCentsDraft)}) está abaixo do custo unitário calculado ({formatBRL(effectiveDraftCostCents)}).
          </p>
        )}
    </>
  );
}
