import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  MessageCircle,
  Pencil,
  Plus,
  Receipt,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { CustomerFormModal } from '@/src/components/CustomerFormModal';
import { TruncatedHistoryBanner } from '@/src/components/TruncatedHistoryBanner';
import { useCustomerForm } from '@/src/hooks/useCustomerForm';
import { formatBRL, formatDateBR } from '@/src/utils/ledger';
import { buildQuickChargeWhatsAppUrl } from '@/src/utils/whatsapp';
import type { CustomerBalanceSummary, CustomerInput } from '@/src/types/ledger';

interface CustomersPageProps {
  loading: boolean;
  canEdit: boolean;
  workspaceName?: string;
  workspacePixKey?: string;
  balances: CustomerBalanceSummary[];
  onCreateCustomer: (input: CustomerInput) => Promise<string>;
  onUpdateCustomer: (customerId: string, input: CustomerInput) => Promise<void>;
  onDeleteCustomer: (customerId: string) => Promise<void>;
  onNewSale?: (customerId: string) => void;
  onOpenReport: (customerId: string) => void;
  onRecordPayment: (customerId: string) => void;
  onShareWhatsApp?: (customerId: string) => void;
  sharingCustomerId?: string | null;
  hasTruncatedHistory?: boolean;
  loadingOlderHistory?: boolean;
  onLoadOlderHistory?: () => Promise<void>;
}

/**
 * Página de cadastro e acompanhamento da carteira de Clientes.
 */
export function CustomersPage({
  loading,
  canEdit,
  workspaceName = 'ContaCerta',
  workspacePixKey = '',
  balances,
  onCreateCustomer,
  onUpdateCustomer,
  onDeleteCustomer,
  onNewSale,
  onOpenReport,
  onRecordPayment,
  onShareWhatsApp,
  sharingCustomerId,
  hasTruncatedHistory,
  loadingOlderHistory,
  onLoadOlderHistory,
}: CustomersPageProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'owing' | 'overdue' | 'settled'>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const customerModal = useCustomerForm({
    persistKey: 'contacerta:form:customer:customers',
    onCreateCustomer,
    onUpdateCustomer,
  });

  async function handleSafeDelete(customerId: string) {
    setActionError(null);
    try {
      await onDeleteCustomer(customerId);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erro ao excluir cliente.');
    } finally {
      setConfirmDeleteId(null);
    }
  }

  const filteredBalances = useMemo(() => {
    const q = search.trim().toLowerCase();
    return balances.filter((item) => {
      if (filter === 'owing' && item.balanceDueCents <= 0) return false;
      if (filter === 'overdue' && item.status !== 'em_atraso') return false;
      if (filter === 'settled' && item.balanceDueCents > 0) return false;
      if (q) {
        const c = item.customer;
        if (
          !c.name.toLowerCase().includes(q) &&
          !c.phone.toLowerCase().includes(q) &&
          !c.document.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [balances, search, filter]);

  function renderStatusLabel(item: CustomerBalanceSummary) {
    if (item.status === 'em_atraso') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          Em atraso
        </span>
      );
    }
    if (item.status === 'em_dia') {
      return <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">Em aberto</span>;
    }
    if (item.status === 'credito') {
      return <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">Saldo a favor</span>;
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        Quitado
      </span>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div
        className={
          canEdit
            ? 'sticky top-0 z-30 -mx-4 px-4 sm:-mx-8 sm:px-8 -mt-2 pt-2 pb-3 bg-slate-50/95 backdrop-blur-sm border-b border-slate-200/80 flex flex-col md:flex-row md:items-end justify-between gap-3 md:gap-4'
            : 'hidden md:flex md:items-end justify-between gap-4'
        }
      >
        <div className="hidden md:block">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Cadastro de Clientes</h1>
          <p className="text-sm text-slate-600 mt-1">
            Mantenha os dados de contato, limite de crédito e acompanhe o saldo devedor de cada cliente.
          </p>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={() => customerModal.openCreateModal()}
            className="w-full md:w-auto min-h-[44px] md:min-h-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 md:py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Cadastrar Cliente
          </button>
        )}
      </div>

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

      <TruncatedHistoryBanner
        hasTruncatedHistory={hasTruncatedHistory}
        loadingOlderHistory={loadingOlderHistory}
        onLoadOlderHistory={onLoadOlderHistory}
      />

      {/* Search & Filters */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome, telefone ou CPF/CNPJ..."
            className="w-full min-h-[44px] sm:min-h-0 pl-9 pr-3 py-2 text-base sm:text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          {(
            [
              { id: 'all', label: 'Todos' },
              { id: 'owing', label: 'Com Saldo' },
              { id: 'overdue', label: 'Em Atraso' },
              { id: 'settled', label: 'Quitados' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`flex-1 sm:flex-none min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                filter === tab.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Customers Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="divide-y divide-slate-100">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-12 px-4 flex items-center justify-between gap-4 animate-pulse">
                <div className="h-4 w-52 bg-slate-100 rounded" />
                <div className="h-4 w-28 bg-slate-100 rounded" />
                <div className="h-4 w-24 bg-slate-100 rounded" />
              </div>
            ))}
          </div>
        ) : filteredBalances.length === 0 ? (
          <div className="py-14 px-6 text-center space-y-3">
            <p className="text-base font-medium text-slate-900">
              {balances.length === 0 ? 'Nenhum cliente cadastrado' : 'Nenhum cliente encontrado'}
            </p>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              {balances.length === 0
                ? 'Cadastre seus clientes para registrar vendas a prazo e emitir extratos individuais de saldo devedor.'
                : 'Ajuste os termos de busca ou selecione outro filtro acima.'}
            </p>
            {balances.length === 0 && canEdit && (
              <button
                type="button"
                onClick={() => customerModal.openCreateModal()}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
              >
                <Plus className="w-4 h-4" />
                Cadastrar Primeiro Cliente
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-slate-100">
              {filteredBalances.map((item) => {
                const c = item.customer;
                return (
                  <div key={c.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 truncate">{c.name}</p>
                        {(c.phone || c.document || c.lastContactDate) && (
                          <p className="text-xs text-slate-500 truncate mt-0.5">
                            {[
                              c.phone,
                              c.document,
                              c.lastContactDate ? `Cobrado em ${formatDateBR(c.lastContactDate)}` : null,
                            ].filter(Boolean).join(' · ')}
                          </p>
                        )}
                      </div>
                      <div className="shrink-0">{renderStatusLabel(item)}</div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-1 text-xs">
                      <div>
                        <span className="block text-slate-500">A Receber</span>
                        <span
                          className={`font-mono tabular-nums font-semibold ${
                            item.balanceDueCents > 0 ? 'text-slate-900' : 'text-slate-500'
                          }`}
                        >
                          {formatBRL(Math.max(0, item.balanceDueCents))}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="block text-slate-500">Em Atraso</span>
                        <span
                          className={`font-mono tabular-nums font-semibold ${
                            item.overdueCents > 0 ? 'text-red-700' : 'text-slate-500'
                          }`}
                        >
                          {formatBRL(item.overdueCents)}
                        </span>
                      </div>
                    </div>

                    {confirmDeleteId === c.id ? (
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => void handleSafeDelete(c.id)}
                          className="flex-1 min-h-[44px] px-3 py-2 text-xs font-medium text-white bg-red-700 rounded-lg"
                        >
                          Confirmar Exclusão
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[44px] px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {canEdit && onNewSale && (
                          <button
                            type="button"
                            onClick={() => onNewSale(c.id)}
                            aria-label={`Nova venda para ${c.name}`}
                            className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                          >
                            <Receipt className="w-3.5 h-3.5 shrink-0" />
                            Venda
                          </button>
                        )}
                        {canEdit && item.balanceDueCents > 0 && (
                          <button
                            type="button"
                            onClick={() => onRecordPayment(c.id)}
                            className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg"
                          >
                            <Wallet className="w-3.5 h-3.5" />
                            Abater
                          </button>
                        )}
                        {item.balanceDueCents > 0 && (
                          onShareWhatsApp ? (
                            <button
                              type="button"
                              onClick={() => onShareWhatsApp(c.id)}
                              disabled={sharingCustomerId === c.id}
                              aria-label={`Cobrar ${c.name} no WhatsApp`}
                              title="Cobrar no WhatsApp (gerar imagem)"
                              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-emerald-700 bg-white border border-emerald-200 hover:bg-emerald-50 rounded-lg transition-colors disabled:opacity-50"
                            >
                              <MessageCircle
                                className={`w-4 h-4 ${sharingCustomerId === c.id ? 'animate-pulse text-emerald-500' : ''}`}
                              />
                            </button>
                          ) : (
                            <a
                              href={buildQuickChargeWhatsAppUrl(item, workspaceName, workspacePixKey)}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Cobrar ${c.name} no WhatsApp`}
                              title="Cobrar no WhatsApp"
                              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-emerald-700 bg-white border border-emerald-200 hover:bg-emerald-50 rounded-lg transition-colors"
                            >
                              <MessageCircle className="w-4 h-4" />
                            </a>
                          )
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenReport(c.id)}
                          className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
                        >
                          <FileSpreadsheet className="w-3.5 h-3.5" />
                          Relatório
                        </button>
                        {canEdit && (
                          <>
                            <button
                              type="button"
                              onClick={() => customerModal.openEditModal(c)}
                              aria-label={`Editar ${c.name}`}
                              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-600 bg-white border border-slate-200 rounded-lg"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(c.id)}
                              disabled={item.openSalesCount > 0}
                              aria-label={`Excluir ${c.name}`}
                              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-600 bg-white border border-slate-200 rounded-lg disabled:opacity-30 disabled:pointer-events-none"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Desktop Customers Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-4">Cliente</th>
                    <th className="py-2.5 px-4">Contato</th>
                    <th className="py-2.5 px-4">Situação</th>
                    <th className="py-2.5 px-4 text-right">A Receber</th>
                    <th className="py-2.5 px-4 text-right">Em Atraso</th>
                    <th className="py-2.5 px-4 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredBalances.map((item) => {
                    const c = item.customer;
                    return (
                      <tr key={c.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-2.5 px-4">
                          <div className="font-medium text-slate-900">{c.name}</div>
                          {(c.document || c.creditLimitCents > 0 || c.lastContactDate) && (
                            <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2 mt-0.5">
                              {c.document && <span className="font-mono">{c.document}</span>}
                              {c.document && (c.creditLimitCents > 0 || c.lastContactDate) && <span aria-hidden="true">·</span>}
                              {c.creditLimitCents > 0 && (
                                <span className={item.creditLimitExceeded ? 'text-red-700 font-medium' : ''}>
                                  Limite: {formatBRL(c.creditLimitCents)}
                                  {item.creditLimitExceeded ? ' (excedido)' : ''}
                                </span>
                              )}
                              {c.creditLimitCents > 0 && c.lastContactDate && <span aria-hidden="true">·</span>}
                              {c.lastContactDate && (
                                <span className="text-emerald-700 font-medium">
                                  Cobrado em {formatDateBR(c.lastContactDate)}
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-slate-600">
                          <div>{c.phone || '—'}</div>
                          {c.address && <div className="text-xs text-slate-400 truncate max-w-[200px]">{c.address}</div>}
                        </td>
                        <td className="py-2.5 px-4">{renderStatusLabel(item)}</td>
                        <td
                          className={`py-2.5 px-4 text-right font-mono tabular-nums font-semibold ${
                            item.balanceDueCents > 0 ? 'text-slate-900' : 'text-slate-500'
                          }`}
                        >
                          {formatBRL(Math.max(0, item.balanceDueCents))}
                        </td>
                        <td
                          className={`py-2.5 px-4 text-right font-mono tabular-nums font-medium ${
                            item.overdueCents > 0 ? 'text-red-700' : 'text-slate-500'
                          }`}
                        >
                          {formatBRL(item.overdueCents)}
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          {confirmDeleteId === c.id ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => void handleSafeDelete(c.id)}
                                className="text-xs font-medium text-red-700 hover:underline whitespace-nowrap"
                              >
                                Confirmar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="text-xs text-slate-500 hover:text-slate-800 whitespace-nowrap"
                              >
                                Cancelar
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              {canEdit && onNewSale && (
                                <button
                                  type="button"
                                  onClick={() => onNewSale(c.id)}
                                  aria-label={`Nova venda para ${c.name}`}
                                  title="Nova venda"
                                  className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                                >
                                  <Receipt className="w-4 h-4" />
                                </button>
                              )}
                              {item.balanceDueCents > 0 && (
                                onShareWhatsApp ? (
                                  <button
                                    type="button"
                                    onClick={() => onShareWhatsApp(c.id)}
                                    disabled={sharingCustomerId === c.id}
                                    aria-label={`Cobrar ${c.name} no WhatsApp`}
                                    title="Cobrar no WhatsApp (gerar imagem)"
                                    className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded-md disabled:opacity-50"
                                  >
                                    <MessageCircle
                                      className={`w-4 h-4 ${sharingCustomerId === c.id ? 'animate-pulse text-emerald-500' : ''}`}
                                    />
                                  </button>
                                ) : (
                                  <a
                                    href={buildQuickChargeWhatsAppUrl(item, workspaceName, workspacePixKey)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label={`Cobrar ${c.name} no WhatsApp`}
                                    title="Cobrar no WhatsApp"
                                    className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded-md"
                                  >
                                    <MessageCircle className="w-4 h-4" />
                                  </a>
                                )
                              )}
                              {canEdit && item.balanceDueCents > 0 && (
                                <button
                                  type="button"
                                  onClick={() => onRecordPayment(c.id)}
                                  title="Registrar recebimento"
                                  className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded-md"
                                >
                                  <Wallet className="w-4 h-4" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onOpenReport(c.id)}
                                title="Relatório de saldo devedor"
                                className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                              >
                                <FileSpreadsheet className="w-4 h-4" />
                              </button>
                              {canEdit && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => customerModal.openEditModal(c)}
                                    aria-label={`Editar ${c.name}`}
                                    className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                                  >
                                    <Pencil className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(c.id)}
                                    disabled={item.openSalesCount > 0}
                                    title={
                                      item.openSalesCount > 0
                                        ? 'Cliente possui vendas registradas'
                                        : `Excluir ${c.name}`
                                    }
                                    className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md disabled:opacity-30 disabled:pointer-events-none"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <CustomerFormModal
        open={customerModal.modalOpen}
        editingCustomer={customerModal.editingCustomer}
        form={customerModal.form}
        setForm={customerModal.setForm}
        submitting={customerModal.submitting}
        formError={customerModal.formError}
        onClose={customerModal.closeModal}
        onSubmit={customerModal.handleSubmit}
      />
    </div>
  );
}
