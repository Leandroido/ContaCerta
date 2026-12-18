import { NAV_ITEMS, type AppSection } from '@/src/components/shell/appShellNav';

interface AppShellNavLinksProps {
  activeSection: AppSection;
  pendingInvitesCount: number;
  mobile?: boolean;
  onSelect: (section: AppSection) => void;
}

/**
 * Lista de links de navegação reutilizada pelo menu lateral desktop e pelo drawer móvel.
 */
export function AppShellNavLinks({
  activeSection,
  pendingInvitesCount,
  mobile = false,
  onSelect,
}: AppShellNavLinksProps) {
  return (
    <nav
      className={mobile ? 'flex-1 p-3 space-y-1 overflow-y-auto' : 'flex-1 px-3 py-5 space-y-1 overflow-y-auto'}
      aria-label={mobile ? undefined : 'Navegação principal'}
    >
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive = activeSection === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item.id)}
            className={`w-full ${mobile ? 'min-h-[44px] ' : ''}flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
              isActive
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <span className={mobile ? 'flex items-center gap-3' : 'flex items-center gap-3 min-w-0'}>
              <Icon className="w-4 h-4 shrink-0" />
              <span className={mobile ? undefined : 'truncate'}>{item.label}</span>
            </span>
            {item.id === 'team' && pendingInvitesCount > 0 && (
              <span className="text-xs font-mono font-semibold">{pendingInvitesCount}</span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
