import { centsToInputString, formatBRL } from '@/src/utils/ledger';
import type { KitPricingMode } from '@/src/types/ledger';

interface KitLiveSummary {
  sumCostCents?: number;
  averageCostCents?: number;
  productsCostCents?: number;
  ingredientsCostCents: number;
  costPriceCents?: number;
  sumPriceCents: number;
}

interface KitPricingSummarySectionProps {
  pricingMode: KitPricingMode;
  setPricingMode: (mode: KitPricingMode) => void;
  liveSummary: KitLiveSummary;
  parsedSellingPriceCents: number | null;
  liveProfitCents: number | null;
  rowsCount: number;
  extraIngredientsCount: number;
  onCopySumPriceToSelling: (priceText: string) => void;
}

/**
 * Seção de escolha da regra de custo do kit (soma ou média) e resumo financeiro em tempo real.
 */
export function KitPricingSummarySection({
  pricingMode,
  setPricingMode,
  liveSummary,
  parsedSellingPriceCents,
  liveProfitCents,
  rowsCount,
  extraIngredientsCount,
  onCopySumPriceToSelling,
}: KitPricingSummarySectionProps) {
  const hasExtras = extraIngredientsCount > 0;
  const isPriceBelowCost =
    parsedSellingPriceCents !== null &&
    liveSummary.costPriceCents !== undefined &&
    parsedSellingPriceCents < liveSummary.costPriceCents;

  return (
    <div className="border-t border-slate-200 pt-4 space-y-3">
      <div>
        <h3 className="text-sm font-semibold text-slate-900">Regra de cálculo do custo do kit *</h3>
        <p className="text-xs text-slate-500">
          A soma ou média define o custo dos produtos agrupados, somado aos eventuais ingredientes adicionais. O preço de venda acima é independente.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setPricingMode('sum')}
          className={`text-left p-3.5 rounded-xl border transition-colors ${
            pricingMode === 'sum' ? 'border-slate-900 bg-slate-50 ring-1 ring-slate-900' : 'border-slate-200 bg-white hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-slate-900">Somar custos</span>
            <span className="text-sm font-mono tabular-nums font-bold text-slate-900">
              {liveSummary.sumCostCents !== undefined ? formatBRL(liveSummary.sumCostCents) : '—'}
            </span>
          </div>
          <p className="text-xs text-slate-600 mt-1">
            Soma os custos dos produtos agrupados{hasExtras ? ' + ingredientes extras' : ''}.
          </p>
        </button>

        <button
          type="button"
          onClick={() => setPricingMode('average')}
          className={`text-left p-3.5 rounded-xl border transition-colors ${
            pricingMode === 'average' ? 'border-slate-900 bg-slate-50 ring-1 ring-slate-900' : 'border-slate-200 bg-white hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-slate-900">Média dos custos</span>
            <span className="text-sm font-mono tabular-nums font-bold text-slate-900">
              {liveSummary.averageCostCents !== undefined ? formatBRL(liveSummary.averageCostCents) : '—'}
            </span>
          </div>
          <p className="text-xs text-slate-600 mt-1">
            Média proporcional dos produtos agrupados (calculada sobre a quantidade de cada item){hasExtras ? ' + ingredientes extras.' : '.'}
          </p>
        </button>
      </div>

      <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
        <div>
          <span className="block text-slate-500">Custo produtos</span>
          <span className="text-sm font-mono tabular-nums font-semibold text-slate-900">
            {liveSummary.productsCostCents !== undefined ? formatBRL(liveSummary.productsCostCents) : '—'}
          </span>
        </div>
        <div>
          <span className="block text-slate-500">Custo ingredientes</span>
          <span className="text-sm font-mono tabular-nums font-semibold text-slate-900">
            {formatBRL(liveSummary.ingredientsCostCents)}
          </span>
        </div>
        <div>
          <span className="block text-slate-500">Custo total do kit</span>
          <span className="text-sm font-mono tabular-nums font-bold text-slate-900">
            {liveSummary.costPriceCents !== undefined ? formatBRL(liveSummary.costPriceCents) : 'Sem custo completo'}
          </span>
        </div>
        <div>
          <span className="block text-slate-500">Preço de venda</span>
          <span className="text-sm font-mono tabular-nums font-bold text-slate-900">
            {parsedSellingPriceCents !== null ? formatBRL(parsedSellingPriceCents) : '—'}
          </span>
        </div>
        <div>
          <span className="block text-slate-500">Lucro estimado</span>
          {liveProfitCents !== null ? (
            <span className={`text-sm font-mono tabular-nums font-bold ${liveProfitCents < 0 ? 'text-red-700' : 'text-emerald-700'}`}>
              {formatBRL(liveProfitCents)}
            </span>
          ) : (
            <span className="text-sm font-mono text-slate-400">—</span>
          )}
        </div>
        <div>
          <span className="block text-slate-500">Ref. venda (soma)</span>
          <span className="text-sm font-mono tabular-nums font-medium text-slate-700">{formatBRL(liveSummary.sumPriceCents)}</span>
          {rowsCount > 0 && (
            <button
              type="button"
              onClick={() => onCopySumPriceToSelling(centsToInputString(liveSummary.sumPriceCents))}
              className="block text-[11px] font-medium text-slate-700 underline underline-offset-2 hover:text-slate-900 mt-0.5"
            >
              Copiar para venda
            </button>
          )}
        </div>
      </div>

      {isPriceBelowCost && parsedSellingPriceCents !== null && liveSummary.costPriceCents !== undefined && (
        <p className="text-xs font-medium text-red-700">
          Atenção: o preço de venda ({formatBRL(parsedSellingPriceCents)}) está abaixo do custo calculado ({formatBRL(liveSummary.costPriceCents)}).
        </p>
      )}
    </div>
  );
}
