import type { AppErrorLogEntry, AppErrorSource } from '@/src/types/ledger';
import { extractWorkspaceIdFromPath } from '@/src/utils/errorReport';

declare const __APP_BUILD_ID__: string | undefined;

const DEDUPE_WINDOW_MS = 2000;
const recentFingerprints = new Map<string, number>();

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

/** Retorna o identificador da build embutido no bundle ou `'dev'`. */
export function getAppBuildId(): string {
  try {
    return typeof __APP_BUILD_ID__ === 'string' && __APP_BUILD_ID__.trim() ? __APP_BUILD_ID__ : 'dev';
  } catch {
    return 'dev';
  }
}

export function generateLogId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/[^a-zA-Z0-9_-]/g, '');
  }
  return `err_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function sanitizeLogText(value: unknown, maxLen: number): string {
  const str = typeof value === 'string' ? value : value == null ? '' : String(value);
  return str.trim().slice(0, maxLen);
}

/** Evita registrar tempestade de erros idênticos dentro da janela de deduplicação. */
export function shouldDeduplicateFingerprint(fingerprint: string, now: number): boolean {
  const lastSeen = recentFingerprints.get(fingerprint);
  if (lastSeen !== undefined && now - lastSeen < DEDUPE_WINDOW_MS) {
    return true;
  }
  recentFingerprints.set(fingerprint, now);
  if (recentFingerprints.size > 100) {
    for (const [key, ts] of recentFingerprints.entries()) {
      if (now - ts > DEDUPE_WINDOW_MS * 5) {
        recentFingerprints.delete(key);
      }
    }
  }
  return false;
}

/** Normaliza e constrói uma entrada estruturada de log de erro pronta para armazenamento. */
export function buildErrorLogEntry(
  input: RecordErrorInput,
  ctx: { workspaceId: string | null; uid: string | null; email: string | null },
  now = Date.now()
): AppErrorLogEntry {
  const cleanPath = sanitizeLogText(input.path ?? '', 240);
  return {
    id: generateLogId(),
    workspaceId: input.workspaceId ?? extractWorkspaceIdFromPath(cleanPath) ?? ctx.workspaceId ?? null,
    ownerId: sanitizeLogText(input.ownerId ?? ctx.uid ?? '', 128),
    userEmail: sanitizeLogText(input.userEmail ?? ctx.email ?? '', 160),
    source: (sanitizeLogText(input.source, 60) || 'runtime') as AppErrorSource,
    operation: sanitizeLogText(input.operation ?? '', 40),
    path: cleanPath,
    message: sanitizeLogText(input.message, 600) || 'Erro inesperado no aplicativo',
    details: sanitizeLogText(input.details ?? '', 2000),
    buildId: sanitizeLogText(getAppBuildId(), 64),
    createdAtMs: now,
    origin: 'local',
  };
}
