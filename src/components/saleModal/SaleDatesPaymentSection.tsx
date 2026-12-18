/**
 * Seção de modalidade (a prazo/à vista), datas e forma de recebimento do modal de venda.
 */
import type { PaymentMethod } from '@/src/types/ledger';

interface SaleDatesPaymentSectionProps {
  isEditing: boolean;
  saleType: 'credit' | 'cash';
  setSaleType: (v: 'credit' | 'cash') => void;
  clearError: () => void;
  saleDate: string;
  handleSaleDateChange: (v: string) => void;
  dueDate: string;
  handleDueDateChange: (v: string) => void;
  isCashSale: boolean;
  cashMethod: PaymentMethod;
  setCashMethod: (v: PaymentMethod) => void;
  paymentMethodOptions: Array<{ code: PaymentMethod; label: string; active: boolean }>;
}

export function SaleDatesPaymentSection(p: SaleDatesPaymentSectionProps) {
  return (
    <>
      {!p.isEditing && (
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">Modalidade da venda</label>
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => { p.setSaleType('credit'); p.clearError(); }}
              className={`min-h-[40px] sm:min-h-0 py-1.5 px-3 text-xs sm:text-sm font-medium rounded-md transition-colors ${p.saleType === 'credit' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
            >
              A prazo
            </button>
            <button
              type="button"
              onClick={() => { p.setSaleType('cash'); p.clearError(); }}
              className={`min-h-[40px] sm:min-h-0 py-1.5 px-3 text-xs sm:text-sm font-medium rounded-md transition-colors ${p.saleType === 'cash' ? 'bg-white text-emerald-800 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
            >
              À vista
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Data da venda *</label>
          <input type="date" required value={p.saleDate} onChange={(e) => p.handleSaleDateChange(e.target.value)} className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-slate-900" />
        </div>

        {p.isCashSale ? (
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Forma de recebimento *</label>
            <select value={p.cashMethod} onChange={(e) => p.setCashMethod(e.target.value as PaymentMethod)} className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900">
              {p.paymentMethodOptions.map((option) => (
                <option key={option.code} value={option.code}>{option.label}</option>
              ))}
            </select>
            <p className="text-[11px] text-emerald-700 mt-1">Baixa automática registrada na data da venda.</p>
          </div>
        ) : (
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Vencimento combinado *</label>
            <input type="date" required value={p.dueDate} onChange={(e) => p.handleDueDateChange(e.target.value)} className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-slate-900" />
          </div>
        )}
      </div>
    </>
  );
}
