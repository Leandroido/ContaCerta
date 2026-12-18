import { lazy } from 'react';
import {
  loadCustomersPage,
  loadDebtReportPage,
  loadInviteGatePage,
  loadPaymentModal,
  loadProductsPage,
  loadSaleModal,
  loadSalesPage,
  loadSettingsPage,
  loadTeamAccessPage,
} from '@/src/utils/lazyScreens';

/** Componentes React carregados sob demanda para cada tela e modal secundário. */
export const ProductsPage = lazy(loadProductsPage);
export const CustomersPage = lazy(loadCustomersPage);
export const SalesPage = lazy(loadSalesPage);
export const DebtReportPage = lazy(loadDebtReportPage);
export const TeamAccessPage = lazy(loadTeamAccessPage);
export const SettingsPage = lazy(loadSettingsPage);
export const InviteGatePage = lazy(loadInviteGatePage);
export const SaleModal = lazy(loadSaleModal);
export const PaymentModal = lazy(loadPaymentModal);
