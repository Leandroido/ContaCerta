import React from 'react';
import { Plus } from 'lucide-react';
import { BLUEPRINT_LIMITS } from '@/src/utils/ledger';

interface PaymentMethodCreateFormProps {
  label: string;
  onLabelChange: (v: string) => void;
  code: string;
  onCodeChange: (v: string) => void;
  active: boolean;
  onActiveChange: (v: boolean) => void;
  saving: boolean;
  onSubmit: (e: React.FormEvent) => Promise<void>;
}

/**
 * Formulário compacto para criação de uma nova forma de pagamento da empresa.
 */
export function PaymentMethodCreateForm({
  label,
  onLabelChange,
  code,
  onCodeChange,
  active,
  onActiveChange,
  saving,
  onSubmit,
}: PaymentMethodCreateFormProps) {
  return (
    <form onSubmit={onSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
      <input
        type="text"
        required
        maxLength={BLUEPRINT_LIMITS.PAYMENT_METHOD_LABEL_MAX}
        value={label}
        onChange={(e) => onLabelChange(e.target.value)}
        placeholder="Nome exibido (ex.: Cartão de Débito)"
        className="sm:col-span-5 min-h-[42px] sm:min-h-0 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
      />
      <input
        type="text"
        maxLength={BLUEPRINT_LIMITS.PAYMENT_METHOD_CODE_MAX}
        value={code}
        onChange={(e) => onCodeChange(e.target.value)}
        placeholder="Código (auto se vazio)"
        className="sm:col-span-3 min-h-[42px] sm:min-h-0 px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
      />
      <label className="sm:col-span-2 flex items-center gap-2 text-xs text-slate-700 cursor-pointer px-1">
        <input
          type="checkbox"
          checked={active}
          onChange={(e) => onActiveChange(e.target.checked)}
          className="w-4 h-4 rounded border-slate-300 text-slate-900"
        />
        Ativa
      </label>
      <button
        type="submit"
        disabled={saving}
        className="sm:col-span-2 min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-60 whitespace-nowrap"
      >
        <Plus className="w-3.5 h-3.5 shrink-0" />
        Adicionar
      </button>
    </form>
  );
}
