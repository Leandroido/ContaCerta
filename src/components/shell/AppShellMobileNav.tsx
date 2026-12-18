import type React from 'react';
import { Menu, X } from 'lucide-react';
import { AppShellNavLinks } from '@/src/components/shell/AppShellNavLinks';
import { MOBILE_BOTTOM_TABS, type AppSection } from '@/src/components/shell/appShellNav';

interface AppShellMobileNavProps {
  activeSection: AppSection;
  activeWorkspaceName: string;
  pendingInvitesCount: number;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (open: boolean) => void;
  onSelect: (section: AppSection) => void;
  footer: React.ReactNode;
}

/**
 * Navegação móvel contendo o drawer lateral recolhível e a barra inferior de acesso rápido.
 */
export function AppShellMobileNav({
  activeSection,
  activeWorkspaceName,
  pendingInvitesCount,
  mobileMenuOpen,
  setMobileMenuOpen,
  onSelect,
  footer,
}: AppShellMobileNavProps) {
  const isMoreSectionActive =
    activeSection === 'report' || activeSection === 'team' || activeSection === 'settings';

  return (
    <>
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
            <AppShellNavLinks
              activeSection={activeSection}
              pendingInvitesCount={pendingInvitesCount}
              mobile
              onSelect={onSelect}
            />
            {footer}
          </div>
        </div>
      )}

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
                onClick={() => onSelect(tab.id)}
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
    </>
  );
}
