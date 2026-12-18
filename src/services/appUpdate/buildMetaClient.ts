export const APPLIED_BUILD_KEY = 'contacerta_applied_build_id';
export const BUILD_CHECK_INTERVAL_MS = 60 * 1000;
export const VISIBILITY_THROTTLE_MS = 15 * 1000;
export const SW_ACTIVATION_TIMEOUT_MS = 3500;

/**
 * Busca o identificador da build publicada no servidor (`/build-meta.json`) sem usar cache.
 */
export async function fetchRemoteBuildId(): Promise<string | null> {
  if (typeof fetch === 'undefined') return null;
  try {
    const res = await fetch(`/build-meta.json?ts=${Date.now()}`, {
      cache: 'no-store',
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        Pragma: 'no-cache',
      },
    });
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json') && !contentType.includes('text/plain')) {
      return null;
    }
    const data = (await res.json()) as { buildId?: unknown };
    return typeof data?.buildId === 'string' && data.buildId.trim() ? data.buildId.trim() : null;
  } catch {
    return null;
  }
}

/**
 * Lê o último `buildId` marcado como aplicado nesta sessão do navegador.
 */
export function readAppliedBuildId(): string | null {
  try {
    return window.sessionStorage.getItem(APPLIED_BUILD_KEY);
  } catch {
    return null;
  }
}

/**
 * Persiste no `sessionStorage` o `buildId` que o usuário aprovou aplicar, evitando loops de aviso.
 */
export function saveAppliedBuildId(buildId: string): void {
  try {
    window.sessionStorage.setItem(APPLIED_BUILD_KEY, buildId);
  } catch {
    // Ignora falhas de sessionStorage em navegação privada ou ambiente restrito
  }
}
