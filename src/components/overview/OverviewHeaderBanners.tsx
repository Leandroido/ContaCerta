/**
 * Faixa superior da Visão Geral: alertas, convites pendentes, KPIs e chamada para base vazia.
 */
import { Database, Plus, X } from 'lucide-react';
import type { AppSection } from '@/src/components/AppShell';
import { TruncatedHistoryBanner } from '@/src/components/TruncatedHistoryBanner';
import type { WorkspaceInvite } from '@/src/types/ledger';
import { formatBRL, WORKSPACE_ROLE_LABELS } from '@/src/utils/ledger';

interface OverviewHeaderBannersProps {
  loading: boolean;
  canEdit: boolean;
  hasAnyData: boolean;
  seeding: boolean;
  actionError: string | null;
  setActionError: (error: string | null) => void;
  pendingInvites: WorkspaceInvite[];
  hasTruncatedHistory?: boolean;
  loadingOlderHistory?: boolean;
  totalReceivableCents: number;
  totalOverdueCents: number;
  onLoadOlderHistory?: () => Promise<void>;
  onNavigate: (section: AppSection) => void;
  onAcceptInvite: (invite: WorkspaceInvite) => Promise<void>;
  onSeed: () => void;
}

/** Renderiza avisos, convites, resumo em KPIs e onboarding inicial da empresa. */
export function OverviewHeaderBanners({
  loading, canEdit, hasAnyData, seeding, actionError, setActionError,
  pendingInvites, hasTruncatedHistory, loadingOlderHistory, totalReceivableCents,
  totalOverdueCents, onLoadOlderHistory, onNavigate, onAcceptInvite, onSeed,
}: OverviewHeaderBannersProps) {
  return (
    <>
      {actionError && (
        <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between gap-2">
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError(null)} aria-label="Fechar aviso" className="text-red-700 hover:text-red-900 p-1">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {pendingInvites.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-slate-900">
              Você tem {pendingInvites.length} convite(s) para acessar outra empresa
            </p>
            <p className="text-xs text-slate-600 mt-0.5">
              {pendingInvites[0].workspaceName} · Perfil: {WORKSPACE_ROLE_LABELS[pendingInvites[0].role]}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button type="button" onClick={() => onNavigate('team')} className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg">
              Ver convites
            </button>
            <button
              type="button"
              onClick={() => {
                setActionError(null);
                void onAcceptInvite(pendingInvites[0]).catch((err) => {
                  setActionError(err instanceof Error ? err.message : 'Não foi possível aceitar o convite.');
                });
              }}
              className="px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
            >
              Aceitar Acesso
            </button>
          </div>
        </div>
      )}

      <TruncatedHistoryBanner
        hasTruncatedHistory={hasTruncatedHistory}
        loadingOlderHistory={loadingOlderHistory}
        onLoadOlderHistory={onLoadOlderHistory}
      />

      <div className="grid grid-cols-2 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl px-3.5 py-3 sm:px-4 sm:py-3.5">
          <p className="text-xs font-medium text-slate-500">Total a Receber</p>
          <p className="mt-1 text-lg sm:text-xl font-bold font-mono tabular-nums text-slate-900">
            {loading ? '—' : formatBRL(totalReceivableCents)}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl px-3.5 py-3 sm:px-4 sm:py-3.5">
          <p className="text-xs font-medium text-slate-500">Valor em Atraso</p>
          <p className={`mt-1 text-lg sm:text-xl font-bold font-mono tabular-nums ${totalOverdueCents > 0 ? 'text-red-700' : 'text-slate-900'}`}>
            {loading ? '—' : formatBRL(totalOverdueCents)}
          </p>
        </div>
      </div>

      {!loading && !hasAnyData && canEdit && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <h2 className="text-lg font-semibold text-slate-900">Comece seu controle de vendas a prazo</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Cadastre seus produtos e clientes para registrar vendas para pagamento futuro, controlar abatimentos e
              emitir relatórios individuais de saldo devedor. Se preferir explorar o sistema primeiro, você pode
              carregar dados de exemplo.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onSeed}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
            >
              <Database className="w-4 h-4" />
              {seeding ? 'Carregando...' : 'Carregar Dados de Exemplo'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('products')}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Cadastrar Produtos
            </button>
          </div>
        </div>
      )}
    </>
  );
}
