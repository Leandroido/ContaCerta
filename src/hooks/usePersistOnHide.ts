import { useCallback, useEffect, useRef } from 'react';

export interface UsePersistOnHideOptions {
  enabled?: boolean;
}

/**
 * Persiste o estado em `sessionStorage` apenas quando o evento `visibilitychange`
 * indica que o aplicativo/aba ficou oculto (`document.visibilityState === 'hidden'`),
 * restaurando automaticamente na montagem caso o navegador tenha recarregado o PWA.
 */
export function usePersistOnHide<T>(
  key: string,
  state: T,
  setState: (val: T) => void,
  options?: UsePersistOnHideOptions
): { clearPersisted: () => void } {
  const enabled = options?.enabled ?? true;
  const stateRef = useRef<T>(state);
  const setStateRef = useRef<(val: T) => void>(setState);

  stateRef.current = state;
  setStateRef.current = setState;

  const clearPersisted = useCallback(() => {
    if (typeof window === 'undefined') return;
    try {
      window.sessionStorage.removeItem(key);
    } catch {
      // Ignora indisponibilidade de sessionStorage
    }
  }, [key]);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    try {
      const raw = window.sessionStorage.getItem(key);
      if (raw === null) return;

      const parsed = JSON.parse(raw) as T;
      window.sessionStorage.removeItem(key);
      setStateRef.current(parsed);
    } catch {
      try {
        window.sessionStorage.removeItem(key);
      } catch {
        // Ignora indisponibilidade de sessionStorage
      }
    }
  }, [key, enabled]);

  useEffect(() => {
    if (!enabled || typeof document === 'undefined' || typeof window === 'undefined') return;

    function handleVisibilityChange() {
      if (document.visibilityState !== 'hidden') return;
      try {
        window.sessionStorage.setItem(key, JSON.stringify(stateRef.current));
      } catch {
        // Ignora erro de cota ou indisponibilidade de sessionStorage
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [key, enabled]);

  return { clearPersisted };
}
