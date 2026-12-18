import { CheckCircle2, Layers } from 'lucide-react';
import { formatProductQtyText } from '@/src/utils/productsCatalogHelpers';
import { formatBRL } from '@/src/utils/ledger';
import type { ProductCardSummary } from '@/src/utils/productCardSummary';
import type { Product } from '@/src/types/ledger';

interface ProductCardDetailsProps {
  product: Product;
  summary: ProductCardSummary;
  recipesCount: number;
  kitLinesCount: number;
}

/**
 * Seção de métricas unitárias (custo, venda e lucro) e composição de kit ou ficha técnica.
 */
export function ProductCardDetails({
  product,
  summary,
  recipesCount,
  kitLinesCount,
}: ProductCardDetailsProps) {
  const { hasCost, unitProfitCents, marginPct, kitSummaryLabel, kitComponentsList, recipeIngredientsList } = summary;
  const profitClass =
    unitProfitCents === null
      ? 'text-slate-400'
      : unitProfitCents < 0
        ? 'text-red-700'
        : unitProfitCents > 0
          ? 'text-emerald-700'
          : 'text-slate-700';

  return (
    <>
      <div className="grid grid-cols-3 gap-2 p-2.5 bg-slate-50 border border-slate-100 rounded-lg text-xs">
        <div className="min-w-0">
          <span className="block text-[11px] text-slate-500">Custo Unit.</span>
          <span className="font-mono tabular-nums font-semibold text-slate-900 break-words">
            {hasCost ? formatBRL(product.costPriceCents!) : '—'}
          </span>
        </div>
        <div className="min-w-0">
          <span className="block text-[11px] text-slate-500">Preço Venda</span>
          <span className="font-mono tabular-nums font-semibold text-slate-900 break-words">
            {formatBRL(product.unitPriceCents)}
          </span>
        </div>
        <div className="min-w-0">
          <span className="block text-[11px] text-slate-500">Lucro Unit.</span>
          {unitProfitCents !== null ? (
            <span className={`font-mono tabular-nums font-semibold break-words ${profitClass}`}>
              {formatBRL(unitProfitCents)}
              {marginPct !== null ? ` (${marginPct.toFixed(1).replace('.', ',')}%)` : ''}
            </span>
          ) : (
            <span className="font-mono text-slate-400">—</span>
          )}
        </div>
      </div>

      <div className="space-y-1.5 text-xs text-slate-600 min-w-0">
        {product.isKit ? (
          <>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-slate-700">
              <span className="inline-flex items-center gap-1 font-medium text-slate-900">
                <Layers className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                Kit · {kitLinesCount} {kitLinesCount === 1 ? 'produto' : 'produtos'}
                {recipeIngredientsList.length > 0 && (
                  <> · {recipeIngredientsList.length} {recipeIngredientsList.length === 1 ? 'ingrediente' : 'ingredientes'}</>
                )}
              </span>
              {kitSummaryLabel && <span>· {kitSummaryLabel}</span>}
            </div>
            {kitComponentsList.length > 0 && (
              <p className="text-xs text-slate-600 leading-relaxed break-words">
                <span className="font-medium text-slate-700">Itens do kit:</span> {kitComponentsList.join(' · ')}
              </p>
            )}
            {recipeIngredientsList.length > 0 && (
              <p className="text-xs text-slate-600 leading-relaxed break-words">
                <span className="font-medium text-slate-700">Ingredientes adicionados:</span> {recipeIngredientsList.join(' · ')}
              </p>
            )}
          </>
        ) : recipesCount > 0 ? (
          <>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              {product.recipeCompleted ? (
                <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  Receita concluída
                </span>
              ) : (
                <span className="font-medium text-slate-700">Receita em rascunho</span>
              )}
              <span>· {recipesCount} {recipesCount === 1 ? 'ingrediente' : 'ingredientes'}</span>
              <span>· Rendimento: {formatProductQtyText(product.recipeYield ?? 1)} {product.unit}</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed break-words">
              <span className="font-medium text-slate-700">Ingredientes:</span> {recipeIngredientsList.join(' · ')}
            </p>
          </>
        ) : hasCost ? (
          <p className="text-xs text-slate-500">Custo unitário informado manualmente</p>
        ) : (
          <p className="text-xs text-slate-400">Sem receita ou custo vinculado</p>
        )}

        {!product.isKit && product.recipeNotes && (
          <p className="text-xs text-slate-600 leading-relaxed break-words whitespace-pre-line bg-slate-50/70 border border-slate-100 rounded-md px-2.5 py-1.5">
            <span className="font-medium text-slate-700">Obs. da receita:</span> {product.recipeNotes}
          </p>
        )}
      </div>
    </>
  );
}
