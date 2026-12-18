/**
 * Seção de observações, desconto (R$ ou %) e alerta de limite de crédito do modal de venda.
 */
import { AlertTriangle } from 'lucide-react';
import type { CustomerBalanceSummary } from '@/src/types/ledger';
import { BLUEPRINT_LIMITS, formatBRL } from '@/src/utils/ledger';

interface SaleNotesDiscountSectionProps {
  notes: string;
  setNotes: (v: string) => void;
  discountMode: 'brl' | 'percent';
  setDiscountMode: (v: 'brl' | 'percent') => void;
  discountText: string;
  setDiscountText: (v: string) => void;
  exceedsCreditLimit: boolean;
  selectedSummary: CustomerBalanceSummary | null;
  projectedBalanceCents: number;
}

export function SaleNotesDiscountSection(p: SaleNotesDiscountSectionProps) {
  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-4">
        <div className="sm:col-span-7">
          <label className="block text-sm font-medium text-slate-700 mb-1">Observações da venda</label>
          <input
            type="text" maxLength={BLUEPRINT_LIMITS.SALE_NOTES_MAX} value={p.notes}
            onChange={(e) => p.setNotes(e.target.value)}
            placeholder="Ex.: Retirado pelo portador, pagamento na sexta-feira"
            className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>

        <div className="sm:col-span-5">
          <div className="flex items-center justify-between mb-1">
            <label className="block text-sm font-medium text-slate-700">Desconto no total</label>
            <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-md">
              <button
                type="button" onClick={() => { p.setDiscountMode('brl'); p.setDiscountText(''); }}
                className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors ${p.discountMode === 'brl' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}
              >
                R$
              </button>
              <button
                type="button" onClick={() => { p.setDiscountMode('percent'); p.setDiscountText(''); }}
                className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors ${p.discountMode === 'percent' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}
              >
                %
              </button>
            </div>
          </div>
          <input
            type="text" inputMode="decimal" value={p.discountText}
            onChange={(e) => p.setDiscountText(e.target.value)}
            placeholder={p.discountMode === 'brl' ? '0,00' : '0'} aria-label="Desconto no total"
            className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
      </div>

      {p.exceedsCreditLimit && p.selectedSummary && (
        <div className="flex items-start gap-2.5 p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
          <div>
            <span className="font-semibold">Atenção ao limite de crédito:</span> com esta venda, o saldo de{' '}
            {p.selectedSummary.customer.name} passará para{' '}
            <span className="font-mono font-semibold">{formatBRL(p.projectedBalanceCents)}</span>, acima do limite configurado de{' '}
            <span className="font-mono font-semibold">{formatBRL(p.selectedSummary.customer.creditLimitCents)}</span>.
          </div>
        </div>
      )}
    </>
  );
}
