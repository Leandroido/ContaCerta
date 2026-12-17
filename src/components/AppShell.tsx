import React, { useState } from 'react';
import {
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Plus,
  Receipt,
  Settings,
  Users,
  UserPlus,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { BuildUpdateBanner } from '@/src/components/BuildUpdateBanner';
import { OfflineBanner } from '@/src/components/OfflineBanner';
import { PWAInstallButton } from '@/src/components/PWAInstallButton';
import { WORKSPACE_ROLE_LABELS } from '@/src/utils/ledger';
import type { UserMembership, WorkspaceRole } from '@/src/types/ledger';

export type AppSection = 'overview' | 'sales' | 'products' | 'customers' | 'report' | 'team' | 'settings';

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

const NAV_ITEMS: Array<{ id: AppSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Visão Geral', icon: LayoutDashboard },
  { id: 'sales', label: 'Vendas', icon: Receipt },
  { id: 'products', label: 'Produtos', icon: Package },
  { id: 'customers', label: 'Clientes', icon: Users },
  { id: 'report', label: 'Relatório Devedor', icon: FileSpreadsheet },
  { id: 'team', label: 'Equipe e Acesso', icon: UserPlus },
  { id: 'settings', label: 'Configurações', icon: Settings },
];

const MOBILE_BOTTOM_TABS: Array<{ id: AppSection; shortLabel: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', shortLabel: 'Início', icon: LayoutDashboard },
  { id: 'sales', shortLabel: 'Vendas', icon: Receipt },
  { id: 'products', shortLabel: 'Produtos', icon: Package },
  { id: 'customers', shortLabel: 'Clientes', icon: Users },
];

const SECTION_BREADCRUMB: Record<AppSection, string> = {
  overview: 'Visão Geral',
  sales: 'Vendas e Contas a Receber',
  products: 'Cadastro de Produtos',
  customers: 'Cadastro de Clientes',
  report: 'Relatório de Saldo Devedor Individual',
  team: 'Equipe e Acesso Compartilhado',
  settings: 'Configurações da Empresa e Sistema',
};

const SECTION_SHORT_TITLE: Record<AppSection, string> = {
  overview: 'Visão Geral',
  sales: 'Vendas',
  products: 'Produtos',
  customers: 'Clientes',
  report: 'Relatório Devedor',
  team: 'Equipe e Acesso',
  settings: 'Configurações',
};

export function AppShell({
  activeSection,
  onNavigate,
  onNewSale,
  user,
  isMaster,
  canEdit,
  activeWorkspaceId,
  activeWorkspaceName,
  activeRole,
  memberships,
  pendingInvitesCount,
  onSelectWorkspace,
  onSignOut,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSelect = (section: AppSection) => {
    onNavigate(section);
    setMobileMenuOpen(false);
  };

  const roleLabel = isMaster ? 'Master' : WORKSPACE_ROLE_LABELS[activeRole];
  const isMoreSectionActive =
    activeSection === 'report' || activeSection === 'team' || activeSection === 'settings';

  const renderSidebarFooter = () => (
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
          {user.displayName || 'Conta conectada'} · {roleLabel}
        </p>
        <p className="text-xs text-slate-500 truncate">{user.email}</p>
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

  return (
    <div className="min-h-screen print:min-h-0 print:block bg-slate-50 text-slate-900 flex">
      {/* Menu lateral fixo em telas grandes (sempre visível ao rolar a página) */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 lg:w-64 lg:z-30 bg-white border-r border-slate-200">
        <div className="h-16 px-6 flex items-center border-b border-slate-200 shrink-0">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            ContaCerta
          </span>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Navegação principal">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'team' && pendingInvitesCount > 0 && (
                  <span className="text-xs font-mono font-semibold">{pendingInvitesCount}</span>
                )}
              </button>
            );
          })}
        </nav>

        {renderSidebarFooter()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative z-10 w-72 max-w-[85vw] bg-white h-full border-r border-slate-200 flex flex-col">
            <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200">
              <div className="min-w-0">
                <span className="font-display text-lg font-bold tracking-tight text-slate-900 block">ContaCerta</span>
                <span className="text-xs text-slate-500 truncate block">{activeWorkspaceName}</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Fechar menu"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-600 hover:text-slate-900 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className={`w-full min-h-[44px] flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {item.id === 'team' && pendingInvitesCount > 0 && (
                      <span className="text-xs font-mono font-semibold">{pendingInvitesCount}</span>
                    )}
                  </button>
                );
              })}
            </nav>
            {renderSidebarFooter()}
          </div>
        </div>
      )}

      {/* Área principal deslocada pela largura do menu fixo em telas grandes */}
      <div className="flex-1 min-w-0 lg:pl-64 flex flex-col print:block print:pl-0">
        {/* Top Bar */}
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
            <span className="sm:hidden text-sm font-semibold text-slate-900 truncate">
              {SECTION_SHORT_TITLE[activeSection]}
            </span>
            <span className="hidden sm:inline text-sm font-medium text-slate-600 truncate">
              {activeWorkspaceName} / {SECTION_BREADCRUMB[activeSection]}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="lg:hidden">
              <PWAInstallButton compact />
            </div>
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

      {/* Mobile Fixed Bottom Thumb-Zone Navigation */}
      <nav
        aria-label="Navegação rápida móvel"
        className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      >
        <div className="grid grid-cols-5 h-16">
          {MOBILE_BOTTOM_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelect(tab.id)}
                className={`flex flex-col items-center justify-center gap-1 px-1 transition-colors ${
                  isActive ? 'text-slate-900 font-semibold' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.25]' : ''}`} />
                <span className="text-[11px] leading-none truncate max-w-full">{tab.shortLabel}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className={`relative flex flex-col items-center justify-center gap-1 px-1 transition-colors ${
              isMoreSectionActive ? 'text-slate-900 font-semibold' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <Menu className="w-5 h-5" />
            <span className="text-[11px] leading-none">
              Mais{pendingInvitesCount > 0 ? ` (${pendingInvitesCount})` : ''}
            </span>
          </button>
        </div>
      </nav>

      <OfflineBanner />
      <BuildUpdateBanner />
    </div>
  );
}
