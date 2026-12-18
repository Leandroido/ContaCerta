import { useCallback, useMemo } from 'react';
import { usePersistOnHide } from '@/src/hooks/usePersistOnHide';
import type { useSettingsCatalogs } from '@/src/hooks/useSettingsCatalogs';
import type { PersistedSettingsState } from '@/src/types/settingsManager';

interface UseSettingsPersistenceOptions {
  newCompanyName: string;
  setNewCompanyName: (value: string) => void;
  newCompanyPixKey: string;
  setNewCompanyPixKey: (value: string) => void;
  companyName: string;
  setCompanyName: (value: string) => void;
  companyPixKey: string;
  setCompanyPixKey: (value: string) => void;
  catalogs: ReturnType<typeof useSettingsCatalogs>;
}

/**
 * Persiste e restaura em `sessionStorage` os formulários da tela de Configurações em `visibilitychange`.
 */
export function useSettingsPersistence({
  newCompanyName,
  setNewCompanyName,
  newCompanyPixKey,
  setNewCompanyPixKey,
  companyName,
  setCompanyName,
  companyPixKey,
  setCompanyPixKey,
  catalogs,
}: UseSettingsPersistenceOptions): void {
  const {
    catalogTab, setCatalogTab,
    newCategoryName, setNewCategoryName, editingCategoryId, setEditingCategoryId,
    editCategoryName, setEditCategoryName,
    newUnitCode, setNewUnitCode, newUnitLabel, setNewUnitLabel,
    newUnitConvQty, setNewUnitConvQty, newUnitConvBase, setNewUnitConvBase,
    editingUnitId, setEditingUnitId, editUnitCode, setEditUnitCode,
    editUnitLabel, setEditUnitLabel, editUnitConvQty, setEditUnitConvQty,
    editUnitConvBase, setEditUnitConvBase,
    newPmLabel, setNewPmLabel, newPmCode, setNewPmCode, newPmActive, setNewPmActive,
    editingPmId, setEditingPmId, editPmLabel, setEditPmLabel,
    editPmCode, setEditPmCode, editPmActive, setEditPmActive,
  } = catalogs;

  const persistedSettingsState = useMemo<PersistedSettingsState>(
    () => ({
      newCompanyName, newCompanyPixKey, companyName, companyPixKey,
      catalogTab, newCategoryName, editingCategoryId, editCategoryName,
      newUnitCode, newUnitLabel, newUnitConvQty, newUnitConvBase,
      editingUnitId, editUnitCode, editUnitLabel, editUnitConvQty, editUnitConvBase,
      newPmLabel, newPmCode, newPmActive, editingPmId, editPmLabel, editPmCode, editPmActive,
    }),
    [
      newCompanyName, newCompanyPixKey, companyName, companyPixKey,
      catalogTab, newCategoryName, editingCategoryId, editCategoryName,
      newUnitCode, newUnitLabel, newUnitConvQty, newUnitConvBase,
      editingUnitId, editUnitCode, editUnitLabel, editUnitConvQty, editUnitConvBase,
      newPmLabel, newPmCode, newPmActive, editingPmId, editPmLabel, editPmCode, editPmActive,
    ]
  );

  const restoreSettingsState = useCallback(
    (saved: PersistedSettingsState) => {
      if (!saved || typeof saved !== 'object') return;
      if (typeof saved.newCompanyName === 'string') setNewCompanyName(saved.newCompanyName);
      if (typeof saved.newCompanyPixKey === 'string') setNewCompanyPixKey(saved.newCompanyPixKey);
      if (typeof saved.companyName === 'string') setCompanyName(saved.companyName);
      if (typeof saved.companyPixKey === 'string') setCompanyPixKey(saved.companyPixKey);
      if (
        saved.catalogTab === 'categories' ||
        saved.catalogTab === 'units' ||
        saved.catalogTab === 'paymentMethods'
      ) {
        setCatalogTab(saved.catalogTab);
      }
      if (typeof saved.newCategoryName === 'string') setNewCategoryName(saved.newCategoryName);
      if (saved.editingCategoryId !== undefined) setEditingCategoryId(saved.editingCategoryId);
      if (typeof saved.editCategoryName === 'string') setEditCategoryName(saved.editCategoryName);
      if (typeof saved.newUnitCode === 'string') setNewUnitCode(saved.newUnitCode);
      if (typeof saved.newUnitLabel === 'string') setNewUnitLabel(saved.newUnitLabel);
      if (typeof saved.newUnitConvQty === 'string') setNewUnitConvQty(saved.newUnitConvQty);
      if (typeof saved.newUnitConvBase === 'string') setNewUnitConvBase(saved.newUnitConvBase);
      if (saved.editingUnitId !== undefined) setEditingUnitId(saved.editingUnitId);
      if (typeof saved.editUnitCode === 'string') setEditUnitCode(saved.editUnitCode);
      if (typeof saved.editUnitLabel === 'string') setEditUnitLabel(saved.editUnitLabel);
      if (typeof saved.editUnitConvQty === 'string') setEditUnitConvQty(saved.editUnitConvQty);
      if (typeof saved.editUnitConvBase === 'string') setEditUnitConvBase(saved.editUnitConvBase);
      if (typeof saved.newPmLabel === 'string') setNewPmLabel(saved.newPmLabel);
      if (typeof saved.newPmCode === 'string') setNewPmCode(saved.newPmCode);
      if (typeof saved.newPmActive === 'boolean') setNewPmActive(saved.newPmActive);
      if (saved.editingPmId !== undefined) setEditingPmId(saved.editingPmId);
      if (typeof saved.editPmLabel === 'string') setEditPmLabel(saved.editPmLabel);
      if (typeof saved.editPmCode === 'string') setEditPmCode(saved.editPmCode);
      if (typeof saved.editPmActive === 'boolean') setEditPmActive(saved.editPmActive);
    },
    [
      setNewCompanyName, setNewCompanyPixKey, setCompanyName, setCompanyPixKey,
      setCatalogTab, setNewCategoryName, setEditingCategoryId, setEditCategoryName,
      setNewUnitCode, setNewUnitLabel, setNewUnitConvQty, setNewUnitConvBase,
      setEditingUnitId, setEditUnitCode, setEditUnitLabel, setEditUnitConvQty, setEditUnitConvBase,
      setNewPmLabel, setNewPmCode, setNewPmActive, setEditingPmId,
      setEditPmLabel, setEditPmCode, setEditPmActive,
    ]
  );

  usePersistOnHide('contacerta:form:settings', persistedSettingsState, restoreSettingsState);
}
