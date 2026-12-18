/** Carregadores dinâmicos das telas e modais secundários para code-splitting e pré-carregamento. */
export const loadProductsPage = () =>
  import('@/src/pages/ProductsPage').then((module) => ({ default: module.ProductsPage }));

export const loadCustomersPage = () =>
  import('@/src/pages/CustomersPage').then((module) => ({ default: module.CustomersPage }));

export const loadSalesPage = () =>
  import('@/src/pages/SalesPage').then((module) => ({ default: module.SalesPage }));

export const loadDebtReportPage = () =>
  import('@/src/pages/DebtReportPage').then((module) => ({ default: module.DebtReportPage }));

export const loadTeamAccessPage = () =>
  import('@/src/pages/TeamAccessPage').then((module) => ({ default: module.TeamAccessPage }));

export const loadSettingsPage = () =>
  import('@/src/pages/SettingsPage').then((module) => ({ default: module.SettingsPage }));

export const loadInviteGatePage = () =>
  import('@/src/pages/InviteGatePage').then((module) => ({ default: module.InviteGatePage }));

export const loadSaleModal = () =>
  import('@/src/components/SaleModal').then((module) => ({ default: module.SaleModal }));

export const loadPaymentModal = () =>
  import('@/src/components/PaymentModal').then((module) => ({ default: module.PaymentModal }));

/** Ordem de prioridade para pré-carregamento em segundo plano após abrir a Visão Geral. */
export const BACKGROUND_SCREEN_LOADERS = [
  loadCustomersPage,
  loadSalesPage,
  loadSaleModal,
  loadPaymentModal,
  loadDebtReportPage,
  loadProductsPage,
  loadTeamAccessPage,
  loadSettingsPage,
];
