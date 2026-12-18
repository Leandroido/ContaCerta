/**
 * Fachada de compatibilidade para operações multiempresa, convites, membros, logo e administradores Master.
 * Reexporta os serviços modularizados por domínio em `src/services/workspace/`.
 */
export * from './workspace/activeWorkspaceStorage';
export * from './workspace/workspaceSubscriptions';
export * from './workspace/workspaceBundleSubscription';
export * from './workspace/workspaceMutationService';
export * from './workspace/workspaceLogoService';
export * from './workspace/workspaceInviteService';
export * from './workspace/workspaceMemberService';
export * from './workspace/workspaceCleanupService';
export * from './workspace/platformAdminService';
