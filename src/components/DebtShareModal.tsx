import React, { useEffect } from 'react';
import { Check, Copy, ExternalLink, MessageCircle, X } from 'lucide-react';
import type { SharePreviewState } from '@/src/hooks/useDebtReportShare';

interface DebtShareModalProps {
  shareModal: SharePreviewState | null;
  copiedImage: boolean;
  onClose: () => void;
  onCopyImage: () => Promise<void>;
}

/**
 * Modal de pré-visualização da imagem do extrato para copiar e enviar via WhatsApp.
 * Suporta fechamento via teclado (tecla Escape).
 */
export function DebtShareModal({
  shareModal,
  copiedImage,
  onClose,
  onCopyImage,
}: DebtShareModalProps) {
  useEffect(() => {
    if (!shareModal) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [shareModal, onClose]);

  if (!shareModal) return null;

  return (
    <div className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/50">
      <div className="bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl w-full max-w-xl p-5 sm:p-6 space-y-4 max-h-[92dvh] flex flex-col pb-safe">
        <div className="flex items-start justify-between gap-3 shrink-0">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Compartilhar Relatório no WhatsApp</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Imagem gerada para <span className="font-medium text-slate-700">{shareModal.customerName}</span>. Copie a imagem e cole na conversa do WhatsApp.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto border border-slate-200 rounded-lg bg-slate-50 p-2">
          <img
            src={shareModal.previewUrl}
            alt={`Relatório de ${shareModal.customerName}`}
            className="w-full h-auto rounded border border-slate-200 bg-white"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 shrink-0">
          <button
            type="button"
            onClick={() => void onCopyImage()}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors"
          >
            {copiedImage ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
            {copiedImage ? 'Imagem Copiada!' : 'Copiar Imagem'}
          </button>

          <a
            href={shareModal.waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors"
          >
            <MessageCircle className="w-4 h-4" />
            Abrir WhatsApp
            <ExternalLink className="w-3.5 h-3.5 opacity-80" />
          </a>
        </div>
      </div>
    </div>
  );
}
