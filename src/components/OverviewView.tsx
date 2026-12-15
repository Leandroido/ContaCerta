import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  Plus,
  Search,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  filterCustomerBalancesByName,
  formatBRL,
  parseBRLToCents,
  WORKSPACE_ROLE_LABELS,
} from '@/src/lib/ledger';
import type { CustomerBalanceSummary, CustomerInput, WorkspaceInvite } from '@/src/types/ledger';
import type { AppSection } from '@/src/components/AppShell';

interface OverviewViewProps {
  loading: boolean;
  canEdit: boolean;
  balances: CustomerBalanceSummary[];
  pendingInvites: WorkspaceInvite[];
  hasAnyData: boolean;
  onNavigate: (section: AppSection) => void;
  onOpenReport: (customerId: string) => void;
  onNewSale: (customerId?: string) => void;
  onRecordPayment: (customerId?: string) => void;
  onCreateCustomer: (input: CustomerInput) => Promise<string>;
  onAcceptInvite: (invite: WorkspaceInvite) => Promise<void>;
  onSeedSampleData: () => Promise<void>;
}

const EMPTY_CUSTOMER_FORM = {
  name: '',
  phone: '',
  document: '',
  address: '',
  creditLimitText: '',
  notes: '',
};

/**
 * Painel de Visão Geral (Resumo Financeiro) da empresa ativa.
 * Apresenta total a receber, inadimplência, clientes com saldo pendente, convites recebidos
 * e ações rápidas para registrar vendas, pagamentos ou popular dados de demonstração.
 */
export function OverviewView({
  loading,
  canEdit,
  balances,
  pendingInvites,
  hasAnyData,
  onNavigate,
  onOpenReport,
  onNewSale,
  onRecordPayment,
  onCreateCustomer,
  onAcceptInvite,
  onSeedSampleData,
}: OverviewViewProps) {
  const [seeding, setSeeding] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [newCustomerOpen, setNewCustomerOpen] = useState(false);
  const [customerForm, setCustomerForm] = useState(EMPTY_CUSTOMER_FORM);
  const [savingCustomer, setSavingCustomer] = useState(false);
  const [customerFormError, setCustomerFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const totalReceivableCents = balances.reduce((acc, b) => acc + Math.max(0, b.balanceDueCents), 0);
  const totalOverdueCents = balances.reduce((acc, b) => acc + b.overdueCents, 0);

  const trimmedSearch = searchQuery.trim();
  const isSearching = trimmedSearch.length > 0;

  const openBalanceCustomers = useMemo(
    () => balances.filter((b) => b.balanceDueCents > 0),
    [balances]
  );

  const displayedCustomers = useMemo(() => {
    if (!isSearching) {
      return openBalanceCustomers;
    }
    return filterCustomerBalancesByName(balances, trimmedSearch);
  }, [isSearching, openBalanceCustomers, balances, trimmedSearch]);

  async function handleSeed() {
    setActionError(null);
    setSeeding(true);
    try {
      await onSeedSampleData();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erro ao carregar dados de exemplo.');
    } finally {
      setSeeding(false);
    }
  }

  function openNewCustomerModal(prefillName: string) {
    setCustomerForm({
      ...EMPTY_CUSTOMER_FORM,
      name: prefillName.trim(),
    });
    setCustomerFormError(null);
    setNewCustomerOpen(true);
  }

  async function handleCreateCustomerSubmit(e: React.FormEvent) {
    e.preventDefault();
    setCustomerFormError(null);

    let creditLimitCents = 0;
    if (customerForm.creditLimitText.trim()) {
      const parsed = parseBRLToCents(customerForm.creditLimitText);
      if (parsed === null) {
        setCustomerFormError('Informe um limite de crédito válido (ex.: 500,00) ou deixe em branco.');
        return;
      }
      creditLimitCents = parsed;
    }

    setSavingCustomer(true);
    try {
      await onCreateCustomer({
        name: customerForm.name,
        phone: customerForm.phone,
        document: customerForm.document,
        address: customerForm.address,
        creditLimitCents,
        notes: customerForm.notes,
      });
      setSearchQuery(customerForm.name.trim());
      setNewCustomerOpen(false);
    } catch (err) {
      setCustomerFormError(err instanceof Error ? err.message : 'Erro ao cadastrar cliente.');
    } finally {
      setSavingCustomer(false);
    }
  }

  function renderCustomerStatus(item: CustomerBalanceSummary, mobile: boolean) {
    const iconSize = mobile ? 'w-3.5 h-3.5 shrink-0' : 'w-3.5 h-3.5 shrink-0';
    if (item.status === 'em_atraso') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700">
          <AlertCircle className={iconSize} />
          Em atraso ({formatBRL(item.overdueCents)})
        </span>
      );
    }
    if (item.status === 'em_dia') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
          <CheckCircle2 className={iconSize} />
          Em dia
        </span>
      );
    }
    if (item.status === 'credito') {
      return <span className="text-xs font-medium text-emerald-700">Saldo a favor</span>;
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
        <CheckCircle2 className={iconSize} />
        Quitado
      </span>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      {actionError && (
        <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between gap-2">
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            aria-label="Fechar aviso"
            className="text-red-700 hover:text-red-900 p-1"
          >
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
            <button
              type="button"
              onClick={() => onNavigate('team')}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
            >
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

      {/* Compact 2-column KPI Strip */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl px-3.5 py-3 sm:px-4 sm:py-3.5">
          <p className="text-xs font-medium text-slate-500">Total a Receber</p>
          <p className="mt-1 text-lg sm:text-xl font-bold font-mono tabular-nums text-slate-900">
            {loading ? '—' : formatBRL(totalReceivableCents)}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl px-3.5 py-3 sm:px-4 sm:py-3.5">
          <p className="text-xs font-medium text-slate-500">Valor em Atraso</p>
          <p
            className={`mt-1 text-lg sm:text-xl font-bold font-mono tabular-nums ${
              totalOverdueCents > 0 ? 'text-red-700' : 'text-slate-900'
            }`}
          >
            {loading ? '—' : formatBRL(totalOverdueCents)}
          </p>
        </div>
      </div>

      {/* Empty Initial Workspace Callout */}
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
              onClick={handleSeed}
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

      {/* Customers Overview */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar cliente por nome..."
              className="w-full min-h-[44px] sm:min-h-0 pl-9 pr-10 py-2 text-base sm:text-sm bg-slate-50 focus:bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Limpar busca"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-slate-400 hover:text-slate-700 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="divide-y divide-slate-100">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-12 px-5 flex items-center justify-between animate-pulse">
                <div className="h-4 w-48 bg-slate-100 rounded" />
                <div className="h-4 w-24 bg-slate-100 rounded" />
              </div>
            ))}
          </div>
        ) : displayedCustomers.length === 0 ? (
          isSearching ? (
            <div className="py-10 px-6 text-center space-y-3">
              <p className="text-sm font-medium text-slate-900">
                Nenhum cliente encontrado para “{trimmedSearch}”
              </p>
              <p className="text-xs text-slate-500">
                Verifique o nome digitado ou cadastre um novo cliente agora mesmo.
              </p>
              {canEdit && (
                <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => openNewCustomerModal(trimmedSearch)}
                    className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
                  >
                    <UserPlus className="w-4 h-4" />
                    Cadastrar “{trimmedSearch}”
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="py-10 px-6 text-center space-y-2">
              <p className="text-sm font-medium text-slate-900">Nenhum saldo devedor em aberto</p>
              <p className="text-xs text-slate-500">
                Todas as vendas registradas estão quitadas ou nenhuma venda a prazo foi lançada ainda.
              </p>
              {canEdit && balances.length > 0 && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => onNewSale()}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Lançar Venda a Prazo
                  </button>
                </div>
              )}
            </div>
          )
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-slate-100">
              {displayedCustomers.map((item) => (
                <div key={item.customer.id} className="px-3.5 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    {canEdit ? (
                      <button
                        type="button"
                        onClick={() => onNewSale(item.customer.id)}
                        className="font-semibold text-sm text-slate-900 hover:underline text-left truncate block max-w-full"
                      >
                        {item.customer.name}
                      </button>
                    ) : (
                      <p className="font-semibold text-sm text-slate-900 truncate">{item.customer.name}</p>
                    )}
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                      {renderCustomerStatus(item, true)}
                      <span className="text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-slate-900">
                        A receber: {formatBRL(Math.max(0, item.balanceDueCents))}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {canEdit && item.balanceDueCents > 0 && (
                      <button
                        type="button"
                        onClick={() => onRecordPayment(item.customer.id)}
                        aria-label={`Abater pagamento de ${item.customer.name}`}
                        title="Abater pagamento"
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg transition-colors"
                      >
                        <Wallet className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenReport(item.customer.id)}
                      aria-label={`Relatório de ${item.customer.name}`}
                      title="Relatório"
                      className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                    >
                      <FileSpreadsheet className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-5">Cliente</th>
                    <th className="py-2.5 px-4">Situação</th>
                    <th className="py-2.5 px-4 text-right">Total a Receber</th>
                    <th className="py-2.5 px-5 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {displayedCustomers.map((item) => (
                    <tr key={item.customer.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-2.5 px-5">
                        {canEdit ? (
                          <button
                            type="button"
                            onClick={() => onNewSale(item.customer.id)}
                            className="font-medium text-slate-900 hover:underline text-left"
                          >
                            {item.customer.name}
                          </button>
                        ) : (
                          <span className="font-medium text-slate-900">{item.customer.name}</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4">{renderCustomerStatus(item, false)}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                        {formatBRL(Math.max(0, item.balanceDueCents))}
                      </td>
                      <td className="py-2.5 px-5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {canEdit && item.balanceDueCents > 0 && (
                            <button
                              type="button"
                              onClick={() => onRecordPayment(item.customer.id)}
                              aria-label={`Abater pagamento de ${item.customer.name}`}
                              title="Abater pagamento"
                              className="p-2 text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors"
                            >
                              <Wallet className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenReport(item.customer.id)}
                            aria-label={`Relatório de ${item.customer.name}`}
                            title="Relatório"
                            className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                          >
                            <FileSpreadsheet className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Quick Create Customer Modal */}
      {newCustomerOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/50">
          <div className="bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl w-full max-w-lg p-5 sm:p-6 space-y-5 max-h-[92dvh] overflow-y-auto pb-safe">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">Novo Cliente</h2>
              <button
                type="button"
                onClick={() => setNewCustomerOpen(false)}
                aria-label="Fechar janela"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {customerFormError && (
              <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">
                {customerFormError}
              </div>
            )}

            <form onSubmit={handleCreateCustomerSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Nome completo ou razão social *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  maxLength={BLUEPRINT_LIMITS.CUSTOMER_NAME_MAX}
                  value={customerForm.name}
                  onChange={(e) => setCustomerForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Ex.: Mariana Oliveira Souza"
                  className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Telefone / WhatsApp</label>
                  <input
                    type="tel"
                    maxLength={BLUEPRINT_LIMITS.CUSTOMER_PHONE_MAX}
                    value={customerForm.phone}
                    onChange={(e) => setCustomerForm((f) => ({ ...f, phone: e.target.value }))}
                    placeholder="(11) 99999-0000"
                    className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">CPF / CNPJ</label>
                  <input
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.CUSTOMER_DOCUMENT_MAX}
                    value={customerForm.document}
                    onChange={(e) => setCustomerForm((f) => ({ ...f, document: e.target.value }))}
                    placeholder="000.000.000-00"
                    className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Endereço</label>
                <input
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.CUSTOMER_ADDRESS_MAX}
                  value={customerForm.address}
                  onChange={(e) => setCustomerForm((f) => ({ ...f, address: e.target.value }))}
                  placeholder="Rua, número, bairro"
                  className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Limite de crédito (R$, opcional)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={customerForm.creditLimitText}
                  onChange={(e) => setCustomerForm((f) => ({ ...f, creditLimitText: e.target.value }))}
                  placeholder="Deixe vazio para sem limite"
                  className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Observações</label>
                <textarea
                  rows={2}
                  maxLength={BLUEPRINT_LIMITS.CUSTOMER_NOTES_MAX}
                  value={customerForm.notes}
                  onChange={(e) => setCustomerForm((f) => ({ ...f, notes: e.target.value }))}
                  placeholder="Dia preferido de acerto, combinados, referências..."
                  className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setNewCustomerOpen(false)}
                  className="min-h-[44px] sm:min-h-0 px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingCustomer}
                  className="min-h-[44px] sm:min-h-0 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-60"
                >
                  {savingCustomer ? 'Salvando...' : 'Salvar Cliente'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
