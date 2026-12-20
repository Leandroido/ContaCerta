import { describe, expect, it, vi } from 'vitest';
import { installGlobalErrorHandlersWithRecorder } from './globalErrorHandlers';

describe('globalErrorHandlers', () => {
  it('encaminha window.error para o registrador de logs informado', () => {
    const onRecord = vi.fn();
    installGlobalErrorHandlersWithRecorder(onRecord);

    window.dispatchEvent(
      new ErrorEvent('error', {
        message: 'Falha global simulada',
        filename: 'app.tsx',
        lineno: 12,
        colno: 4,
      })
    );

    expect(onRecord).toHaveBeenCalledWith(
      expect.objectContaining({
        source: 'runtime',
        operation: 'window.error',
        message: 'Falha global simulada',
        details: expect.stringContaining('app.tsx:12:4'),
      })
    );

    // Chamar novamente não deve registrar segundo listener
    installGlobalErrorHandlersWithRecorder(vi.fn());

    const rejectionEvent = (reason: unknown) => {
      const ev = new Event('unhandledrejection') as Event & { reason: unknown };
      Object.defineProperty(ev, 'reason', { value: reason });
      return ev;
    };

    window.dispatchEvent(rejectionEvent(new Error('Falha assíncrona')));
    window.dispatchEvent(rejectionEvent('Motivo textual'));
    window.dispatchEvent(rejectionEvent({ code: 500 }));

    expect(onRecord).toHaveBeenCalledWith(
      expect.objectContaining({ source: 'promise', operation: 'unhandledrejection', message: 'Falha assíncrona' })
    );
    expect(onRecord).toHaveBeenCalledWith(
      expect.objectContaining({ source: 'promise', operation: 'unhandledrejection', message: 'Motivo textual' })
    );
    expect(onRecord).toHaveBeenCalledWith(
      expect.objectContaining({
        source: 'promise',
        operation: 'unhandledrejection',
        message: 'Promessa rejeitada sem tratamento',
      })
    );
    expect(onRecord).toHaveBeenCalledTimes(4);
  });
});
