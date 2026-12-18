/**
 * Contratos de governança Master, workspaces, membros, convites e papéis RBAC.
 */

/** Administrador Master cadastrado dinamicamente na coleção global de governança. */
export interface PlatformAdmin {
  id: string;
  ownerId: string;
  email: string;
  label: string;
  createdAtMs: number;
  updatedAtMs: number;
}

/** Dados de entrada para cadastro ou edição de administrador Master no banco. */
export interface PlatformAdminInput {
  email: string;
  label?: string;
}

/** Situação da venda no livro-razão (`open` = ativa, `cancelled` = cancelada sem impacto financeiro). */
export type SaleStatus = 'open' | 'cancelled';

/** Papéis de controle de acesso por empresa (RBAC). */
export type WorkspaceRole = 'admin' | 'operator' | 'viewer';

/** Regra de apuração do custo dos produtos agrupados dentro de um kit. */
export type KitPricingMode = 'sum' | 'average';

/** Empresa (workspace) que isola produtos, clientes, vendas e equipe. */
export interface Workspace {
  id: string;
  ownerId: string;
  name: string;
  pixKey?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

/** Integrante vinculado a uma empresa com seu respectivo nível de acesso. */
export interface WorkspaceMember {
  workspaceId: string;
  uid: string;
  email: string;
  displayName: string;
  role: WorkspaceRole;
  inviteId: string;
  joinedAtMs: number;
}

/** Convite enviado por e-mail Google para entrada de novo colaborador na empresa. */
export interface WorkspaceInvite {
  id: string;
  workspaceId: string;
  workspaceName: string;
  invitedEmail: string;
  role: Exclude<WorkspaceRole, 'admin'>;
  invitedByUid: string;
  invitedByEmail: string;
  status: 'pending' | 'accepted';
  createdAtMs: number;
}

/** Vínculo resumido do usuário autenticado com uma empresa para troca rápida de contexto. */
export interface UserMembership {
  workspaceId: string;
  workspaceName: string;
  role: WorkspaceRole;
  joinedAtMs: number;
}
