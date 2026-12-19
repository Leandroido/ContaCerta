import type React from 'react';
import type { Payment, WorkspacePaymentMethod } from '@/src/types/ledger';

/** Propriedades da aba de gerenciamento de formas de pagamento da empresa. */
export interface SettingsPaymentMethodsTabProps {
  canEditCatalogs: boolean;
  canCreatePaymentMethod: boolean;
  paymentMethods: WorkspacePaymentMethod[];
  payments: Payment[];
  newPmLabel: string;
  setNewPmLabel: (v: string) => void;
  newPmCode: string;
  setNewPmCode: (v: string) => void;
  newPmActive: boolean;
  setNewPmActive: (v: boolean) => void;
  savingPm: boolean;
  editingPmId: string | null;
  setEditingPmId: (id: string | null) => void;
  editPmLabel: string;
  setEditPmLabel: (v: string) => void;
  editPmCode: string;
  setEditPmCode: (v: string) => void;
  editPmActive: boolean;
  setEditPmActive: (v: boolean) => void;
  confirmDeletePmId: string | null;
  setConfirmDeletePmId: (id: string | null) => void;
  onCreatePmSubmit: (e: React.FormEvent) => Promise<void>;
  onSavePmEdit: (id: string) => Promise<void>;
  onDeletePmConfirm: (id: string) => Promise<void>;
  setCatalogFeedback: (feedback: { type: 'success' | 'error'; text: string } | null) => void;
}
