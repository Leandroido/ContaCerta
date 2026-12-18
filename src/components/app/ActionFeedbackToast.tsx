import { X } from 'lucide-react';

interface ActionFeedbackToastProps {
  feedback: { type: 'success' | 'error'; text: string } | null;
  onDismiss: () => void;
}

/** Toast flutuante para mensagens de erro ou sucesso do compartilhamento de dívidas. */
export function ActionFeedbackToast({ feedback, onDismiss }: ActionFeedbackToastProps) {
  if (!feedback) return null;

  return (
    <div className="no-print fixed bottom-20 left-4 right-4 sm:left-auto sm:right-6 sm:bottom-6 z-50 max-w-md">
      <div
        className={`p-3 text-sm rounded-lg border shadow-lg flex items-center justify-between gap-3 ${
          feedback.type === 'error'
            ? 'text-red-800 bg-red-50 border-red-200'
            : 'text-emerald-800 bg-emerald-50 border-emerald-200'
        }`}
      >
        <span>{feedback.text}</span>
        <button
          type="button"
          onClick={onDismiss}
          className="text-slate-500 hover:text-slate-800 p-1"
          aria-label="Fechar mensagem"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
