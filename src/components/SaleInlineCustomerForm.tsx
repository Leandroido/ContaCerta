import React from 'react';
import { BLUEPRINT_LIMITS } from '@/src/utils/ledger';

interface SaleInlineCustomerFormProps {
  nameInputRef: React.RefObject<HTMLInputElement | null>;
  name: string;
  onNameChange: (value: string) => void;
  phone: string;
  onPhoneChange: (value: string) => void;
  document: string;
  onDocumentChange: (value: string) => void;
  creditLimitText: string;
  onCreditLimitTextChange: (value: string) => void;
  error: string | null;
  saving: boolean;
  onCancel: () => void;
  onSave: () => Promise<void>;
}

/**
 * Formulário inline para cadastrar um novo cliente diretamente dentro do modal de venda.
 */
export function SaleInlineCustomerForm({
  nameInputRef,
  name,
  onNameChange,
  phone,
  onPhoneChange,
  document,
  onDocumentChange,
  creditLimitText,
  onCreditLimitTextChange,
  error,
  saving,
  onCancel,
  onSave,
}: SaleInlineCustomerFormProps) {
  return (
    <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 sm:p-4 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-slate-900">Cadastrar novo cliente</span>
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[36px] px-2 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          Cancelar
        </button>
      </div>

      {error && (
        <div className="p-2.5 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-slate-700 mb-1">Nome completo *</label>
          <input
            ref={nameInputRef}
            type="text"
            maxLength={BLUEPRINT_LIMITS.CUSTOMER_NAME_MAX}
            value={name}
            onChange={(e) => onNameChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void onSave();
              }
            }}
            placeholder="Ex.: Maria Oliveira"
            className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Telefone / WhatsApp</label>
          <input
            type="tel"
            maxLength={BLUEPRINT_LIMITS.CUSTOMER_PHONE_MAX}
            value={phone}
            onChange={(e) => onPhoneChange(e.target.value)}
            placeholder="Ex.: (11) 99999-0000"
            className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">CPF / CNPJ</label>
          <input
            type="text"
            maxLength={BLUEPRINT_LIMITS.CUSTOMER_DOCUMENT_MAX}
            value={document}
            onChange={(e) => onDocumentChange(e.target.value)}
            placeholder="Opcional"
            className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Limite de crédito (R$)</label>
          <input
            type="text"
            inputMode="decimal"
            value={creditLimitText}
            onChange={(e) => onCreditLimitTextChange(e.target.value)}
            placeholder="Ex.: 500,00 (opcional)"
            className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
        <div className="flex items-end justify-end">
          <button
            type="button"
            disabled={saving}
            onClick={() => void onSave()}
            className="w-full sm:w-auto min-h-[44px] px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            {saving ? 'Salvando...' : 'Salvar e Selecionar'}
          </button>
        </div>
      </div>
    </div>
  );
}
