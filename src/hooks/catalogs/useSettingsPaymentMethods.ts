import React, { useState } from 'react';
import { normalizePaymentMethodCode } from '@/src/utils/ledger';
import type { WorkspacePaymentMethod, WorkspacePaymentMethodInput } from '@/src/types/ledger';

type CatalogFeedbackSetter = (feedback: { type: 'success' | 'error'; text: string } | null) => void;

interface UseSettingsPaymentMethodsOptions {
  setCatalogFeedback: CatalogFeedbackSetter;
  onCreatePaymentMethod?: (input: WorkspacePaymentMethodInput) => Promise<WorkspacePaymentMethod>;
  onUpdatePaymentMethod?: (methodId: string, input: WorkspacePaymentMethodInput) => Promise<void>;
  onDeletePaymentMethod?: (methodId: string) => Promise<void>;
}

/**
 * Gerencia estado e operações de CRUD para formas de pagamento nas Configurações.
 */
export function useSettingsPaymentMethods({
  setCatalogFeedback,
  onCreatePaymentMethod,
  onUpdatePaymentMethod,
  onDeletePaymentMethod,
}: UseSettingsPaymentMethodsOptions) {
  const [newPmLabel, setNewPmLabel] = useState('');
  const [newPmCode, setNewPmCode] = useState('');
  const [newPmActive, setNewPmActive] = useState(true);
  const [savingPm, setSavingPm] = useState(false);
  const [editingPmId, setEditingPmId] = useState<string | null>(null);
  const [editPmLabel, setEditPmLabel] = useState('');
  const [editPmCode, setEditPmCode] = useState('');
  const [editPmActive, setEditPmActive] = useState(true);
  const [confirmDeletePmId, setConfirmDeletePmId] = useState<string | null>(null);

  async function handleCreatePmSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!onCreatePaymentMethod) return;
    setCatalogFeedback(null); setSavingPm(true);
    try {
      const created = await onCreatePaymentMethod({
        label: newPmLabel,
        code: newPmCode || normalizePaymentMethodCode(newPmLabel),
        active: newPmActive,
      });
      setNewPmLabel(''); setNewPmCode(''); setNewPmActive(true);
      setCatalogFeedback({ type: 'success', text: `Forma de pagamento "${created.label}" salva no banco.` });
    } catch (err) {
      setCatalogFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Erro ao cadastrar forma de pagamento.' });
    } finally { setSavingPm(false); }
  }

  async function handleSavePmEdit(methodId: string) {
    if (!onUpdatePaymentMethod) return;
    setCatalogFeedback(null); setSavingPm(true);
    try {
      await onUpdatePaymentMethod(methodId, { label: editPmLabel, code: editPmCode, active: editPmActive });
      setEditingPmId(null);
      setCatalogFeedback({ type: 'success', text: 'Forma de pagamento atualizada.' });
    } catch (err) {
      setCatalogFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Erro ao atualizar forma de pagamento.' });
    } finally { setSavingPm(false); }
  }

  async function handleDeletePmConfirm(methodId: string) {
    if (!onDeletePaymentMethod) return;
    setCatalogFeedback(null); setSavingPm(true);
    try {
      await onDeletePaymentMethod(methodId);
      setConfirmDeletePmId(null);
      setCatalogFeedback({ type: 'success', text: 'Forma de pagamento excluída do banco.' });
    } catch (err) {
      setConfirmDeletePmId(null);
      setCatalogFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Erro ao excluir forma de pagamento.' });
    } finally { setSavingPm(false); }
  }

  return {
    newPmLabel, setNewPmLabel, newPmCode, setNewPmCode, newPmActive, setNewPmActive,
    savingPm, editingPmId, setEditingPmId, editPmLabel, setEditPmLabel,
    editPmCode, setEditPmCode, editPmActive, setEditPmActive,
    confirmDeletePmId, setConfirmDeletePmId,
    handleCreatePmSubmit, handleSavePmEdit, handleDeletePmConfirm,
  };
}
