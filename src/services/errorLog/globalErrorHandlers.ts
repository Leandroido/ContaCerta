import type { RecordErrorInput } from '@/src/services/errorLog/errorLogBuilders';

let handlersInstalled = false;

/**
 * Instala listeners globais (`window.error` e `unhandledrejection`) apenas uma vez,
 * encaminhando falhas não tratadas para o registrador de logs informado.
 */
export function installGlobalErrorHandlersWithRecorder(
  onRecord: (input: RecordErrorInput) => void
): void {
  if (handlersInstalled || typeof window === 'undefined') return;
  handlersInstalled = true;

  window.addEventListener('error', (event) => {
    const err = event.error instanceof Error ? event.error : null;
    const message = err?.message || event.message || 'Erro de execução não tratado';
    const location = event.filename
      ? `${event.filename}:${event.lineno ?? 0}:${event.colno ?? 0}`
      : '';
    const details = [location, err?.stack].filter(Boolean).join('\n');
    onRecord({ source: 'runtime', operation: 'window.error', message, details });
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    const message =
      reason instanceof Error
        ? reason.message
        : typeof reason === 'string'
          ? reason
          : 'Promessa rejeitada sem tratamento';
    const details = reason instanceof Error ? reason.stack ?? '' : '';
    onRecord({ source: 'promise', operation: 'unhandledrejection', message, details });
  });
}
