/**
 * Hook para pré-carregar módulos de telas secundárias e dados complementares
 * em segundo plano, após o carregamento da tela inicial, usando tempo ocioso do navegador.
 */
import { useEffect, useRef } from 'react';

export interface UseBackgroundScreenPreloadOptions {
  /** Ativa o pré-carregamento apenas depois que a tela inicial terminou de carregar. */
  enabled: boolean;
  /** Chave de contexto (ex.: ID da empresa ativa) para reexecutar o callback de dados quando mudar. */
  contextKey?: string | null;
  /** Funções `import()` das telas e modais que devem ser aquecidos em segundo plano. */
  loaders: ReadonlyArray<() => Promise<unknown>>;
  /** Callback opcional executado em segundo plano para liberar assinaturas secundárias de dados. */
  onBackgroundReady?: () => void;
}

/**
 * Agenda o pré-carregamento das telas secundárias em `requestIdleCallback` (com fallback para `setTimeout`),
 * evitando disputar banda ou CPU durante a renderização inicial.
 */
export function useBackgroundScreenPreload({
  enabled,
  contextKey = null,
  loaders,
  onBackgroundReady,
}: UseBackgroundScreenPreloadOptions): void {
  const preloadedChunksRef = useRef(false);
  const completedContextKeysRef = useRef<Set<string>>(new Set());
  const loadersRef = useRef(loaders);
  loadersRef.current = loaders;
  const onBackgroundReadyRef = useRef(onBackgroundReady);
  onBackgroundReadyRef.current = onBackgroundReady;

  useEffect(() => {
    if (!enabled) return;

    const contextAlreadyWarmed = contextKey !== null && completedContextKeysRef.current.has(contextKey);
    if (preloadedChunksRef.current && contextAlreadyWarmed) {
      return;
    }

    let cancelled = false;

    const runPreload = () => {
      if (cancelled) return;

      if (!preloadedChunksRef.current) {
        preloadedChunksRef.current = true;
        void Promise.allSettled(loadersRef.current.map((load) => load().catch(() => undefined)));
      }

      if (contextKey !== null) {
        completedContextKeysRef.current.add(contextKey);
      }
      onBackgroundReadyRef.current?.();
    };

    if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
      const idleId = window.requestIdleCallback(runPreload, { timeout: 1500 });
      return () => {
        cancelled = true;
        window.cancelIdleCallback(idleId);
      };
    }

    const timerId = window.setTimeout(runPreload, 150);
    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }, [enabled, contextKey]);
}
