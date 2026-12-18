/**
 * Persistência local (`localStorage`) da última empresa ativa selecionada por usuário.
 */
const ACTIVE_WS_KEY_PREFIX = 'contacerta_active_ws_';

/** Recupera o identificador da empresa ativa salva para o usuário. */
export function getSavedActiveWorkspaceId(uid: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(`${ACTIVE_WS_KEY_PREFIX}${uid}`);
  } catch {
    return null;
  }
}

/** Salva o identificador da empresa ativa para o usuário. */
export function saveActiveWorkspaceId(uid: string, workspaceId: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(`${ACTIVE_WS_KEY_PREFIX}${uid}`, workspaceId);
  } catch {
    // Ignora falhas de storage (ex.: modo privado)
  }
}

/** Remove o identificador da empresa ativa salva para o usuário. */
export function clearSavedActiveWorkspaceId(uid: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(`${ACTIVE_WS_KEY_PREFIX}${uid}`);
  } catch {
    // Ignora falhas de storage
  }
}
