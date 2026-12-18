/**
 * Utilitário puro para normalizar endereços locais de loopback (`127.0.0.1` / `::1`)
 * para `localhost`, garantindo compatibilidade padrão com domínios autorizados do Firebase Auth.
 */

export interface OriginLocationParts {
  protocol: string;
  hostname: string;
  port: string;
  pathname: string;
  search: string;
  hash: string;
}

const LOOPBACK_IP_HOSTNAMES = new Set(['127.0.0.1', '::1', '[::1]']);

/**
 * Retorna a URL equivalente usando `localhost` quando o acesso local ocorre por IP de loopback;
 * caso contrário retorna `null`.
 */
export function getLoopbackLocalhostRedirectUrl(location: OriginLocationParts): string | null {
  if (!LOOPBACK_IP_HOSTNAMES.has(location.hostname)) {
    return null;
  }
  const portSuffix = location.port ? `:${location.port}` : '';
  return `${location.protocol}//localhost${portSuffix}${location.pathname}${location.search}${location.hash}`;
}
