import type {
  PlatformAdmin,
  PlatformAdminInput,
  Workspace,
  WorkspaceInvite,
  WorkspaceMember,
  WorkspaceRole,
} from '@/src/types/ledger';

/**
 * Propriedades da página de gestão de equipe, convites e administradores Master.
 */
export interface TeamAccessPageProps {
  currentUid: string;
  currentUserEmail?: string;
  isMaster: boolean;
  isBaseMaster?: boolean;
  platformAdmins?: PlatformAdmin[];
  onCreatePlatformAdmin?: (input: PlatformAdminInput) => Promise<void>;
  onUpdatePlatformAdmin?: (adminId: string, input: PlatformAdminInput) => Promise<void>;
  onDeletePlatformAdmin?: (adminId: string) => Promise<void>;
  hasGmailAccess: boolean;
  activeWorkspace: Workspace | null;
  activeRole: WorkspaceRole;
  members: WorkspaceMember[];
  pendingInvites: WorkspaceInvite[];
  sentInvites: WorkspaceInvite[];
  onInviteMember: (email: string, role: Exclude<WorkspaceRole, 'admin'>) => Promise<WorkspaceInvite>;
  onAcceptInvite: (invite: WorkspaceInvite) => Promise<void>;
  onDeclineInvite: (inviteId: string) => Promise<void>;
  onCancelInvite: (inviteId: string) => Promise<void>;
  onUpdateMemberRole: (memberUid: string, role: WorkspaceRole) => Promise<void>;
  onRemoveMember: (memberUid: string) => Promise<void>;
  onAuthorizeGmailSend: () => Promise<string>;
  onClearGmailAccess: () => void;
  onNavigateToSettings?: () => void;
}
