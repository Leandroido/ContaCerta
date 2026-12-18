/**
 * Página de cadastro e acompanhamento da carteira de Clientes.
 */
import { Plus } from 'lucide-react';
import { CustomerFormModal } from '@/src/components/CustomerFormModal';
import { CustomersDesktopTable } from '@/src/components/customers/CustomersDesktopTable';
import { CustomersMobileList } from '@/src/components/customers/CustomersMobileList';
import { CustomersPageHeader } from '@/src/components/customers/CustomersPageHeader';
import { CustomersSearchAndTabs } from '@/src/components/customers/CustomersSearchAndTabs';
import { useCustomerForm } from '@/src/hooks/useCustomerForm';
import { useCustomersPageState } from '@/src/hooks/useCustomersPageState';
import type { CustomersPageProps } from '@/src/types/customersPage';

/** Orquestra pesquisa, filtros, listagens responsivas e modal de cadastro de clientes. */
export function CustomersPage({
  loading,
  canEdit,
  workspaceName = 'ContaCerta',
  workspacePixKey = '',
  balances,
  onCreateCustomer,
  onUpdateCustomer,
  onDeleteCustomer,
  onNewSale,
  onOpenReport,
  onRecordPayment,
  onShareWhatsApp,
  sharingCustomerId,
  hasTruncatedHistory,
  loadingOlderHistory,
  onLoadOlderHistory,
}: CustomersPageProps) {
  const pageState = useCustomersPageState({ balances, onDeleteCustomer });

  const customerModal = useCustomerForm({
    persistKey: 'contacerta:form:customer:customers',
    onCreateCustomer,
    onUpdateCustomer,
  });

  const listProps = {
    filteredBalances: pageState.filteredBalances,
    canEdit,
    workspaceName,
    workspacePixKey,
    confirmDeleteId: pageState.confirmDeleteId,
    setConfirmDeleteId: pageState.setConfirmDeleteId,
    sharingCustomerId,
    onSafeDelete: pageState.handleSafeDelete,
    onEditCustomer: customerModal.openEditModal,
    onNewSale,
    onRecordPayment,
    onOpenReport,
    onShareWhatsApp,
  };

  return (
    <div className="flex flex-col gap-6">
      <CustomersPageHeader
        canEdit={canEdit}
        actionError={pageState.actionError}
        setActionError={pageState.setActionError}
        hasTruncatedHistory={hasTruncatedHistory}
        loadingOlderHistory={loadingOlderHistory}
        onLoadOlderHistory={onLoadOlderHistory}
        onOpenCreate={() => customerModal.openCreateModal()}
      />

      <CustomersSearchAndTabs
        search={pageState.search}
        setSearch={pageState.setSearch}
        filter={pageState.filter}
        setFilter={pageState.setFilter}
      />

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="divide-y divide-slate-100">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-12 px-4 flex items-center justify-between gap-4 animate-pulse">
                <div className="h-4 w-52 bg-slate-100 rounded" />
                <div className="h-4 w-28 bg-slate-100 rounded" />
                <div className="h-4 w-24 bg-slate-100 rounded" />
              </div>
            ))}
          </div>
        ) : pageState.filteredBalances.length === 0 ? (
          <div className="py-14 px-6 text-center space-y-3">
            <p className="text-base font-medium text-slate-900">
              {balances.length === 0 ? 'Nenhum cliente cadastrado' : 'Nenhum cliente encontrado'}
            </p>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              {balances.length === 0
                ? 'Cadastre seus clientes para registrar vendas a prazo e emitir extratos individuais de saldo devedor.'
                : 'Ajuste os termos de busca ou selecione outro filtro acima.'}
            </p>
            {balances.length === 0 && canEdit && (
              <button
                type="button"
                onClick={() => customerModal.openCreateModal()}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
              >
                <Plus className="w-4 h-4" />
                Cadastrar Primeiro Cliente
              </button>
            )}
          </div>
        ) : (
          <>
            <CustomersMobileList {...listProps} />
            <CustomersDesktopTable {...listProps} />
          </>
        )}
      </div>

      <CustomerFormModal
        open={customerModal.modalOpen}
        editingCustomer={customerModal.editingCustomer}
        form={customerModal.form}
        setForm={customerModal.setForm}
        submitting={customerModal.submitting}
        formError={customerModal.formError}
        onClose={customerModal.closeModal}
        onSubmit={customerModal.handleSubmit}
      />
    </div>
  );
}
