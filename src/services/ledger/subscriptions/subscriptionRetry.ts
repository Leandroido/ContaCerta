/**
 * Política de retentativa controlada para erros recuperáveis (`permission-denied` transitório
 * durante propagação de claims e falhas momentâneas de rede) em listeners do Firestore.
 */
export interface SubscriptionRetryState {
  retriedPermission: boolean;
  retriedTransient: boolean;
  retryTimeoutId: number | null;
}

const TRANSIENT_CODES = new Set(['unavailable', 'aborted', 'deadline-exceeded']);

/** Extrai o código textual de um erro lançado pelo SDK do Firestore. */
export function extractFirestoreErrorCode(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    return String((err as { code?: unknown }).code);
  }
  return '';
}

/** Cria o estado inicial de controle de retentativas por assinatura. */
export function createSubscriptionRetryState(): SubscriptionRetryState {
  return {
    retriedPermission: false,
    retriedTransient: false,
    retryTimeoutId: null,
  };
}

/** Cancela qualquer agendamento de retentativa pendente para a assinatura. */
export function clearScheduledRetry(state: SubscriptionRetryState): void {
  if (state.retryTimeoutId !== null) {
    window.clearTimeout(state.retryTimeoutId);
    state.retryTimeoutId = null;
  }
}

/**
 * Avalia se o erro é elegível para retentativa única automática.
 * Retorna `true` quando um novo timer de reconexão foi agendado.
 */
export function tryScheduleSubscriptionRetry(
  state: SubscriptionRetryState,
  err: unknown,
  onClearSubs: () => void,
  onRetry: () => void
): boolean {
  const code = extractFirestoreErrorCode(err);

  if (code === 'permission-denied' && !state.retriedPermission) {
    state.retriedPermission = true;
    onClearSubs();
    state.retryTimeoutId = window.setTimeout(() => {
      state.retryTimeoutId = null;
      onRetry();
    }, 1800);
    return true;
  }

  if (TRANSIENT_CODES.has(code) && !state.retriedTransient) {
    state.retriedTransient = true;
    onClearSubs();
    state.retryTimeoutId = window.setTimeout(() => {
      state.retryTimeoutId = null;
      onRetry();
    }, 2000);
    return true;
  }

  return false;
}
