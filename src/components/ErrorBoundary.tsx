import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { recordErrorLog } from '@/src/services/errorLogService';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let message = 'Ocorreu um erro inesperado ao processar os dados.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string; path?: string };
      if (parsed && parsed.error) {
        message = `Falha na operação (${parsed.operationType ?? 'dados'} em ${parsed.path ?? 'servidor'}): ${parsed.error}`;
      }
    } catch {
      if (error.message) {
        message = error.message;
      }
    }
    return { hasError: true, message };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    let isFirestorePayload = false;
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string };
      isFirestorePayload = Boolean(parsed && parsed.error && parsed.operationType);
    } catch {
      isFirestorePayload = false;
    }
    if (!isFirestorePayload) {
      recordErrorLog({
        source: 'boundary',
        operation: 'render',
        message: error.message || 'Erro inesperado ao renderizar o aplicativo',
        details: [error.stack, errorInfo.componentStack].filter(Boolean).join('\n'),
      });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-3 text-red-700">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h1 className="text-lg font-semibold text-slate-900">Erro ao carregar o sistema</h1>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Recarregar aplicativo
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
