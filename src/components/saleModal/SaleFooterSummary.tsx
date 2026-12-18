/**
 * Rodapé do modal de venda com resumo financeiro, prévia de margem e botões de ação.
 */
import { Trash2 } from 'lucide-react';
import type { PaymentMethod, WorkspacePaymentMethod } from '@/src/types/ledger';
import { formatBRL, getPaymentMethodLabel } from '@/src/utils/ledger';

interface SaleFooterSummaryProps {
  isEditing: boolean;
  canDeleteSale: boolean;
  confirmDelete: boolean;
  setConfirmDelete: (v: boolean) => void;
  submitting: boolean;
  handleDelete: () => void;
  submitSale: (keepOpenForSameCustomer: boolean) => void;
  grossTotalCents: number;
  parsedDiscountCents: number;
  totalCents: number;
  isCashSale: boolean;
  cashMethod: PaymentMethod;
  paymentMethods: WorkspacePaymentMethod[];
  hasAnyCostPreview: boolean;
  estimatedCostCents: number;
  estimatedProfitCents: number;
}

export function SaleFooterSummary(p: SaleFooterSummaryProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-slate-200">
      <div className="space-y-0.5">
        {p.parsedDiscountCents > 0 && (
          <div className="text-xs text-slate-500 font-mono tabular-nums flex items-center gap-2">
            <span>Subtotal: {formatBRL(p.grossTotalCents)}</span>
            <span aria-hidden="true">·</span>
            <span className="text-emerald-700">Desconto: -{formatBRL(p.parsedDiscountCents)}</span>
          </div>
        )}
        {p.isCashSale && p.totalCents > 0 && (
          <div className="text-xs font-medium text-emerald-700 font-mono tabular-nums">
            Baixa automática ({getPaymentMethodLabel(p.cashMethod, p.paymentMethods)}): -{formatBRL(p.totalCents)}
          </div>
        )}
        {p.hasAnyCostPreview && p.totalCents > 0 && (
          <div className="text-xs text-slate-500 font-mono tabular-nums">
            Custo est.: {formatBRL(p.estimatedCostCents)} · Lucro est.:{' '}
            <span className={p.estimatedProfitCents < 0 ? 'text-red-700 font-medium' : 'text-emerald-700 font-medium'}>
              {formatBRL(p.estimatedProfitCents)}
            </span>
          </div>
        )}
        <div className="flex items-center justify-between sm:block">
          <span className="text-xs text-slate-500">Total da venda</span>
          <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900">{formatBRL(p.totalCents)}</div>
        </div>
      </div>

      <div className="flex flex-col-reverse sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-end gap-2">
        {p.isEditing && p.canDeleteSale && (
          p.confirmDelete ? (
            <div className="grid grid-cols-2 sm:inline-flex items-center gap-2 sm:mr-2">
              <button type="button" disabled={p.submitting} onClick={() => void p.handleDelete()} className="min-h-[44px] px-3 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60">
                Confirmar Exclusão
              </button>
              <button type="button" disabled={p.submitting} onClick={() => p.setConfirmDelete(false)} className="min-h-[44px] px-2.5 py-2 text-xs font-medium text-slate-600 bg-slate-100 sm:bg-transparent hover:text-slate-900 rounded-lg">
                Manter
              </button>
            </div>
          ) : (
            <button type="button" disabled={p.submitting} onClick={() => p.setConfirmDelete(true)} className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 text-sm font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors whitespace-nowrap sm:mr-2">
              <Trash2 className="w-4 h-4" />
              Excluir Venda
            </button>
          )
        )}
        {!p.isEditing && (
          <button type="button" disabled={p.submitting} onClick={() => void p.submitSale(true)} className="min-h-[44px] px-3.5 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap">
            Registrar Venda e Nova
          </button>
        )}
        <button type="submit" disabled={p.submitting} className="min-h-[44px] px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap">
          {p.submitting ? (p.isEditing ? 'Salvando...' : 'Registrando...') : (p.isEditing ? 'Salvar Alterações' : 'Registrar Venda')}
        </button>
      </div>
    </div>
  );
}
