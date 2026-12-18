import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LedgerSessionCtx } from '@/src/services/ledgerService';

const catalogMocks = {
  createCategoryRecord: vi.fn(),
  createCustomUnitRecord: vi.fn(),
  createPaymentMethodRecord: vi.fn(),
  initializeDefaultCatalogsRecords: vi.fn(),
};

vi.mock('@/src/services/ledgerService', async () => {
  const actual = await vi.importActual<typeof import('@/src/services/ledgerService')>('@/src/services/ledgerService');
  return {
    ...actual,
    createCategoryRecord: (...args: unknown[]) => catalogMocks.createCategoryRecord(...args),
    createCustomUnitRecord: (...args: unknown[]) => catalogMocks.createCustomUnitRecord(...args),
    createPaymentMethodRecord: (...args: unknown[]) => catalogMocks.createPaymentMethodRecord(...args),
    initializeDefaultCatalogsRecords: (...args: unknown[]) =>
      catalogMocks.initializeDefaultCatalogsRecords(...args),
  };
});

import { useLedgerWorkspaceCatalogMutations } from '@/src/hooks/ledgerData/useLedgerWorkspaceCatalogMutations';

describe('useLedgerWorkspaceCatalogMutations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('delega mutações de categoria, unidade, forma de pagamento e seed inicial com o contexto da sessão', async () => {
    const ctx = { uid: 'u1', workspaceId: 'ws_1' } as unknown as LedgerSessionCtx;
    catalogMocks.createCategoryRecord.mockResolvedValueOnce({ id: 'cat_1' });
    catalogMocks.createCustomUnitRecord.mockResolvedValueOnce({ id: 'unit_1' });
    catalogMocks.createPaymentMethodRecord.mockResolvedValueOnce({ id: 'pm_1' });
    catalogMocks.initializeDefaultCatalogsRecords.mockResolvedValueOnce(undefined);

    const { result } = renderHook(() => useLedgerWorkspaceCatalogMutations(() => ctx));

    await result.current.createCategory({ name: 'Doces' });
    await result.current.createCustomUnit({ code: 'cx', label: 'Caixa' });
    await result.current.createPaymentMethod({ code: 'pix', label: 'Pix', active: true });
    await result.current.initializeDefaultCatalogs();

    expect(catalogMocks.createCategoryRecord).toHaveBeenCalledWith(ctx, { name: 'Doces' });
    expect(catalogMocks.createCustomUnitRecord).toHaveBeenCalledWith(ctx, {
      code: 'cx',
      label: 'Caixa',
    });
    expect(catalogMocks.createPaymentMethodRecord).toHaveBeenCalledWith(ctx, {
      code: 'pix',
      label: 'Pix',
      active: true,
    });
    expect(catalogMocks.initializeDefaultCatalogsRecords).toHaveBeenCalledWith(ctx);
  });
});
