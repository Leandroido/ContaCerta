import React, { useMemo, useState } from 'react';
import { buildValidatedConversionInput } from '@/src/utils/customUnitForm';
import {
  MEASURE_UNITS,
  mergeUnitOptions,
  normalizeCustomUnitCode,
  wouldCreateUnitConversionCycle,
} from '@/src/utils/ledger';
import type { CustomUnit, CustomUnitInput } from '@/src/types/ledger';

type CatalogFeedbackSetter = (feedback: { type: 'success' | 'error'; text: string } | null) => void;

interface UseSettingsUnitsOptions {
  customUnits: CustomUnit[];
  setCatalogFeedback: CatalogFeedbackSetter;
  onCreateCustomUnit?: (input: CustomUnitInput) => Promise<CustomUnit>;
  onUpdateCustomUnit?: (unitId: string, input: CustomUnitInput) => Promise<void>;
  onDeleteCustomUnit?: (unitId: string) => Promise<void>;
}

/**
 * Gerencia estado, opções de conversão sem ciclo e CRUD de unidades personalizadas.
 */
export function useSettingsUnits({
  customUnits,
  setCatalogFeedback,
  onCreateCustomUnit,
  onUpdateCustomUnit,
  onDeleteCustomUnit,
}: UseSettingsUnitsOptions) {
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

  const allConversionUnitOptions = useMemo(() => mergeUnitOptions(MEASURE_UNITS, customUnits), [customUnits]);

  const createConversionOptions = useMemo(() => {
    const targetCode = normalizeCustomUnitCode(newUnitCode);
    return allConversionUnitOptions.filter((opt) => {
      const candidate = opt.value.trim().toLowerCase();
      if (!targetCode) return true;
      return candidate !== targetCode && !wouldCreateUnitConversionCycle(targetCode, candidate, customUnits);
    });
  }, [allConversionUnitOptions, newUnitCode, customUnits]);

  const editConversionOptions = useMemo(() => {
    if (!editingUnitId) return [];
    const targetCode = normalizeCustomUnitCode(editUnitCode);
    const otherUnits = customUnits.filter((u) => u.id !== editingUnitId);
    return allConversionUnitOptions.filter((opt) => {
      const candidate = opt.value.trim().toLowerCase();
      if (targetCode && candidate === targetCode) return false;
      return !targetCode || !wouldCreateUnitConversionCycle(targetCode, candidate, otherUnits);
    });
  }, [allConversionUnitOptions, editingUnitId, editUnitCode, customUnits]);

  async function handleCreateUnitSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!onCreateCustomUnit) return;
    setCatalogFeedback(null); setSavingUnit(true);
    try {
      const created = await onCreateCustomUnit(buildValidatedConversionInput(newUnitCode, newUnitLabel, newUnitConvQty, newUnitConvBase));
      setNewUnitCode(''); setNewUnitLabel(''); setNewUnitConvQty(''); setNewUnitConvBase('');
      setCatalogFeedback({ type: 'success', text: `Unidade "${created.code}" cadastrada no banco.` });
    } catch (err) {
      setCatalogFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Erro ao cadastrar unidade.' });
    } finally { setSavingUnit(false); }
  }

  async function handleSaveUnitEdit(unitId: string) {
    if (!onUpdateCustomUnit) return;
    setCatalogFeedback(null); setSavingUnit(true);
    try {
      await onUpdateCustomUnit(unitId, buildValidatedConversionInput(editUnitCode, editUnitLabel, editUnitConvQty, editUnitConvBase));
      setEditingUnitId(null);
      setCatalogFeedback({ type: 'success', text: 'Unidade atualizada no banco de dados.' });
    } catch (err) {
      setCatalogFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Erro ao atualizar unidade.' });
    } finally { setSavingUnit(false); }
  }

  async function handleDeleteUnitConfirm(unitId: string) {
    if (!onDeleteCustomUnit) return;
    setCatalogFeedback(null); setSavingUnit(true);
    try {
      await onDeleteCustomUnit(unitId);
      setConfirmDeleteUnitId(null);
      setCatalogFeedback({ type: 'success', text: 'Unidade excluída do banco de dados.' });
    } catch (err) {
      setConfirmDeleteUnitId(null);
      setCatalogFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Erro ao excluir unidade.' });
    } finally { setSavingUnit(false); }
  }

  return {
    newUnitCode, setNewUnitCode, newUnitLabel, setNewUnitLabel,
    newUnitConvQty, setNewUnitConvQty, newUnitConvBase, setNewUnitConvBase,
    createConversionOptions, editConversionOptions, savingUnit,
    editingUnitId, setEditingUnitId, editUnitCode, setEditUnitCode,
    editUnitLabel, setEditUnitLabel, editUnitConvQty, setEditUnitConvQty,
    editUnitConvBase, setEditUnitConvBase, confirmDeleteUnitId, setConfirmDeleteUnitId,
    handleCreateUnitSubmit, handleSaveUnitEdit, handleDeleteUnitConfirm,
  };
}
