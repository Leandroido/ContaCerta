import type { AppErrorLogEntry } from '@/src/types/ledger';

const LOCAL_STORAGE_KEY = 'contacerta_error_logs_v1';
const MAX_LOCAL_LOGS = 80;
const listeners = new Set<() => void>();

/** Notifica todos os inscritos de alterações na lista local de logs de erro. */
export function notifyLocalErrorListeners(): void {
  for (const listener of listeners) {
    try {
      listener();
    } catch {
      // Ignora falha de listener isolado
    }
  }
}

/** Lê e ordena do mais recente para o mais antigo os logs armazenados no `localStorage`. */
export function readLocalErrorLogs(): AppErrorLogEntry[] {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is AppErrorLogEntry =>
          Boolean(item && typeof item === 'object' && typeof item.id === 'string')
      )
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch {
    return [];
  }
}

/** Grava a coleção de logs locais respeitando o limite máximo de retenção. */
export function writeLocalErrorLogs(entries: AppErrorLogEntry[]): void {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(entries.slice(0, MAX_LOCAL_LOGS)));
  } catch {
    // Ignora falhas de cota do navegador
  }
}

/** Adiciona um novo registro no topo do histórico local e notifica os ouvintes. */
export function appendLocalErrorLog(entry: AppErrorLogEntry): void {
  const next = [entry, ...readLocalErrorLogs()].slice(0, MAX_LOCAL_LOGS);
  writeLocalErrorLogs(next);
  notifyLocalErrorListeners();
}

/** Inscreve um ouvinte para atualizações do histórico local e retorna função de descadastro. */
export function subscribeLocalErrorLogs(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Remove todo o histórico local de erros e notifica os inscritos. */
export function clearLocalErrorLogs(): void {
  if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
    try {
      window.localStorage.removeItem(LOCAL_STORAGE_KEY);
    } catch {
      // Ignora falhas de storage
    }
  }
  notifyLocalErrorListeners();
}
