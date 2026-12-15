import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  Pencil,
  Plus,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  centsToInputString,
  formatBRL,
  parseBRLToCents,
} from '@/src/lib/ledger';
import type { Customer, CustomerBalanceSummary, CustomerInput } from '@/src/types/ledger';

interface CustomersViewProps {
  loading: boolean;
  canEdit: boolean;
  balances: CustomerBalanceSummary[];
  onCreateCustomer: (input: CustomerInput) => Promise<string>;
  onUpdateCustomer: (customerId: string, input: CustomerInput) => Promise<void>;
  onDeleteCustomer: (customerId: string) => Promise<void>;
  onOpenReport: (customerId: string) => void;
  onRecordPayment: (customerId: string) => void;
}

const EMPTY_FORM = {
  name: '',
  phone: '',
  document: '',
  address: '',
  creditLimitText: '',
  notes: '',
};

/**
 * Tela de cadastro e acompanhamento da carteira de Clientes.
 * Exibe saldo devedor, valores em atraso, limite de crédito e atalhos para nova venda,
 * baixa de pagamento e emissão do extrato individual.
 */
export function CustomersView({
  loading,
  canEdit,
  balances,
  onCreateCustomer,
  onUpdateCustomer,
  onDeleteCustomer,
  onOpenReport,
  onRecordPayment,
}: CustomersViewProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'owing' | 'overdue' | 'settled'>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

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

  function openCreateModal() {
    setEditingCustomer(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(customer: Customer) {
    setEditingCustomer(customer);
    setForm({
      name: customer.name,
      phone: customer.phone,
      document: customer.document,
      address: customer.address,
      creditLimitText: customer.creditLimitCents > 0 ? centsToInputString(customer.creditLimitCents) : '',
      notes: customer.notes,
    });
    setFormError(null);
    setModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    let creditLimitCents = 0;
    if (form.creditLimitText.trim()) {
      const parsed = parseBRLToCents(form.creditLimitText);
      if (parsed === null) {
        setFormError('Informe um limite de crédito válido (ex.: 500,00) ou deixe em branco.');
        return;
      }
      creditLimitCents = parsed;
    }

    const payload: CustomerInput = {
      name: form.name,
      phone: form.phone,
      document: form.document,
      address: form.address,
      creditLimitCents,
      notes: form.notes,
    };

    setSubmitting(true);
    try {
      if (editingCustomer) {
        await onUpdateCustomer(editingCustomer.id, payload);
      } else {
        await onCreateCustomer(payload);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao salvar cliente.');
    } finally {
      setSubmitting(false);
    }
  }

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
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
          Em aberto
        </span>
      );
    }
    if (item.status === 'credito') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
          Saldo a favor
        </span>
      );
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
            onClick={openCreateModal}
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
                onClick={openCreateModal}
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
                        {(c.phone || c.document) && (
                          <p className="text-xs text-slate-500 truncate mt-0.5">
                            {[c.phone, c.document].filter(Boolean).join(' · ')}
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
                              onClick={() => openEditModal(c)}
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
                          {(c.document || c.creditLimitCents > 0) && (
                            <div className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                              {c.document && <span className="font-mono">{c.document}</span>}
                              {c.document && c.creditLimitCents > 0 && <span aria-hidden="true">·</span>}
                              {c.creditLimitCents > 0 && (
                                <span className={item.creditLimitExceeded ? 'text-red-700 font-medium' : ''}>
                                  Limite: {formatBRL(c.creditLimitCents)}
                                  {item.creditLimitExceeded ? ' (excedido)' : ''}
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
                                    onClick={() => openEditModal(c)}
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

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/50">
          <div className="bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl w-full max-w-lg p-5 sm:p-6 space-y-5 max-h-[92dvh] overflow-y-auto pb-safe">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">
                {editingCustomer ? 'Editar Cliente' : 'Novo Cliente'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Fechar janela"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Nome completo ou razão social *
                </label>
                <input
                  type="text"
                  required
                  maxLength={BLUEPRINT_LIMITS.CUSTOMER_NAME_MAX}
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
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
                    value={form.phone}
                    onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                    placeholder="(11) 99999-0000"
                    className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">CPF / CNPJ</label>
                  <input
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.CUSTOMER_DOCUMENT_MAX}
                    value={form.document}
                    onChange={(e) => setForm((f) => ({ ...f, document: e.target.value }))}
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
                  value={form.address}
                  onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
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
                  value={form.creditLimitText}
                  onChange={(e) => setForm((f) => ({ ...f, creditLimitText: e.target.value }))}
                  placeholder="Deixe vazio para sem limite"
                  className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Observações</label>
                <textarea
                  rows={2}
                  maxLength={BLUEPRINT_LIMITS.CUSTOMER_NOTES_MAX}
                  value={form.notes}
                  onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                  placeholder="Dia preferido de acerto, combinados, referências..."
                  className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[44px] sm:min-h-0 px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[44px] sm:min-h-0 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-60"
                >
                  {submitting ? 'Salvando...' : editingCustomer ? 'Salvar Alterações' : 'Salvar Cliente'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
