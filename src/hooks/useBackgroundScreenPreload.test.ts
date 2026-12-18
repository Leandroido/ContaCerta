import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useBackgroundScreenPreload } from '@/src/hooks/useBackgroundScreenPreload';

describe('useBackgroundScreenPreload', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('não pré-carrega enquanto a tela inicial ainda está carregando e dispara em segundo plano após habilitar', () => {
    const loaderA = vi.fn().mockResolvedValue({});
    const loaderB = vi.fn().mockRejectedValue(new Error('network blip'));
    const onBackgroundReady = vi.fn();

    const originalRequestIdle = window.requestIdleCallback;
    const originalCancelIdle = window.cancelIdleCallback;
    // Garante caminho determinístico via setTimeout no teste
    Object.defineProperty(window, 'requestIdleCallback', {
      value: undefined,
      configurable: true,
      writable: true,
    });

    try {
      const { rerender } = renderHook(
        ({ enabled, contextKey }: { enabled: boolean; contextKey: string | null }) =>
          useBackgroundScreenPreload({
            enabled,
            contextKey,
            loaders: [loaderA, loaderB],
            onBackgroundReady,
          }),
        { initialProps: { enabled: false, contextKey: 'ws_1' } }
      );

      vi.advanceTimersByTime(500);
      expect(loaderA).not.toHaveBeenCalled();
      expect(onBackgroundReady).not.toHaveBeenCalled();

      rerender({ enabled: true, contextKey: 'ws_1' });
      vi.advanceTimersByTime(150);

      expect(loaderA).toHaveBeenCalledTimes(1);
      expect(loaderB).toHaveBeenCalledTimes(1);
      expect(onBackgroundReady).toHaveBeenCalledTimes(1);

      // Troca de empresa executa o aquecimento de dados da nova empresa sem recarregar chunks JS já importados
      rerender({ enabled: true, contextKey: 'ws_2' });
      vi.advanceTimersByTime(150);

      expect(loaderA).toHaveBeenCalledTimes(1);
      expect(loaderB).toHaveBeenCalledTimes(1);
      expect(onBackgroundReady).toHaveBeenCalledTimes(2);
    } finally {
      Object.defineProperty(window, 'requestIdleCallback', {
        value: originalRequestIdle,
        configurable: true,
        writable: true,
      });
      Object.defineProperty(window, 'cancelIdleCallback', {
        value: originalCancelIdle,
        configurable: true,
        writable: true,
      });
    }
  });

  it('utiliza requestIdleCallback quando disponível e cancela ao desmontar antes da execução', () => {
    const loader = vi.fn().mockResolvedValue({});
    const onBackgroundReady = vi.fn();
    const requestIdleMock = vi.fn((_cb: IdleRequestCallback) => 42);
    const cancelSpy = vi.fn();

    const originalRequestIdle = window.requestIdleCallback;
    const originalCancelIdle = window.cancelIdleCallback;

    Object.defineProperty(window, 'requestIdleCallback', {
      value: requestIdleMock,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(window, 'cancelIdleCallback', {
      value: cancelSpy,
      configurable: true,
      writable: true,
    });

    try {
      const { unmount } = renderHook(() =>
        useBackgroundScreenPreload({
          enabled: true,
          contextKey: 'ws_1',
          loaders: [loader],
          onBackgroundReady,
        })
      );

      unmount();
      expect(cancelSpy).toHaveBeenCalledWith(42);

      // Caso o callback ainda seja chamado após unmount, nada deve rodar
      const capturedCb = requestIdleMock.mock.calls[0]?.[0];
      capturedCb?.({ didTimeout: false, timeRemaining: () => 50 });
      expect(loader).not.toHaveBeenCalled();
      expect(onBackgroundReady).not.toHaveBeenCalled();
    } finally {
      Object.defineProperty(window, 'requestIdleCallback', {
        value: originalRequestIdle,
        configurable: true,
        writable: true,
      });
      Object.defineProperty(window, 'cancelIdleCallback', {
        value: originalCancelIdle,
        configurable: true,
        writable: true,
      });
    }
  });
});
