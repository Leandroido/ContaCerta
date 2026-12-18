import { SalesListFiltersBar } from '@/src/components/sales/list/SalesListFiltersBar';
import { SalesListMobileCards } from '@/src/components/sales/list/SalesListMobileCards';
import { SalesListDesktopTable } from '@/src/components/sales/list/SalesListDesktopTable';
import type { Sale } from '@/src/types/ledger';

interface SalesListTabProps {
  loading: boolean;
  canEdit: boolean;
  salesStartDate: string;
  setSalesStartDate: (val: string) => void;
  salesEndDate: string;
  setSalesEndDate: (val: string) => void;
  filteredSales: Sale[];
  filteredSalesTotals: { activeCount: number; totalCents: number };
  confirmDeleteSaleId: string | null;
  setConfirmDeleteSaleId: (id: string | null) => void;
  onEditSale: (saleId: string) => void;
  onCancelSale: (saleId: string) => Promise<void>;
  onDeleteSale: (saleId: string) => Promise<void>;
}

/**
 * Aba de Vendas registradas, com filtro por período, totais e ações de edição/cancelamento/exclusão.
 */
export function SalesListTab(props: SalesListTabProps) {
  return (
    <>
      <SalesListFiltersBar
        salesStartDate={props.salesStartDate}
        setSalesStartDate={props.setSalesStartDate}
        salesEndDate={props.salesEndDate}
        setSalesEndDate={props.setSalesEndDate}
        filteredSalesTotals={props.filteredSalesTotals}
      />

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {props.loading ? (
          <div className="divide-y divide-slate-100">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-12 px-4 flex items-center justify-between animate-pulse">
                <div className="h-4 w-56 bg-slate-100 rounded" />
                <div className="h-4 w-28 bg-slate-100 rounded" />
              </div>
            ))}
          </div>
        ) : props.filteredSales.length === 0 ? (
          <div className="py-12 px-6 text-center text-sm text-slate-500">Nenhuma venda encontrada.</div>
        ) : (
          <>
            <SalesListMobileCards {...props} />
            <SalesListDesktopTable {...props} />
          </>
        )}
      </div>
    </>
  );
}
