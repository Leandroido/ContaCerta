import { LogOut } from 'lucide-react';
import { PWAInstallButton } from '@/src/components/PWAInstallButton';
import type { UserMembership } from '@/src/types/ledger';

interface AppShellSidebarFooterProps {
  activeWorkspaceId: string | null;
  memberships: UserMembership[];
  displayName: string | null;
  email: string | null;
  roleLabel: string;
  onSelectWorkspace: (workspaceId: string) => void;
  onSignOut: () => void;
}

/**
 * Rodapé do menu lateral com seletor de empresa, conta conectada, botão PWA e saída.
 */
export function AppShellSidebarFooter({
  activeWorkspaceId,
  memberships,
  displayName,
  email,
  roleLabel,
  onSelectWorkspace,
  onSignOut,
}: AppShellSidebarFooterProps) {
  return (
    <div className="p-4 border-t border-slate-200 space-y-3 shrink-0">
      {memberships.length > 1 && (
        <div>
          <label className="block text-xs text-slate-500 mb-1">Empresa ativa</label>
          <select
            value={activeWorkspaceId ?? ''}
            onChange={(e) => onSelectWorkspace(e.target.value)}
            className="w-full px-2.5 py-2 text-sm sm:text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
          >
            {memberships.map((m) => (
              <option key={m.workspaceId} value={m.workspaceId}>
                {m.workspaceName}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-900 truncate">
          {displayName || 'Conta conectada'} · {roleLabel}
        </p>
        <p className="text-xs text-slate-500 truncate">{email}</p>
      </div>
      <PWAInstallButton />

      <button
        type="button"
        onClick={onSignOut}
        className="w-full min-h-[44px] lg:min-h-0 inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
      >
        <LogOut className="w-3.5 h-3.5 shrink-0" />
        Sair da conta
      </button>
    </div>
  );
}
