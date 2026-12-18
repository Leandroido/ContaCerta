/**
 * Página de Visão Geral (Resumo Financeiro) da empresa ativa.
 * Apresenta total a receber, inadimplência, clientes com saldo pendente, filtros rápidos e convites.
 */
import { CustomerFormModal } from '@/src/components/CustomerFormModal';
import { OverviewCustomerDesktopTable } from '@/src/components/overview/OverviewCustomerDesktopTable';
import { OverviewCustomerMobileList } from '@/src/components/overview/OverviewCustomerMobileList';
import { OverviewEmptyCustomersState } from '@/src/components/overview/OverviewEmptyCustomersState';
import { OverviewHeaderBanners } from '@/src/components/overview/OverviewHeaderBanners';
import { OverviewSearchAndFilters } from '@/src/components/overview/OverviewSearchAndFilters';
import { useCustomerForm } from '@/src/hooks/useCustomerForm';
import { useOverviewMetrics } from '@/src/hooks/useOverviewMetrics';
import type { OverviewPageProps } from '@/src/types/overview';

/** Orquestra KPIs, busca, filtros rápidos e ações de cobrança da Visão Geral. */
export function OverviewPage({
  loading,
  canEdit,
  workspaceName = 'ContaCerta',
  workspacePixKey = '',
  balances,
  pendingInvites,
  hasAnyData,
  hasTruncatedHistory,
  loadingOlderHistory,
  onLoadOlderHistory,
  onNavigate,
  onOpenReport,
  onNewSale,
  onRecordPayment,
  onShareWhatsApp,
  sharingCustomerId,
  onCreateCustomer,
  onAcceptInvite,
  onSeedSampleData,
}: OverviewPageProps) {
  const metrics = useOverviewMetrics({ balances, onSeedSampleData });

  const customerModal = useCustomerForm({
    persistKey: 'contacerta:form:customer:overview',
    onCreateCustomer,
    onSaved: (savedName) => metrics.setSearchQuery(savedName),
  });

  const listProps = {
    displayedCustomers: metrics.displayedCustomers,
    canEdit,
    workspaceName,
    workspacePixKey,
    sharingCustomerId,
    onNewSale,
    onRecordPayment,
    onOpenReport,
    onShareWhatsApp,
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <OverviewHeaderBanners
        loading={loading}
        canEdit={canEdit}
        hasAnyData={hasAnyData}
        seeding={metrics.seeding}
        actionError={metrics.actionError}
        setActionError={metrics.setActionError}
        pendingInvites={pendingInvites}
        hasTruncatedHistory={hasTruncatedHistory}
        loadingOlderHistory={loadingOlderHistory}
        totalReceivableCents={metrics.totalReceivableCents}
        totalOverdueCents={metrics.totalOverdueCents}
        onLoadOlderHistory={onLoadOlderHistory}
        onNavigate={onNavigate}
        onAcceptInvite={onAcceptInvite}
        onSeed={() => void metrics.handleSeed()}
      />

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <OverviewSearchAndFilters
          loading={loading}
          searchQuery={metrics.searchQuery}
          setSearchQuery={metrics.setSearchQuery}
          isSearching={metrics.isSearching}
          quickFilter={metrics.quickFilter}
          setQuickFilter={metrics.setQuickFilter}
          openCount={metrics.openBalanceCustomers.length}
          overdueCount={metrics.overdueCustomers.length}
        />

        {loading ? (
          <div className="divide-y divide-slate-100">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-12 px-5 flex items-center justify-between animate-pulse">
                <div className="h-4 w-48 bg-slate-100 rounded" />
                <div className="h-4 w-24 bg-slate-100 rounded" />
              </div>
            ))}
          </div>
        ) : metrics.displayedCustomers.length === 0 ? (
          <OverviewEmptyCustomersState
            isSearching={metrics.isSearching}
            trimmedSearch={metrics.trimmedSearch}
            quickFilter={metrics.quickFilter}
            canEdit={canEdit}
            hasAnyCustomers={balances.length > 0}
            onQuickCreateCustomer={(name) => customerModal.openCreateModal(name)}
            onResetQuickFilter={() => metrics.setQuickFilter('open')}
            onNewSale={() => onNewSale()}
          />
        ) : (
          <>
            <OverviewCustomerMobileList {...listProps} />
            <OverviewCustomerDesktopTable {...listProps} />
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
