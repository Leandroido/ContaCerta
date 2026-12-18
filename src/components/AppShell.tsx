import React, { useState } from 'react';
import { Menu, Plus } from 'lucide-react';
import type { User } from 'firebase/auth';
import { BuildUpdateBanner } from '@/src/components/BuildUpdateBanner';
import { OfflineBanner } from '@/src/components/OfflineBanner';
import { PWAInstallButton } from '@/src/components/PWAInstallButton';
import { AppShellNavLinks } from '@/src/components/shell/AppShellNavLinks';
import { AppShellSidebarFooter } from '@/src/components/shell/AppShellSidebarFooter';
import { AppShellMobileNav } from '@/src/components/shell/AppShellMobileNav';
import { SECTION_BREADCRUMB, SECTION_SHORT_TITLE, type AppSection } from '@/src/components/shell/appShellNav';
import { WORKSPACE_ROLE_LABELS } from '@/src/utils/ledger';
import type { UserMembership, WorkspaceRole } from '@/src/types/ledger';

export type { AppSection } from '@/src/components/shell/appShellNav';

interface AppShellProps {
  activeSection: AppSection;
  onNavigate: (section: AppSection) => void;
  onNewSale: () => void;
  user: User;
  isMaster: boolean;
  canEdit: boolean;
  activeWorkspaceId: string | null;
  activeWorkspaceName: string;
  activeRole: WorkspaceRole;
  memberships: UserMembership[];
  pendingInvitesCount: number;
  onSelectWorkspace: (workspaceId: string) => void;
  onSignOut: () => void;
  children: React.ReactNode;
}

/**
 * Moldura principal da aplicação autenticada com menu lateral desktop, cabeçalho, conteúdo e navegação móvel.
 */
export function AppShell({
  activeSection, onNavigate, onNewSale, user, isMaster, canEdit,
  activeWorkspaceId, activeWorkspaceName, activeRole, memberships,
  pendingInvitesCount, onSelectWorkspace, onSignOut, children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const handleSelect = (section: AppSection) => {
    onNavigate(section);
    setMobileMenuOpen(false);
  };
  const roleLabel = isMaster ? 'Master' : WORKSPACE_ROLE_LABELS[activeRole];

  const footer = (
    <AppShellSidebarFooter
      activeWorkspaceId={activeWorkspaceId}
      memberships={memberships}
      displayName={user.displayName}
      email={user.email}
      roleLabel={roleLabel}
      onSelectWorkspace={onSelectWorkspace}
      onSignOut={onSignOut}
    />
  );

  return (
    <div className="min-h-screen print:min-h-0 print:block bg-slate-50 text-slate-900 flex">
      <aside className="no-print hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 lg:w-64 lg:z-30 bg-white border-r border-slate-200">
        <div className="h-16 px-6 flex items-center border-b border-slate-200 shrink-0">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">ContaCerta</span>
        </div>
        <AppShellNavLinks activeSection={activeSection} pendingInvitesCount={pendingInvitesCount} onSelect={handleSelect} />
        {footer}
      </aside>

      <div className="flex-1 min-w-0 lg:pl-64 flex flex-col print:block print:pl-0">
        <header className="no-print h-14 sm:h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-3 sm:gap-8 shrink-0">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menu"
              className="lg:hidden min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center text-slate-700 hover:bg-slate-100 rounded-lg shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="sm:hidden text-sm font-semibold text-slate-900 truncate">{SECTION_SHORT_TITLE[activeSection]}</span>
            <span className="hidden sm:inline text-sm font-medium text-slate-600 truncate">
              {activeWorkspaceName} / {SECTION_BREADCRUMB[activeSection]}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="lg:hidden"><PWAInstallButton compact /></div>
            {canEdit && (
              <button
                type="button"
                onClick={onNewSale}
                className="min-h-[40px] inline-flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>Nova Venda</span>
              </button>
            )}
          </div>
        </header>
        <main className="flex-1 p-4 sm:p-8 pb-24 lg:pb-8 print:p-0 print:pb-0 max-w-6xl w-full mx-auto">{children}</main>
      </div>

      <AppShellMobileNav
        activeSection={activeSection}
        activeWorkspaceName={activeWorkspaceName}
        pendingInvitesCount={pendingInvitesCount}
        mobileMenuOpen={mobileMenuOpen}
        setMobileMenuOpen={setMobileMenuOpen}
        onSelect={handleSelect}
        footer={footer}
      />
      <OfflineBanner />
      <BuildUpdateBanner />
    </div>
  );
}
