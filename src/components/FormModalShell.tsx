import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface FormModalShellProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  subtitleClassName?: string;
  maxWidthClassName?: string;
  bodyClassName?: string;
  onCancel: () => void;
  cancelDisabled?: boolean;
  children: React.ReactNode;
}

/**
 * Estrutura padrão de modais de cadastro e edição com cabeçalho fixo,
 * botão "Cancelar" sempre visível no topo à direita e área de conteúdo rolável.
 * Suporta fechamento via teclado (tecla Escape).
 */
export function FormModalShell({
  title,
  subtitle,
  subtitleClassName = 'text-xs text-slate-500 mt-0.5',
  maxWidthClassName = 'max-w-lg',
  bodyClassName = 'flex-1 overflow-y-auto p-5 sm:p-6 space-y-4 sm:space-y-5 pb-safe',
  onCancel,
  cancelDisabled = false,
  children,
}: FormModalShellProps) {
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !cancelDisabled) {
        onCancel();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onCancel, cancelDisabled]);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/50">
      <div
        role="dialog"
        aria-modal="true"
        className={`bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl w-full ${maxWidthClassName} max-h-[92dvh] flex flex-col overflow-hidden`}
      >
        <div className="shrink-0 sticky top-0 z-20 bg-white border-b border-slate-200 px-5 py-3.5 sm:px-6 sm:py-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
            {subtitle && <p className={subtitleClassName}>{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={cancelDisabled}
            aria-label="Cancelar"
            title="Cancelar"
            className="min-h-[40px] min-w-[40px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center text-slate-500 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors shrink-0 disabled:opacity-60"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className={bodyClassName}>{children}</div>
      </div>
    </div>
  );
}
