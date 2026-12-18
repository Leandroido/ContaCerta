/**
 * Métricas resumidas de custo total, custo unitário e lucro estimado da receita.
 */
import type { RecipeCostSummary } from '@/src/types/ledger';
import { formatBRL } from '@/src/utils/ledger';

interface ProductRecipeCostSummaryProps {
  unit: string;
  liveRecipeSummary: RecipeCostSummary | null;
  sellingPriceCentsDraft: number | null;
  effectiveDraftCostCents: number | undefined;
}

/**
 * Exibe os totais calculados da receita e a margem estimada por unidade vendida.
 */
export function ProductRecipeCostSummary({
  unit,
  liveRecipeSummary,
  sellingPriceCentsDraft,
  effectiveDraftCostCents,
}: ProductRecipeCostSummaryProps) {
  return (
    <>
      <div>
        <span className="block text-slate-500">Custo total da receita</span>
        <span className="text-sm font-bold font-mono tabular-nums text-slate-900">
          {formatBRL(liveRecipeSummary?.batchCostCents ?? 0)}
        </span>
      </div>
      <div>
        <span className="block text-slate-500">Custo por {unit}</span>
        <span className="text-sm font-bold font-mono tabular-nums text-slate-900">
          {formatBRL(liveRecipeSummary?.unitCostCents ?? 0)}
        </span>
      </div>
      {sellingPriceCentsDraft !== null && effectiveDraftCostCents !== undefined && (
        <div>
          <span className="block text-slate-500">Lucro por {unit}</span>
          <span
            className={`text-sm font-bold font-mono tabular-nums ${
              sellingPriceCentsDraft - effectiveDraftCostCents < 0
                ? 'text-red-700'
                : 'text-emerald-700'
            }`}
          >
            {formatBRL(sellingPriceCentsDraft - effectiveDraftCostCents)}
          </span>
        </div>
      )}
    </>
  );
}
