import type { AppErrorLogEntry } from '@/src/types/ledger';
import {
  buildErrorLogEntry,
  getAppBuildId,
  shouldDeduplicateFingerprint,
  type CloudErrorWriter,
  type RecordErrorInput,
} from '@/src/services/errorLog/errorLogBuilders';
import { installGlobalErrorHandlersWithRecorder } from '@/src/services/errorLog/globalErrorHandlers';
import {
  appendLocalErrorLog,
  clearLocalErrorLogs,
  readLocalErrorLogs,
  subscribeLocalErrorLogs,
} from '@/src/services/errorLog/localErrorStorage';
import {
  extractWorkspaceIdFromPath,
  formatErrorLogReport,
  mergeErrorLogs,
} from '@/src/utils/errorReport';

export {
  clearLocalErrorLogs,
  extractWorkspaceIdFromPath,
  formatErrorLogReport,
  getAppBuildId,
  mergeErrorLogs,
  readLocalErrorLogs,
  subscribeLocalErrorLogs,
};
export type { CloudErrorWriter, RecordErrorInput };

const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

let activeWorkspaceIdContext: string | null = null;
let activeUserContext: { uid: string | null; email: string | null } = { uid: null, email: null };
let cloudWriter: CloudErrorWriter | null = null;

/** Atualiza o contexto de usuário e empresa usado nos próximos registros de erro. */
export function setErrorLogContext(ctx: {
  workspaceId?: string | null;
  uid?: string | null;
  email?: string | null;
}): void {
  if ('workspaceId' in ctx) activeWorkspaceIdContext = ctx.workspaceId ?? null;
  if ('uid' in ctx) activeUserContext = { ...activeUserContext, uid: ctx.uid ?? null };
  if ('email' in ctx) activeUserContext = { ...activeUserContext, email: ctx.email ?? null };
}

/** Registra o adaptador opcional que persiste logs na nuvem sem gerar loops recursivos. */
export function registerCloudErrorWriter(writer: CloudErrorWriter | null): void {
  cloudWriter = writer;
}

/** Registra um erro localmente e, quando elegível, envia uma cópia assíncrona para a nuvem. */
export function recordErrorLog(input: RecordErrorInput): AppErrorLogEntry | null {
  const now = Date.now();
  const entry = buildErrorLogEntry(
    input,
    { workspaceId: activeWorkspaceIdContext, uid: activeUserContext.uid, email: activeUserContext.email },
    now
  );
  const fingerprint = `${entry.source}|${entry.operation}|${entry.path}|${entry.message}`;
  if (shouldDeduplicateFingerprint(fingerprint, now)) return null;

  appendLocalErrorLog(entry);

  const isErrorLogPath = /(?:^|\/)errorLogs(?:\/|$)/.test(entry.path);
  if (
    !input.skipCloud &&
    !isErrorLogPath &&
    cloudWriter &&
    entry.workspaceId &&
    VALID_ID_RE.test(entry.workspaceId) &&
    entry.ownerId &&
    VALID_ID_RE.test(entry.ownerId)
  ) {
    try {
      void Promise.resolve(
        cloudWriter({ ...entry, workspaceId: entry.workspaceId })
      ).catch(() => {
        // Nunca propaga novo erro a partir da persistência de logs
      });
    } catch {
      // Ignora erro síncrono no escritor remoto
    }
  }

  return entry;
}

/** Instala os manipuladores globais de erro de janela e promessas não tratadas. */
export function installGlobalErrorHandlers(): void {
  installGlobalErrorHandlersWithRecorder((errInput) => {
    recordErrorLog(errInput);
  });
}
