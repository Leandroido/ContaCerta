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
  it('expõe apenas telas operacionais prioritárias no pré-carregamento em segundo plano', () => {
    expect(BACKGROUND_SCREEN_LOADERS).toEqual([
      loadCustomersPage,
      loadSalesPage,
      loadSaleModal,
      loadPaymentModal,
    ]);
    expect(typeof loadDebtReportPage).toBe('function');
    expect(typeof loadProductsPage).toBe('function');
    expect(typeof loadTeamAccessPage).toBe('function');
    expect(typeof loadSettingsPage).toBe('function');
    expect(typeof loadInviteGatePage).toBe('function');
  });
});
