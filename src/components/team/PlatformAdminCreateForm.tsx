import React from 'react';
import { Plus } from 'lucide-react';
import { BLUEPRINT_LIMITS } from '@/src/utils/ledger';

interface PlatformAdminCreateFormProps {
  email: string;
  onEmailChange: (email: string) => void;
  label: string;
  onLabelChange: (label: string) => void;
  saving: boolean;
  onSubmit: (e: React.FormEvent) => Promise<void>;
}

/**
 * Formulário de inclusão de um novo administrador Master na plataforma.
 */
export function PlatformAdminCreateForm({
  email,
  onEmailChange,
  label,
  onLabelChange,
  saving,
  onSubmit,
}: PlatformAdminCreateFormProps) {
  return (
    <form onSubmit={onSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
      <input
        type="email"
        required
        maxLength={BLUEPRINT_LIMITS.EMAIL_MAX}
        value={email}
        onChange={(e) => onEmailChange(e.target.value)}
        placeholder="E-mail Google do administrador Master"
        className="sm:col-span-5 min-h-[42px] sm:min-h-0 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
      />
      <input
        type="text"
        maxLength={BLUEPRINT_LIMITS.PLATFORM_ADMIN_LABEL_MAX}
        value={label}
        onChange={(e) => onLabelChange(e.target.value)}
        placeholder="Nome ou observação (opcional)"
        className="sm:col-span-5 min-h-[42px] sm:min-h-0 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
      />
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
