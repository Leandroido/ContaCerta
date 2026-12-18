import { Suspense } from 'react';
import { DebtShareModal } from '@/src/components/DebtShareModal';
import { ActionFeedbackToast } from '@/src/components/app/ActionFeedbackToast';
import { PaymentModal, SaleModal } from '@/src/components/app/WorkspaceLazyRegistry';
import type { useAppWorkspaceNavigation } from '@/src/hooks/useAppWorkspaceNavigation';
import type { useCustomerDebtShare } from '@/src/hooks/useCustomerDebtShare';
import type { useLedgerData } from '@/src/hooks/useLedgerData';
import type { Sale, SaleItem } from '@/src/types/ledger';

interface WorkspaceGlobalModalsProps {
  canEdit: boolean;
  ledger: ReturnType<typeof useLedgerData>;
  debtShare: ReturnType<typeof useCustomerDebtShare>;
  nav: ReturnType<typeof useAppWorkspaceNavigation>;
  editingSale: Sale | null;
  editingSaleItems: SaleItem[];
}

/** Coordena modais globais (venda, pagamento, compartilhamento de dívida) e toast de feedback. */
export function WorkspaceGlobalModals(props: WorkspaceGlobalModalsProps) {
  const { canEdit, ledger, debtShare, nav, editingSale, editingSaleItems } = props;

  return (
    <>
      {canEdit &&
        nav.saleModalState.open &&
        !(nav.saleModalState.saleId && !editingSale && ledger.loading) && (
          <Suspense fallback={null}>
            <SaleModal
              open={nav.saleModalState.open}
              onClose={() => nav.setSaleModalState({ open: false })}
              balances={ledger.customerBalances}
              products={ledger.products}
              categories={ledger.categories}
              customUnits={ledger.customUnits}
              paymentMethods={ledger.paymentMethods}
              initialCustomerId={nav.saleModalState.customerId}
              lastCustomerId={nav.lastSaleCustomerId}
              editingSale={editingSale}
              editingSaleItems={editingSaleItems}
              onCreateSale={ledger.createCreditSale}
              onUpdateSale={ledger.updateCreditSale}
              onDeleteSale={ledger.deleteSaleWithItems}
              onCreateCustomer={ledger.createCustomer}
              onCreateProduct={ledger.createProduct}
              onCreateCategory={ledger.createCategory}
              onCreateCustomUnit={ledger.createCustomUnit}
              onSaleCustomerUsed={nav.setLastSaleCustomerId}
            />
          </Suspense>
        )}

      {canEdit && nav.paymentModalState.open && (
        <Suspense fallback={null}>
          <PaymentModal
            open={nav.paymentModalState.open}
            onClose={() => nav.setPaymentModalState({ open: false })}
            balances={ledger.customerBalances}
            paymentMethods={ledger.paymentMethods}
            initialCustomerId={nav.paymentModalState.customerId}
            onCreatePayment={ledger.createPayment}
          />
        </Suspense>
      )}

      <DebtShareModal
        shareModal={debtShare.shareModal}
        copiedImage={debtShare.copiedImage}
        onClose={debtShare.closeShareModal}
        onCopyImage={debtShare.handleCopyModalImage}
      />

      <ActionFeedbackToast
        feedback={debtShare.actionFeedback}
        onDismiss={() => debtShare.setActionFeedback(null)}
      />
    </>
  );
}
