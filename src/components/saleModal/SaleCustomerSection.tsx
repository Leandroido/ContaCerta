/**
 * Seção de seleção de cliente com busca, autocomplete por teclado e cadastro inline no modal de venda.
 */
import React from 'react';
import { Check, Search, UserPlus, X } from 'lucide-react';
import { SaleInlineCustomerForm } from '@/src/components/SaleInlineCustomerForm';
import type { CustomerBalanceSummary } from '@/src/types/ledger';
import { formatBRL } from '@/src/utils/ledger';

interface SaleCustomerSectionProps {
  canCreateCustomer: boolean;
  showNewCustomerForm: boolean;
  openNewCustomerForm: (prefillName?: string) => void;
  cancelNewCustomerForm: () => void;
  newCustomerNameRef: React.RefObject<HTMLInputElement | null>;
  newCustomerName: string;
  setNewCustomerName: (v: string) => void;
  newCustomerPhone: string;
  setNewCustomerPhone: (v: string) => void;
  newCustomerDocument: string;
  setNewCustomerDocument: (v: string) => void;
  newCustomerCreditLimitText: string;
  setNewCustomerCreditLimitText: (v: string) => void;
  newCustomerError: string | null;
  savingNewCustomer: boolean;
  handleSaveNewCustomer: () => Promise<void>;
  customerInputRef: React.RefObject<HTMLInputElement | null>;
  customerId: string;
  customerQuery: string;
  customerDropdownOpen: boolean;
  setCustomerDropdownOpen: (v: boolean) => void;
  highlightedIndex: number;
  selectedSummary: CustomerBalanceSummary | null;
  lastCustomerSummary: CustomerBalanceSummary | null;
  mergedBalances: CustomerBalanceSummary[];
  filteredCustomers: CustomerBalanceSummary[];
  selectCustomer: (summary: CustomerBalanceSummary) => void;
  clearSelectedCustomer: () => void;
  handleCustomerInputChange: (value: string) => void;
  handleCustomerKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void;
}

export function SaleCustomerSection(p: SaleCustomerSectionProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-sm font-medium text-slate-700">Cliente *</label>
        {p.canCreateCustomer && !p.showNewCustomerForm && (
          <button type="button" onClick={() => p.openNewCustomerForm()} className="inline-flex items-center gap-1.5 min-h-[36px] px-2 text-xs font-medium text-slate-900 hover:bg-slate-100 rounded-lg">
            <UserPlus className="w-3.5 h-3.5" />
            Novo cliente
          </button>
        )}
      </div>

      {p.showNewCustomerForm ? (
        <SaleInlineCustomerForm
          nameInputRef={p.newCustomerNameRef} name={p.newCustomerName} onNameChange={p.setNewCustomerName}
          phone={p.newCustomerPhone} onPhoneChange={p.setNewCustomerPhone}
          document={p.newCustomerDocument} onDocumentChange={p.setNewCustomerDocument}
          creditLimitText={p.newCustomerCreditLimitText} onCreditLimitTextChange={p.setNewCustomerCreditLimitText}
          error={p.newCustomerError} saving={p.savingNewCustomer}
          onCancel={p.cancelNewCustomerForm} onSave={p.handleSaveNewCustomer}
        />
      ) : (
        <>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={p.customerInputRef} type="text" value={p.customerQuery}
              onClick={() => p.setCustomerDropdownOpen(true)}
              onBlur={() => { setTimeout(() => p.setCustomerDropdownOpen(false), 150); }}
              onChange={(e) => p.handleCustomerInputChange(e.target.value)}
              onKeyDown={p.handleCustomerKeyDown}
              placeholder="Digite o nome, telefone ou CPF/CNPJ..." aria-label="Buscar cliente"
              className={`w-full pl-9 pr-11 py-2.5 sm:py-2 text-base sm:text-sm bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 ${p.selectedSummary ? 'border-slate-300 text-slate-900 font-medium' : 'border-slate-300 text-slate-900'}`}
            />
            {(p.customerQuery || p.customerId) && (
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={p.clearSelectedCustomer} aria-label="Limpar cliente selecionado" className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-400 hover:text-slate-700 rounded">
                <X className="w-4 h-4" />
              </button>
            )}

            {p.customerDropdownOpen && (
              <div className="absolute z-20 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-60 overflow-y-auto divide-y divide-slate-100">
                {p.filteredCustomers.length === 0 ? (
                  <div className="px-3 py-3 text-xs text-slate-600 flex items-center justify-between gap-3">
                    <span>{p.mergedBalances.length === 0 ? 'Nenhum cliente cadastrado ainda.' : `Nenhum cliente encontrado para "${p.customerQuery}".`}</span>
                    {p.canCreateCustomer && (
                      <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => p.openNewCustomerForm(p.customerQuery.trim())} className="inline-flex items-center gap-1 min-h-[36px] px-2 font-medium text-slate-900 hover:underline whitespace-nowrap shrink-0">
                        <UserPlus className="w-3.5 h-3.5" />
                        Cadastrar novo
                      </button>
                    )}
                  </div>
                ) : (
                  p.filteredCustomers.map((b, idx) => (
                    <button key={b.customer.id} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => p.selectCustomer(b)} className={`w-full min-h-[48px] px-3 py-2.5 text-left text-sm flex items-center justify-between gap-3 transition-colors ${idx === p.highlightedIndex ? 'bg-slate-100' : 'hover:bg-slate-50'}`}>
                      <div className="min-w-0">
                        <div className="font-medium text-slate-900 truncate flex items-center gap-1.5">
                          {b.customer.id === p.customerId && <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />}
                          <span className="truncate">{b.customer.name}</span>
                        </div>
                        {(b.customer.phone || b.customer.document) && (
                          <div className="text-xs text-slate-500 truncate">{[b.customer.phone, b.customer.document].filter(Boolean).join(' · ')}</div>
                        )}
                      </div>
                      <span className="text-xs font-mono tabular-nums text-slate-600 shrink-0">Saldo: {formatBRL(b.balanceDueCents)}</span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {(p.selectedSummary || p.mergedBalances.length === 0 || p.lastCustomerSummary) && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              {p.selectedSummary ? (
                <span className="text-emerald-700 font-medium">
                  Selecionado: {p.selectedSummary.customer.name} (Saldo: <span className="font-mono tabular-nums">{formatBRL(p.selectedSummary.balanceDueCents)}</span>)
                </span>
              ) : p.mergedBalances.length === 0 ? (
                <span className="text-slate-500">Nenhum cliente cadastrado ainda. Toque em &quot;Novo cliente&quot; para cadastrar.</span>
              ) : <span />}
              {p.lastCustomerSummary && (
                <button type="button" onClick={() => p.selectCustomer(p.lastCustomerSummary!)} className="min-h-[32px] text-slate-700 hover:text-slate-900 font-medium underline whitespace-nowrap">
                  Usar último: {p.lastCustomerSummary.customer.name}
                </button>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
