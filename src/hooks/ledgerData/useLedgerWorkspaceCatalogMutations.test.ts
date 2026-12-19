import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LedgerSessionCtx } from '@/src/services/ledgerService';

const catalogMocks = {
  createCategoryRecord: vi.fn(),
  updateCategoryRecord: vi.fn(),
  deleteCategoryRecord: vi.fn(),
  createCustomUnitRecord: vi.fn(),
  updateCustomUnitRecord: vi.fn(),
  deleteCustomUnitRecord: vi.fn(),
  createPaymentMethodRecord: vi.fn(),
  updatePaymentMethodRecord: vi.fn(),
  deletePaymentMethodRecord: vi.fn(),
  initializeDefaultCatalogsRecords: vi.fn(),
};

vi.mock('@/src/services/ledgerService', async () => {
  const actual = await vi.importActual<typeof import('@/src/services/ledgerService')>('@/src/services/ledgerService');
  return {
    ...actual,
    createCategoryRecord: (...args: unknown[]) => catalogMocks.createCategoryRecord(...args),
    updateCategoryRecord: (...args: unknown[]) => catalogMocks.updateCategoryRecord(...args),
    deleteCategoryRecord: (...args: unknown[]) => catalogMocks.deleteCategoryRecord(...args),
    createCustomUnitRecord: (...args: unknown[]) => catalogMocks.createCustomUnitRecord(...args),
    updateCustomUnitRecord: (...args: unknown[]) => catalogMocks.updateCustomUnitRecord(...args),
    deleteCustomUnitRecord: (...args: unknown[]) => catalogMocks.deleteCustomUnitRecord(...args),
    createPaymentMethodRecord: (...args: unknown[]) => catalogMocks.createPaymentMethodRecord(...args),
    updatePaymentMethodRecord: (...args: unknown[]) => catalogMocks.updatePaymentMethodRecord(...args),
    deletePaymentMethodRecord: (...args: unknown[]) => catalogMocks.deletePaymentMethodRecord(...args),
    initializeDefaultCatalogsRecords: (...args: unknown[]) =>
      catalogMocks.initializeDefaultCatalogsRecords(...args),
  };
});

import { useLedgerWorkspaceCatalogMutations } from '@/src/hooks/ledgerData/useLedgerWorkspaceCatalogMutations';

describe('useLedgerWorkspaceCatalogMutations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('delega mutações CRUD de categoria, unidade, forma de pagamento e seed inicial com o contexto da sessão', async () => {
    const ctx = { uid: 'u1', workspaceId: 'ws_1' } as unknown as LedgerSessionCtx;
    catalogMocks.createCategoryRecord.mockResolvedValueOnce({ id: 'cat_1' });
    catalogMocks.createCustomUnitRecord.mockResolvedValueOnce({ id: 'unit_1' });
    catalogMocks.createPaymentMethodRecord.mockResolvedValueOnce({ id: 'pm_1' });
    catalogMocks.initializeDefaultCatalogsRecords.mockResolvedValueOnce(undefined);

    const { result } = renderHook(() => useLedgerWorkspaceCatalogMutations(() => ctx));

    await result.current.createCategory({ name: 'Doces' });
    await result.current.updateCategory('cat_1', { name: 'Salgados' });
    await result.current.deleteCategory('cat_1');

    await result.current.createCustomUnit({ code: 'cx', label: 'Caixa' });
    await result.current.updateCustomUnit('unit_1', { code: 'fd', label: 'Fardo' });
    await result.current.deleteCustomUnit('unit_1');

    await result.current.createPaymentMethod({ code: 'pix', label: 'Pix', active: true });
    await result.current.updatePaymentMethod('pm_1', { code: 'pix', label: 'PIX Instantâneo', active: false });
    await result.current.deletePaymentMethod('pm_1');

    await result.current.initializeDefaultCatalogs();

    expect(catalogMocks.createCategoryRecord).toHaveBeenCalledWith(ctx, { name: 'Doces' });
    expect(catalogMocks.updateCategoryRecord).toHaveBeenCalledWith(ctx, 'cat_1', { name: 'Salgados' });
    expect(catalogMocks.deleteCategoryRecord).toHaveBeenCalledWith(ctx, 'cat_1');

    expect(catalogMocks.createCustomUnitRecord).toHaveBeenCalledWith(ctx, { code: 'cx', label: 'Caixa' });
    expect(catalogMocks.updateCustomUnitRecord).toHaveBeenCalledWith(ctx, 'unit_1', { code: 'fd', label: 'Fardo' });
    expect(catalogMocks.deleteCustomUnitRecord).toHaveBeenCalledWith(ctx, 'unit_1');

    expect(catalogMocks.createPaymentMethodRecord).toHaveBeenCalledWith(ctx, {
      code: 'pix',
      label: 'Pix',
      active: true,
    });
    expect(catalogMocks.updatePaymentMethodRecord).toHaveBeenCalledWith(ctx, 'pm_1', {
      code: 'pix',
      label: 'PIX Instantâneo',
      active: false,
    });
    expect(catalogMocks.deletePaymentMethodRecord).toHaveBeenCalledWith(ctx, 'pm_1');

    expect(catalogMocks.initializeDefaultCatalogsRecords).toHaveBeenCalledWith(ctx);
  });
});
