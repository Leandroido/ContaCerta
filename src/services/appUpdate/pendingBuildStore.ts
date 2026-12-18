type BuildUpdateListener = (buildId: string | null) => void;

let pendingBuildIdState: string | null = null;
let applyUpdateHandler: (() => Promise<void>) | null = null;
const updateListeners = new Set<BuildUpdateListener>();

function notifyPendingUpdateListeners(): void {
  for (const listener of updateListeners) {
    try {
      listener(pendingBuildIdState);
    } catch {
      // Ignora erro de listener isolado
    }
  }
}

/** Retorna o identificador da nova build pendente para atualização, se houver. */
export function getPendingBuildUpdate(): string | null {
  return pendingBuildIdState;
}

/** Atualiza o identificador da build pendente e notifica todos os inscritos. */
export function setPendingBuildUpdate(buildId: string | null): void {
  if (pendingBuildIdState === buildId) return;
  pendingBuildIdState = buildId;
  notifyPendingUpdateListeners();
}

/** Inscreve um listener para mudanças de disponibilidade de nova build e retorna função de cancelamento. */
export function subscribePendingBuildUpdate(listener: BuildUpdateListener): () => void {
  updateListeners.add(listener);
  return () => {
    updateListeners.delete(listener);
  };
}

/** Dispensa o aviso de atualização pendente na interface sem recarregar a página. */
export function dismissPendingBuildUpdate(): void {
  pendingBuildIdState = null;
  notifyPendingUpdateListeners();
}

/** Registra o manipulador responsável por aplicar a atualização pendente. */
export function setApplyUpdateHandler(handler: (() => Promise<void>) | null): void {
  applyUpdateHandler = handler;
}

/** Executa o manipulador registrado para aplicar a atualização de build pendente. */
export async function applyPendingBuildUpdate(): Promise<void> {
  if (applyUpdateHandler) {
    await applyUpdateHandler();
  }
}
