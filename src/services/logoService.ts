/**
 * Serviço de cache local e preparação de logotipo da empresa.
 */
import { processLogoFileToDataUrl } from '@/src/utils/logoImageProcessor';
import { getCompanyInitials, isValidLogoDataUrl } from '@/src/utils/logoValidation';

const LOGO_STORAGE_PREFIX = 'contacerta_ws_logo_';

export { getCompanyInitials, isValidLogoDataUrl };

/** Recupera o logotipo em cache local da empresa informada. */
export function getWorkspaceLogo(workspaceId: string | null | undefined): string | null {
  if (!workspaceId || typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(`${LOGO_STORAGE_PREFIX}${workspaceId}`);
  } catch {
    return null;
  }
}

/** Salva ou remove o logotipo da empresa no cache local do navegador. */
export function saveWorkspaceLogo(workspaceId: string | null | undefined, dataUrl: string | null): void {
  if (!workspaceId || typeof window === 'undefined') return;
  try {
    const key = `${LOGO_STORAGE_PREFIX}${workspaceId}`;
    if (dataUrl) {
      localStorage.setItem(key, dataUrl);
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage quota errors cleanly
  }
}

/** Redimensiona e comprime um arquivo de imagem selecionado para Data URL. */
export async function resizeLogoFileToDataUrl(file: File): Promise<string> {
  return processLogoFileToDataUrl(file);
}
