import type React from 'react';
import type { PlatformAdmin } from '@/src/types/ledger';

/** Propriedades da seção de administração de contas Master em `/platformAdmins`. */
export interface PlatformAdminsSectionProps {
  currentUserEmail: string;
  isBaseMaster: boolean;
  platformAdmins: PlatformAdmin[];
  newAdminEmail: string;
  setNewAdminEmail: (email: string) => void;
  newAdminLabel: string;
  setNewAdminLabel: (label: string) => void;
  savingAdmin: boolean;
  editingAdminId: string | null;
  setEditingAdminId: (id: string | null) => void;
  editAdminEmail: string;
  setEditAdminEmail: (email: string) => void;
  editAdminLabel: string;
  setEditAdminLabel: (label: string) => void;
  confirmDeleteAdminId: string | null;
  setConfirmDeleteAdminId: (id: string | null) => void;
  adminFeedback: { type: 'success' | 'error'; text: string } | null;
  setAdminFeedback: (feedback: { type: 'success' | 'error'; text: string } | null) => void;
  canCreateAdmin: boolean;
  canUpdateAdmin: boolean;
  canDeleteAdmin: boolean;
  onCreateSubmit: (e: React.FormEvent) => Promise<void>;
  onSaveEdit: (adminId: string) => Promise<void>;
  onDelete: (adminId: string) => Promise<void>;
}
