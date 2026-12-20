import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const usePersistOnHide = vi.fn();
vi.mock('@/src/hooks/usePersistOnHide', () => ({
  usePersistOnHide: (...args: unknown[]) => usePersistOnHide(...args),
}));

import { useSettingsPersistence } from '@/src/hooks/settings/useSettingsPersistence';
import type { useSettingsCatalogs } from '@/src/hooks/useSettingsCatalogs';

function makeCatalogsMock() {
  return {
    catalogTab: 'categories' as const, setCatalogTab: vi.fn(),
    newCategoryName: 'Doces', setNewCategoryName: vi.fn(),
    editingCategoryId: null, setEditingCategoryId: vi.fn(),
    editCategoryName: '', setEditCategoryName: vi.fn(),
    newUnitCode: '', setNewUnitCode: vi.fn(),
    newUnitLabel: '', setNewUnitLabel: vi.fn(),
    newUnitConvQty: '', setNewUnitConvQty: vi.fn(),
    newUnitConvBase: '', setNewUnitConvBase: vi.fn(),
    editingUnitId: null, setEditingUnitId: vi.fn(),
    editUnitCode: '', setEditUnitCode: vi.fn(),
    editUnitLabel: '', setEditUnitLabel: vi.fn(),
    editUnitConvQty: '', setEditUnitConvQty: vi.fn(),
    editUnitConvBase: '', setEditUnitConvBase: vi.fn(),
    newPmLabel: '', setNewPmLabel: vi.fn(),
    newPmCode: '', setNewPmCode: vi.fn(),
    newPmActive: true, setNewPmActive: vi.fn(),
    editingPmId: null, setEditingPmId: vi.fn(),
    editPmLabel: '', setEditPmLabel: vi.fn(),
    editPmCode: '', setEditPmCode: vi.fn(),
    editPmActive: true, setEditPmActive: vi.fn(),
  } as unknown as ReturnType<typeof useSettingsCatalogs>;
}

describe('useSettingsPersistence', () => {
  it('registra snapshot em sessionStorage e restaura campos válidos ao retornar', () => {
    const setNewCompanyName = vi.fn();
    const setCompanyName = vi.fn();
    const catalogs = makeCatalogsMock();

    renderHook(() =>
      useSettingsPersistence({
        newCompanyName: 'Nova Ltda',
        setNewCompanyName,
        newCompanyPixKey: '',
        setNewCompanyPixKey: vi.fn(),
        companyName: 'Atual',
        setCompanyName,
        companyPixKey: '',
        setCompanyPixKey: vi.fn(),
        catalogs,
      })
    );

    expect(usePersistOnHide).toHaveBeenCalledTimes(1);
    const [key, state, restore] = usePersistOnHide.mock.calls[0] as [
      string,
      Record<string, unknown>,
      (saved: Record<string, unknown>) => void,
    ];
    expect(key).toBe('contacerta:form:settings');
    expect(state.newCompanyName).toBe('Nova Ltda');

    restore({
      newCompanyName: 'Recuperada',
      companyName: 'Padaria B',
      catalogTab: 'units',
      newCategoryName: 'Salgados',
      newPmActive: false,
    });

    expect(setNewCompanyName).toHaveBeenCalledWith('Recuperada');
    expect(setCompanyName).toHaveBeenCalledWith('Padaria B');
    expect(catalogs.setCatalogTab).toHaveBeenCalledWith('units');
    expect(catalogs.setNewCategoryName).toHaveBeenCalledWith('Salgados');
    expect(catalogs.setNewPmActive).toHaveBeenCalledWith(false);
  });

  it('ignora snapshot inválido e restaura campos de edição de empresa, unidades e formas de pagamento', () => {
    usePersistOnHide.mockClear();
    const setNewCompanyPixKey = vi.fn();
    const setCompanyPixKey = vi.fn();
    const catalogs = makeCatalogsMock();

    renderHook(() =>
      useSettingsPersistence({
        newCompanyName: '',
        setNewCompanyName: vi.fn(),
        newCompanyPixKey: '',
        setNewCompanyPixKey,
        companyName: '',
        setCompanyName: vi.fn(),
        companyPixKey: '',
        setCompanyPixKey,
        catalogs,
      })
    );

    const [, , restore] = usePersistOnHide.mock.calls[0] as [
      string,
      Record<string, unknown>,
      (saved: unknown) => void,
    ];

    restore(null);
    expect(setNewCompanyPixKey).not.toHaveBeenCalled();

    restore({
      newCompanyPixKey: 'pix-nova',
      companyPixKey: 'pix-atual',
      catalogTab: 'paymentMethods',
      editingCategoryId: 'cat-1',
      editCategoryName: 'Tortas',
      newUnitCode: 'cx',
      newUnitLabel: 'Caixa',
      newUnitConvQty: '12',
      newUnitConvBase: 'un',
      editingUnitId: 'u-1',
      editUnitCode: 'fd',
      editUnitLabel: 'Fardo',
      editUnitConvQty: '6',
      editUnitConvBase: 'un',
      newPmLabel: 'Cartão',
      newPmCode: 'cartao',
      editingPmId: 'pm-1',
      editPmLabel: 'Crédito',
      editPmCode: 'credito',
      editPmActive: false,
    });

    expect(setNewCompanyPixKey).toHaveBeenCalledWith('pix-nova');
    expect(setCompanyPixKey).toHaveBeenCalledWith('pix-atual');
    expect(catalogs.setCatalogTab).toHaveBeenCalledWith('paymentMethods');
    expect(catalogs.setEditingCategoryId).toHaveBeenCalledWith('cat-1');
    expect(catalogs.setEditCategoryName).toHaveBeenCalledWith('Tortas');
    expect(catalogs.setNewUnitCode).toHaveBeenCalledWith('cx');
    expect(catalogs.setNewUnitLabel).toHaveBeenCalledWith('Caixa');
    expect(catalogs.setNewUnitConvQty).toHaveBeenCalledWith('12');
    expect(catalogs.setNewUnitConvBase).toHaveBeenCalledWith('un');
    expect(catalogs.setEditingUnitId).toHaveBeenCalledWith('u-1');
    expect(catalogs.setEditUnitCode).toHaveBeenCalledWith('fd');
    expect(catalogs.setEditUnitLabel).toHaveBeenCalledWith('Fardo');
    expect(catalogs.setEditUnitConvQty).toHaveBeenCalledWith('6');
    expect(catalogs.setEditUnitConvBase).toHaveBeenCalledWith('un');
    expect(catalogs.setNewPmLabel).toHaveBeenCalledWith('Cartão');
    expect(catalogs.setNewPmCode).toHaveBeenCalledWith('cartao');
    expect(catalogs.setEditingPmId).toHaveBeenCalledWith('pm-1');
    expect(catalogs.setEditPmLabel).toHaveBeenCalledWith('Crédito');
    expect(catalogs.setEditPmCode).toHaveBeenCalledWith('credito');
    expect(catalogs.setEditPmActive).toHaveBeenCalledWith(false);
  });
});
