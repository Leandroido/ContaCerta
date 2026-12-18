import { describe, expect, it } from 'vitest';
import {
  BACKGROUND_SCREEN_LOADERS,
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

describe('lazyScreens', () => {
  it('expõe todos os loaders em ordem de prioridade para pré-carregamento em segundo plano', () => {
    expect(BACKGROUND_SCREEN_LOADERS).toEqual([
      loadCustomersPage,
      loadSalesPage,
      loadSaleModal,
      loadPaymentModal,
      loadDebtReportPage,
      loadProductsPage,
      loadTeamAccessPage,
      loadSettingsPage,
    ]);
    expect(typeof loadInviteGatePage).toBe('function');
  });
});
