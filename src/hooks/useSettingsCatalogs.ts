import React, { useMemo, useState } from 'react';
import {
  MEASURE_UNITS,
  mergeUnitOptions,
  normalizeCustomUnitCode,
  normalizePaymentMethodCode,
  parsePositiveQuantity,
  wouldCreateUnitConversionCycle,
} from '@/src/utils/ledger';
import type {
  CustomUnit,
  CustomUnitInput,
  ProductCategory,
  ProductCategoryInput,
  WorkspacePaymentMethod,
  WorkspacePaymentMethodInput,
} from '@/src/types/ledger';

interface UseSettingsCatalogsOptions {
  customUnits: CustomUnit[];
  onCreateCategory?: (input: ProductCategoryInput) => Promise<ProductCategory>;
  onUpdateCategory?: (categoryId: string, input: ProductCategoryInput) => Promise<void>;
  onDeleteCategory?: (categoryId: string) => Promise<void>;
  onCreateCustomUnit?: (input: CustomUnitInput) => Promise<CustomUnit>;
  onUpdateCustomUnit?: (unitId: string, input: CustomUnitInput) => Promise<void>;
  onDeleteCustomUnit?: (unitId: string) => Promise<void>;
  onCreatePaymentMethod?: (input: WorkspacePaymentMethodInput) => Promise<WorkspacePaymentMethod>;
  onUpdatePaymentMethod?: (methodId: string, input: WorkspacePaymentMethodInput) => Promise<void>;
  onDeletePaymentMethod?: (methodId: string) => Promise<void>;
  onInitializeDefaultCatalogs?: () => Promise<unknown>;
}

/**
 * Gerencia cadastros auxiliares (categorias, unidades personalizadas e formas de pagamento).
 */
export function useSettingsCatalogs({
  customUnits,
  onCreateCategory,
  onUpdateCategory,
  onDeleteCategory,
  onCreateCustomUnit,
  onUpdateCustomUnit,
  onDeleteCustomUnit,
  onCreatePaymentMethod,
  onUpdatePaymentMethod,
  onDeletePaymentMethod,
  onInitializeDefaultCatalogs,
}: UseSettingsCatalogsOptions) {
  const [catalogTab, setCatalogTab] = useState<'categories' | 'units' | 'paymentMethods'>('categories');
  const [catalogFeedback, setCatalogFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [initializingCatalogs, setInitializingCatalogs] = useState(false);

  const [newCategoryName, setNewCategoryName] = useState('');
  const [savingCategory, setSavingCategory] = useState(false);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editCategoryName, setEditCategoryName] = useState('');
  const [confirmDeleteCategoryId, setConfirmDeleteCategoryId] = useState<string | null>(null);

  const [newUnitCode, setNewUnitCode] = useState('');
  const [newUnitLabel, setNewUnitLabel] = useState('');
  const [newUnitConvQty, setNewUnitConvQty] = useState('');
  const [newUnitConvBase, setNewUnitConvBase] = useState('');
  const [savingUnit, setSavingUnit] = useState(false);
  const [editingUnitId, setEditingUnitId] = useState<string | null>(null);
  const [editUnitCode, setEditUnitCode] = useState('');
  const [editUnitLabel, setEditUnitLabel] = useState('');
  const [editUnitConvQty, setEditUnitConvQty] = useState('');
  const [editUnitConvBase, setEditUnitConvBase] = useState('');
  const [confirmDeleteUnitId, setConfirmDeleteUnitId] = useState<string | null>(null);

  const [newPmLabel, setNewPmLabel] = useState('');
  const [newPmCode, setNewPmCode] = useState('');
  const [newPmActive, setNewPmActive] = useState(true);
  const [savingPm, setSavingPm] = useState(false);
  const [editingPmId, setEditingPmId] = useState<string | null>(null);
  const [editPmLabel, setEditPmLabel] = useState('');
  const [editPmCode, setEditPmCode] = useState('');
  const [editPmActive, setEditPmActive] = useState(true);
  const [confirmDeletePmId, setConfirmDeletePmId] = useState<string | null>(null);

  const allConversionUnitOptions = useMemo(
    () => mergeUnitOptions(MEASURE_UNITS, customUnits),
    [customUnits]
  );

  const createConversionOptions = useMemo(() => {
    const targetCode = normalizeCustomUnitCode(newUnitCode);
    return allConversionUnitOptions.filter((opt) => {
      const candidate = opt.value.trim().toLowerCase();
      if (!targetCode) return true;
      if (candidate === targetCode) return false;
      return !wouldCreateUnitConversionCycle(targetCode, candidate, customUnits);
    });
  }, [allConversionUnitOptions, newUnitCode, customUnits]);

  const editConversionOptions = useMemo(() => {
    if (!editingUnitId) return [];
    const targetCode = normalizeCustomUnitCode(editUnitCode);
    const otherUnits = customUnits.filter((u) => u.id !== editingUnitId);
    return allConversionUnitOptions.filter((opt) => {
      const candidate = opt.value.trim().toLowerCase();
      if (targetCode && candidate === targetCode) return false;
      if (!targetCode) return true;
      return !wouldCreateUnitConversionCycle(targetCode, candidate, otherUnits);
    });
  }, [allConversionUnitOptions, editingUnitId, editUnitCode, customUnits]);

  async function handleImportDefaultCatalogs() {
    if (!onInitializeDefaultCatalogs) return;
    setCatalogFeedback(null);
    setInitializingCatalogs(true);
    try {
      const res = (await onInitializeDefaultCatalogs()) as
        | { addedCategories?: number; addedUnits?: number; addedPaymentMethods?: number }
        | undefined;
      const addedTotal =
        (res?.addedCategories ?? 0) + (res?.addedUnits ?? 0) + (res?.addedPaymentMethods ?? 0);
      setCatalogFeedback({
        type: 'success',
        text:
          addedTotal > 0
            ? `Importado para o banco: ${res?.addedCategories ?? 0} categoria(s), ${res?.addedUnits ?? 0} unidade(s) e ${res?.addedPaymentMethods ?? 0} forma(s) de pagamento.`
            : 'Todos os cadastros padrão (categorias, unidades básicas e formas de pagamento) já estavam salvos no banco.',
      });
    } catch (err) {
      setCatalogFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Não foi possível importar os cadastros padrão.',
      });
    } finally {
      setInitializingCatalogs(false);
    }
  }

  async function handleCreateCategorySubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!onCreateCategory) return;
    setCatalogFeedback(null);
    setSavingCategory(true);
    try {
      const created = await onCreateCategory({ name: newCategoryName });
      setNewCategoryName('');
      setCatalogFeedback({ type: 'success', text: `Categoria "${created.name}" salva no banco.` });
    } catch (err) {
      setCatalogFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao salvar categoria.',
      });
    } finally {
      setSavingCategory(false);
    }
  }

  async function handleSaveCategoryEdit(categoryId: string) {
    if (!onUpdateCategory) return;
    setCatalogFeedback(null);
    setSavingCategory(true);
    try {
      await onUpdateCategory(categoryId, { name: editCategoryName });
      setEditingCategoryId(null);
      setCatalogFeedback({ type: 'success', text: 'Categoria atualizada no banco e nos produtos vinculados.' });
    } catch (err) {
      setCatalogFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao atualizar categoria.',
      });
    } finally {
      setSavingCategory(false);
    }
  }

  async function handleDeleteCategoryConfirm(categoryId: string) {
    if (!onDeleteCategory) return;
    setCatalogFeedback(null);
    setSavingCategory(true);
    try {
      await onDeleteCategory(categoryId);
      setConfirmDeleteCategoryId(null);
      setCatalogFeedback({ type: 'success', text: 'Categoria excluída do banco de dados.' });
    } catch (err) {
      setConfirmDeleteCategoryId(null);
      setCatalogFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao excluir categoria.',
      });
    } finally {
      setSavingCategory(false);
    }
  }

  function buildValidatedConversionInput(
    code: string,
    label: string,
    qtyRaw: string,
    baseRaw: string
  ): CustomUnitInput {
    const qtyTrimmed = qtyRaw.trim();
    const baseTrimmed = normalizeCustomUnitCode(baseRaw);
    const hasQty = qtyTrimmed.length > 0;
    const hasBase = baseTrimmed.length > 0;

    if (hasQty || hasBase) {
      const parsedQty = parsePositiveQuantity(qtyTrimmed);
      if (!parsedQty) {
        throw new Error('Informe uma quantidade equivalente maior que zero (ex.: 12 ou 0,5).');
      }
      if (!hasBase) {
        throw new Error('Selecione a unidade de destino para a equivalência.');
      }
      return {
        code,
        label,
        conversionQuantity: parsedQty,
        conversionBaseUnit: baseTrimmed,
      };
    }

    return { code, label };
  }

  async function handleCreateUnitSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!onCreateCustomUnit) return;
    setCatalogFeedback(null);
    setSavingUnit(true);
    try {
      const input = buildValidatedConversionInput(newUnitCode, newUnitLabel, newUnitConvQty, newUnitConvBase);
      const created = await onCreateCustomUnit(input);
      setNewUnitCode('');
      setNewUnitLabel('');
      setNewUnitConvQty('');
      setNewUnitConvBase('');
      setCatalogFeedback({ type: 'success', text: `Unidade "${created.code}" cadastrada no banco.` });
    } catch (err) {
      setCatalogFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao cadastrar unidade.',
      });
    } finally {
      setSavingUnit(false);
    }
  }

  async function handleSaveUnitEdit(unitId: string) {
    if (!onUpdateCustomUnit) return;
    setCatalogFeedback(null);
    setSavingUnit(true);
    try {
      const input = buildValidatedConversionInput(editUnitCode, editUnitLabel, editUnitConvQty, editUnitConvBase);
      await onUpdateCustomUnit(unitId, input);
      setEditingUnitId(null);
      setCatalogFeedback({ type: 'success', text: 'Unidade atualizada no banco de dados.' });
    } catch (err) {
      setCatalogFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao atualizar unidade.',
      });
    } finally {
      setSavingUnit(false);
    }
  }

  async function handleDeleteUnitConfirm(unitId: string) {
    if (!onDeleteCustomUnit) return;
    setCatalogFeedback(null);
    setSavingUnit(true);
    try {
      await onDeleteCustomUnit(unitId);
      setConfirmDeleteUnitId(null);
      setCatalogFeedback({ type: 'success', text: 'Unidade excluída do banco de dados.' });
    } catch (err) {
      setConfirmDeleteUnitId(null);
      setCatalogFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao excluir unidade.',
      });
    } finally {
      setSavingUnit(false);
    }
  }

  async function handleCreatePmSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!onCreatePaymentMethod) return;
    setCatalogFeedback(null);
    setSavingPm(true);
    try {
      const created = await onCreatePaymentMethod({
        label: newPmLabel,
        code: newPmCode || normalizePaymentMethodCode(newPmLabel),
        active: newPmActive,
      });
      setNewPmLabel('');
      setNewPmCode('');
      setNewPmActive(true);
      setCatalogFeedback({ type: 'success', text: `Forma de pagamento "${created.label}" salva no banco.` });
    } catch (err) {
      setCatalogFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao cadastrar forma de pagamento.',
      });
    } finally {
      setSavingPm(false);
    }
  }

  async function handleSavePmEdit(methodId: string) {
    if (!onUpdatePaymentMethod) return;
    setCatalogFeedback(null);
    setSavingPm(true);
    try {
      await onUpdatePaymentMethod(methodId, {
        label: editPmLabel,
        code: editPmCode,
        active: editPmActive,
      });
      setEditingPmId(null);
      setCatalogFeedback({ type: 'success', text: 'Forma de pagamento atualizada.' });
    } catch (err) {
      setCatalogFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao atualizar forma de pagamento.',
      });
    } finally {
      setSavingPm(false);
    }
  }

  async function handleDeletePmConfirm(methodId: string) {
    if (!onDeletePaymentMethod) return;
    setCatalogFeedback(null);
    setSavingPm(true);
    try {
      await onDeletePaymentMethod(methodId);
      setConfirmDeletePmId(null);
      setCatalogFeedback({ type: 'success', text: 'Forma de pagamento excluída do banco.' });
    } catch (err) {
      setConfirmDeletePmId(null);
      setCatalogFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao excluir forma de pagamento.',
      });
    } finally {
      setSavingPm(false);
    }
  }

  return {
    catalogTab,
    setCatalogTab,
    catalogFeedback,
    setCatalogFeedback,
    initializingCatalogs,
    newCategoryName,
    setNewCategoryName,
    savingCategory,
    editingCategoryId,
    setEditingCategoryId,
    editCategoryName,
    setEditCategoryName,
    confirmDeleteCategoryId,
    setConfirmDeleteCategoryId,
    newUnitCode,
    setNewUnitCode,
    newUnitLabel,
    setNewUnitLabel,
    newUnitConvQty,
    setNewUnitConvQty,
    newUnitConvBase,
    setNewUnitConvBase,
    createConversionOptions,
    editConversionOptions,
    savingUnit,
    editingUnitId,
    setEditingUnitId,
    editUnitCode,
    setEditUnitCode,
    editUnitLabel,
    setEditUnitLabel,
    editUnitConvQty,
    setEditUnitConvQty,
    editUnitConvBase,
    setEditUnitConvBase,
    confirmDeleteUnitId,
    setConfirmDeleteUnitId,
    newPmLabel,
    setNewPmLabel,
    newPmCode,
    setNewPmCode,
    newPmActive,
    setNewPmActive,
    savingPm,
    editingPmId,
    setEditingPmId,
    editPmLabel,
    setEditPmLabel,
    editPmCode,
    setEditPmCode,
    editPmActive,
    setEditPmActive,
    confirmDeletePmId,
    setConfirmDeletePmId,
    handleImportDefaultCatalogs,
    handleCreateCategorySubmit,
    handleSaveCategoryEdit,
    handleDeleteCategoryConfirm,
    handleCreateUnitSubmit,
    handleSaveUnitEdit,
    handleDeleteUnitConfirm,
    handleCreatePmSubmit,
    handleSavePmEdit,
    handleDeletePmConfirm,
  };
}
