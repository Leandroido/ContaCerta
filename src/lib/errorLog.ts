import type { AppErrorLogEntry, AppErrorSource } from '@/src/types/ledger';

declare const __APP_BUILD_ID__: string | undefined;

const LOCAL_STORAGE_KEY = 'contacerta_error_logs_v1';
const MAX_LOCAL_LOGS = 80;
const DEDUPE_WINDOW_MS = 2000;
const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

export type CloudErrorWriter = (entry: {
  id: string;
  workspaceId: string;
  ownerId: string;
  userEmail: string;
  source: AppErrorSource;
  operation: string;
  path: string;
  message: string;
  details: string;
  buildId: string;
}) => Promise<void> | void;

let activeWorkspaceIdContext: string | null = null;
let activeUserContext: { uid: string | null; email: string | null } = { uid: null, email: null };
let cloudWriter: CloudErrorWriter | null = null;
let handlersInstalled = false;

const listeners = new Set<() => void>();
const recentFingerprints = new Map<string, number>();

export function getAppBuildId(): string {
  try {
    return typeof __APP_BUILD_ID__ === 'string' && __APP_BUILD_ID__.trim() ? __APP_BUILD_ID__ : 'dev';
  } catch {
    return 'dev';
  }
}

export function setErrorLogContext(ctx: {
  workspaceId?: string | null;
  uid?: string | null;
  email?: string | null;
}): void {
  if ('workspaceId' in ctx) {
    activeWorkspaceIdContext = ctx.workspaceId ?? null;
  }
  if ('uid' in ctx) {
    activeUserContext = { ...activeUserContext, uid: ctx.uid ?? null };
  }
  if ('email' in ctx) {
    activeUserContext = { ...activeUserContext, email: ctx.email ?? null };
  }
}

export function registerCloudErrorWriter(writer: CloudErrorWriter | null): void {
  cloudWriter = writer;
}

function generateLogId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/[^a-zA-Z0-9_-]/g, '');
  }
  return `err_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function extractWorkspaceIdFromPath(path: string | null | undefined): string | null {
  if (!path) return null;
  const match = /^workspaces\/([a-zA-Z0-9_-]{1,128})(?:\/|$)/.exec(path.trim());
  return match ? match[1] : null;
}

function sanitizeText(value: unknown, maxLen: number): string {
  const str = typeof value === 'string' ? value : value == null ? '' : String(value);
  return str.trim().slice(0, maxLen);
}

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
      .filter((item): item is AppErrorLogEntry => Boolean(item && typeof item === 'object' && typeof item.id === 'string'))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch {
    return [];
  }
}

function writeLocalErrorLogs(entries: AppErrorLogEntry[]): void {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(entries.slice(0, MAX_LOCAL_LOGS)));
  } catch {
    // Ignore storage quota errors
  }
}

function notifyListeners(): void {
  for (const listener of listeners) {
    try {
      listener();
    } catch {
      // Ignore subscriber errors
    }
  }
}

export function subscribeLocalErrorLogs(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function clearLocalErrorLogs(): void {
  if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
    try {
      window.localStorage.removeItem(LOCAL_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }
  notifyListeners();
}

export interface RecordErrorInput {
  source: AppErrorSource;
  operation?: string;
  path?: string | null;
  message: string;
  details?: string;
  workspaceId?: string | null;
  ownerId?: string | null;
  userEmail?: string | null;
  skipCloud?: boolean;
}

export function recordErrorLog(input: RecordErrorInput): AppErrorLogEntry | null {
  const cleanMessage = sanitizeText(input.message, 600) || 'Erro inesperado no aplicativo';
  const cleanSource = (sanitizeText(input.source, 60) || 'runtime') as AppErrorSource;
  const cleanOperation = sanitizeText(input.operation ?? '', 40);
  const cleanPath = sanitizeText(input.path ?? '', 240);
  const cleanDetails = sanitizeText(input.details ?? '', 2000);
  const resolvedWorkspaceId =
    input.workspaceId ?? extractWorkspaceIdFromPath(cleanPath) ?? activeWorkspaceIdContext ?? null;
  const resolvedOwnerId = sanitizeText(input.ownerId ?? activeUserContext.uid ?? '', 128);
  const resolvedEmail = sanitizeText(input.userEmail ?? activeUserContext.email ?? '', 160);
  const buildId = sanitizeText(getAppBuildId(), 64);

  const now = Date.now();
  const fingerprint = `${cleanSource}|${cleanOperation}|${cleanPath}|${cleanMessage}`;
  const lastSeen = recentFingerprints.get(fingerprint);
  if (lastSeen !== undefined && now - lastSeen < DEDUPE_WINDOW_MS) {
    return null;
  }
  recentFingerprints.set(fingerprint, now);
  if (recentFingerprints.size > 100) {
    for (const [key, ts] of recentFingerprints.entries()) {
      if (now - ts > DEDUPE_WINDOW_MS * 5) {
        recentFingerprints.delete(key);
      }
    }
  }

  const entry: AppErrorLogEntry = {
    id: generateLogId(),
    workspaceId: resolvedWorkspaceId,
    ownerId: resolvedOwnerId,
    userEmail: resolvedEmail,
    source: cleanSource,
    operation: cleanOperation,
    path: cleanPath,
    message: cleanMessage,
    details: cleanDetails,
    buildId,
    createdAtMs: now,
    origin: 'local',
  };

  const current = readLocalErrorLogs();
  const next = [entry, ...current].slice(0, MAX_LOCAL_LOGS);
  writeLocalErrorLogs(next);
  notifyListeners();

  // Best-effort cloud persistence without blocking or risking recursive error loops
  const isErrorLogPath = /(?:^|\/)errorLogs(?:\/|$)/.test(cleanPath);
  if (
    !input.skipCloud &&
    !isErrorLogPath &&
    cloudWriter &&
    resolvedWorkspaceId &&
    VALID_ID_RE.test(resolvedWorkspaceId) &&
    resolvedOwnerId &&
    VALID_ID_RE.test(resolvedOwnerId)
  ) {
    try {
      void Promise.resolve(
        cloudWriter({
          id: entry.id,
          workspaceId: resolvedWorkspaceId,
          ownerId: resolvedOwnerId,
          userEmail: resolvedEmail,
          source: cleanSource,
          operation: cleanOperation,
          path: cleanPath,
          message: cleanMessage,
          details: cleanDetails,
          buildId,
        })
      ).catch(() => {
        // Never emit another error from log persistence
      });
    } catch {
      // Ignore
    }
  }

  return entry;
}

export function mergeErrorLogs(
  cloudLogs: AppErrorLogEntry[],
  localLogs: AppErrorLogEntry[],
  activeWorkspaceId: string | null
): AppErrorLogEntry[] {
  const byId = new Map<string, AppErrorLogEntry>();
  for (const entry of cloudLogs) {
    byId.set(entry.id, entry);
  }
  for (const entry of localLogs) {
    if (activeWorkspaceId && entry.workspaceId && entry.workspaceId !== activeWorkspaceId) {
      continue;
    }
    if (!byId.has(entry.id)) {
      byId.set(entry.id, entry);
    }
  }
  return Array.from(byId.values()).sort((a, b) => b.createdAtMs - a.createdAtMs);
}

export function formatErrorLogReport(entries: AppErrorLogEntry[], workspaceName?: string): string {
  const header = `ContaCerta — Log de Erros (${workspaceName || 'Geral'}) · Gerado em ${new Date().toLocaleString('pt-BR')}`;
  if (entries.length === 0) {
    return `${header}\n\nNenhum erro registrado.`;
  }
  const blocks = entries.map((entry, idx) => {
    const dt = new Date(entry.createdAtMs).toLocaleString('pt-BR');
    const lines = [
      `[${idx + 1}] ${dt} | Origem: ${entry.source}${entry.operation ? ` (${entry.operation})` : ''} | Build: ${entry.buildId || 'dev'}`,
      `Usuário: ${entry.userEmail || entry.ownerId || 'não identificado'}`,
    ];
    if (entry.path) lines.push(`Caminho: ${entry.path}`);
    lines.push(`Mensagem: ${entry.message}`);
    if (entry.details) lines.push(`Detalhes: ${entry.details}`);
    return lines.join('\n');
  });
  return `${header}\n\n${blocks.join('\n\n---\n\n')}`;
}

export function installGlobalErrorHandlers(): void {
  if (handlersInstalled || typeof window === 'undefined') return;
  handlersInstalled = true;

  window.addEventListener('error', (event) => {
    const err = event.error instanceof Error ? event.error : null;
    const message = err?.message || event.message || 'Erro de execução não tratado';
    const location = event.filename
      ? `${event.filename}:${event.lineno ?? 0}:${event.colno ?? 0}`
      : '';
    const details = [location, err?.stack].filter(Boolean).join('\n');
    recordErrorLog({
      source: 'runtime',
      operation: 'window.error',
      message,
      details,
    });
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
    recordErrorLog({
      source: 'promise',
      operation: 'unhandledrejection',
      message,
      details,
    });
  });
}
