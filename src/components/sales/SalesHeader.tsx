import { FileSpreadsheet, Plus, Wallet } from 'lucide-react';

interface SalesHeaderProps {
  selectedCustomerId: string;
  canEdit: boolean;
  hasCustomers: boolean;
  onOpenReport: (customerId: string) => void;
  onRecordPayment: (customerId?: string) => void;
  onNewSale: (customerId?: string) => void;
}

/**
 * Cabeçalho da página de Vendas com atalhos de relatório do cliente, pagamento e nova venda.
 */
export function SalesHeader({
  selectedCustomerId,
  canEdit,
  hasCustomers,
  onOpenReport,
  onRecordPayment,
  onNewSale,
}: SalesHeaderProps) {
  const scopedCustomerId = selectedCustomerId !== 'all' ? selectedCustomerId : undefined;

  return (
    <div
      className={
        selectedCustomerId === 'all'
          ? 'hidden md:flex md:items-end justify-between gap-4'
          : 'flex flex-col md:flex-row md:items-end justify-between gap-4'
      }
    >
      <div className="hidden md:block">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Itens Vendidos e Valor a Receber por Cliente
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Consulte cada produto vendido a prazo, registre novas vendas e dê baixa em recebimentos.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {selectedCustomerId !== 'all' && (
          <button
            type="button"
            onClick={() => onOpenReport(selectedCustomerId)}
            className="flex-1 sm:flex-none min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Relatório do Cliente
          </button>
        )}
        {canEdit && (
          <>
            <button
              type="button"
              onClick={() => onRecordPayment(scopedCustomerId)}
              disabled={!hasCustomers}
              className="hidden md:inline-flex flex-1 sm:flex-none min-h-[44px] sm:min-h-0 items-center justify-center gap-2 px-3.5 py-2 text-sm font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
            >
              <Wallet className="w-4 h-4" />
              Registrar Pagamento
            </button>
            <button
              type="button"
              onClick={() => onNewSale(scopedCustomerId)}
              className="hidden md:inline-flex w-full sm:w-auto min-h-[44px] sm:min-h-0 items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Nova Venda
            </button>
          </>
        )}
      </div>
    </div>
  );
}
