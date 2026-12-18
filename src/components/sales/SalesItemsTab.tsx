import { Plus } from 'lucide-react';
import { SalesItemsFiltersBar } from '@/src/components/sales/items/SalesItemsFiltersBar';
import { SalesItemsMobileList } from '@/src/components/sales/items/SalesItemsMobileList';
import { SalesItemsDesktopTable } from '@/src/components/sales/items/SalesItemsDesktopTable';
import type { CustomerBalanceSummary, SaleItem } from '@/src/types/ledger';

interface SalesItemsTabProps {
  loading: boolean;
  canEdit: boolean;
  selectedCustomerId: string;
  itemsStartDate: string;
  setItemsStartDate: (val: string) => void;
  itemsEndDate: string;
  setItemsEndDate: (val: string) => void;
  selectedItemFilter: string;
  setSelectedItemFilter: (val: string) => void;
  distinctProductNames: string[];
  filteredItems: SaleItem[];
  filteredItemsTotals: { totalQuantity: number; totalCents: number; distinctUnits: string[] };
  customerMap: Map<string, CustomerBalanceSummary>;
  todayIso: string;
  confirmDeleteSaleId: string | null;
  setConfirmDeleteSaleId: (id: string | null) => void;
  onSelectCustomer: (customerId: string) => void;
  onNewSale: (customerId?: string) => void;
  onEditSale: (saleId: string) => void;
  onDeleteSale: (saleId: string) => Promise<void>;
}

/**
 * Aba de Itens Vendidos da tela de Vendas, com filtros por período/produto e exibição responsiva.
 */
export function SalesItemsTab(props: SalesItemsTabProps) {
  return (
    <>
      <SalesItemsFiltersBar
        itemsStartDate={props.itemsStartDate}
        setItemsStartDate={props.setItemsStartDate}
        itemsEndDate={props.itemsEndDate}
        setItemsEndDate={props.setItemsEndDate}
        selectedItemFilter={props.selectedItemFilter}
        setSelectedItemFilter={props.setSelectedItemFilter}
        distinctProductNames={props.distinctProductNames}
        filteredItemsTotals={props.filteredItemsTotals}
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
        ) : props.filteredItems.length === 0 ? (
          <div className="py-14 px-6 text-center space-y-3">
            <p className="text-base font-medium text-slate-900">Nenhum item vendido registrado</p>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              Registre uma venda a prazo para acompanhar cada produto entregue e o valor pendente por cliente.
            </p>
            {props.canEdit && (
              <button
                type="button"
                onClick={() => props.onNewSale(props.selectedCustomerId !== 'all' ? props.selectedCustomerId : undefined)}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
              >
                <Plus className="w-4 h-4" />
                Registrar Venda a Prazo
              </button>
            )}
          </div>
        ) : (
          <>
            <SalesItemsMobileList {...props} />
            <SalesItemsDesktopTable {...props} />
          </>
        )}
      </div>
    </>
  );
}
