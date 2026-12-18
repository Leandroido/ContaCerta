import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AppSection } from '@/src/components/AppShell';
import { usePersistOnHide } from '@/src/hooks/usePersistOnHide';

interface UseAppWorkspaceNavigationParams {
  hasUser: boolean;
  workspaceReady: boolean;
  activeWorkspaceId: string | null;
  isMaster: boolean;
  membershipsCount: number;
  pendingInvitesCount: number;
}

export interface SaleModalState {
  open: boolean;
  customerId?: string;
  saleId?: string;
}

export interface PaymentModalState {
  open: boolean;
  customerId?: string;
}

/** Controla seção ativa, modais globais, catálogos de produção e persistência de navegação ao ocultar o app. */
export function useAppWorkspaceNavigation(params: UseAppWorkspaceNavigationParams) {
  const { hasUser, workspaceReady, activeWorkspaceId, isMaster, membershipsCount, pendingInvitesCount } = params;

  const [activeSection, setActiveSection] = useState<AppSection>('overview');
  const [reportCustomerId, setReportCustomerId] = useState('');
  const [productionCatalogsWorkspaceId, setProductionCatalogsWorkspaceId] = useState<string | null>(null);
  const [saleModalState, setSaleModalState] = useState<SaleModalState>({ open: false });
  const [lastSaleCustomerId, setLastSaleCustomerId] = useState('');
  const [paymentModalState, setPaymentModalState] = useState<PaymentModalState>({ open: false });
  const autoRedirectedEmptyMasterRef = useRef(false);

  const needsProductionCatalogs = activeSection === 'products' || activeSection === 'settings';
  const productionCatalogsEnabled =
    needsProductionCatalogs ||
    (Boolean(activeWorkspaceId) && productionCatalogsWorkspaceId === activeWorkspaceId);

  const enableProductionCatalogs = useCallback(() => {
    if (activeWorkspaceId) {
      setProductionCatalogsWorkspaceId((prev) => (prev === activeWorkspaceId ? prev : activeWorkspaceId));
    }
  }, [activeWorkspaceId]);

  useEffect(() => {
    if (needsProductionCatalogs) enableProductionCatalogs();
  }, [needsProductionCatalogs, enableProductionCatalogs]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeSection]);

  useEffect(() => {
    if (!workspaceReady) return;
    if (isMaster && membershipsCount === 0) {
      if (!autoRedirectedEmptyMasterRef.current) {
        autoRedirectedEmptyMasterRef.current = true;
        setActiveSection(pendingInvitesCount > 0 ? 'team' : 'settings');
      }
    } else if (membershipsCount > 0) {
      autoRedirectedEmptyMasterRef.current = false;
    }
  }, [workspaceReady, isMaster, membershipsCount, pendingInvitesCount]);

  const persistedNavState = useMemo(
    () => ({ activeSection, reportCustomerId, lastSaleCustomerId, saleModalState, paymentModalState }),
    [activeSection, reportCustomerId, lastSaleCustomerId, saleModalState, paymentModalState]
  );

  const restoreNavState = useCallback((saved: typeof persistedNavState) => {
    if (!saved || typeof saved !== 'object') return;
    if (saved.activeSection) setActiveSection(saved.activeSection);
    if (typeof saved.reportCustomerId === 'string') setReportCustomerId(saved.reportCustomerId);
    if (typeof saved.lastSaleCustomerId === 'string') setLastSaleCustomerId(saved.lastSaleCustomerId);
    if (saved.saleModalState && typeof saved.saleModalState.open === 'boolean') setSaleModalState(saved.saleModalState);
    if (saved.paymentModalState && typeof saved.paymentModalState.open === 'boolean') setPaymentModalState(saved.paymentModalState);
  }, []);

  usePersistOnHide('contacerta:nav:workspace', persistedNavState, restoreNavState, {
    enabled: Boolean(hasUser && workspaceReady),
  });

  function navigateToSection(section: AppSection) {
    setActiveSection(section);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function openReportForCustomer(customerId: string) {
    setReportCustomerId(customerId);
    navigateToSection('report');
  }

  return {
    activeSection,
    reportCustomerId,
    setReportCustomerId,
    productionCatalogsEnabled,
    enableProductionCatalogs,
    saleModalState,
    setSaleModalState,
    lastSaleCustomerId,
    setLastSaleCustomerId,
    paymentModalState,
    setPaymentModalState,
    navigateToSection,
    openReportForCustomer,
  };
}
