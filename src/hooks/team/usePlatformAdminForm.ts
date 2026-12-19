import React, { useState } from 'react';
import type { PlatformAdminInput } from '@/src/types/ledger';

interface UsePlatformAdminFormOptions {
  onCreatePlatformAdmin?: (input: PlatformAdminInput) => Promise<void>;
  onUpdatePlatformAdmin?: (adminId: string, input: PlatformAdminInput) => Promise<void>;
  onDeletePlatformAdmin?: (adminId: string) => Promise<void>;
}

/**
 * Gerencia criação, edição e remoção de administradores Master da plataforma.
 */
export function usePlatformAdminForm({
  onCreatePlatformAdmin,
  onUpdatePlatformAdmin,
  onDeletePlatformAdmin,
}: UsePlatformAdminFormOptions) {
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminLabel, setNewAdminLabel] = useState('');
  const [savingAdmin, setSavingAdmin] = useState(false);
  const [editingAdminId, setEditingAdminId] = useState<string | null>(null);
  const [editAdminEmail, setEditAdminEmail] = useState('');
  const [editAdminLabel, setEditAdminLabel] = useState('');
  const [confirmDeleteAdminId, setConfirmDeleteAdminId] = useState<string | null>(null);
  const [adminFeedback, setAdminFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  async function handleCreateAdminSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!onCreatePlatformAdmin) return;
    setAdminFeedback(null);
    setSavingAdmin(true);
    try {
      await onCreatePlatformAdmin({ email: newAdminEmail, label: newAdminLabel });
      setNewAdminEmail('');
      setNewAdminLabel('');
      setAdminFeedback({ type: 'success', text: 'Administrador Master salvo no banco de dados.' });
    } catch (err) {
      setAdminFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Não foi possível cadastrar o administrador Master.',
      });
    } finally {
      setSavingAdmin(false);
    }
  }

  async function handleSaveAdminEdit(adminId: string) {
    if (!onUpdatePlatformAdmin) return;
    setAdminFeedback(null);
    setSavingAdmin(true);
    try {
      await onUpdatePlatformAdmin(adminId, { email: editAdminEmail, label: editAdminLabel });
      setEditingAdminId(null);
      setAdminFeedback({ type: 'success', text: 'Administrador Master atualizado.' });
    } catch (err) {
      setAdminFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Não foi possível atualizar o administrador Master.',
      });
    } finally {
      setSavingAdmin(false);
    }
  }

  async function handleDeleteAdmin(adminId: string) {
    if (!onDeletePlatformAdmin) return;
    setAdminFeedback(null);
    setSavingAdmin(true);
    try {
      await onDeletePlatformAdmin(adminId);
      setConfirmDeleteAdminId(null);
      setAdminFeedback({ type: 'success', text: 'Administrador Master removido do banco de dados.' });
    } catch (err) {
      setAdminFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Não foi possível remover o administrador Master.',
      });
    } finally {
      setSavingAdmin(false);
    }
  }

  return {
    newAdminEmail, setNewAdminEmail, newAdminLabel, setNewAdminLabel, savingAdmin,
    editingAdminId, setEditingAdminId, editAdminEmail, setEditAdminEmail,
    editAdminLabel, setEditAdminLabel, confirmDeleteAdminId, setConfirmDeleteAdminId,
    adminFeedback, setAdminFeedback, handleCreateAdminSubmit, handleSaveAdminEdit,
    handleDeleteAdmin,
  };
}
