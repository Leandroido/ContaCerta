import {
  DATA_URL_IMAGE_PREFIX,
  getCompanyInitials,
  isValidLogoDataUrl,
  MAX_CLOUD_LOGO_SAFE_LENGTH,
} from '@/src/utils/logoValidation';

const LOGO_STORAGE_PREFIX = 'contacerta_ws_logo_';

export { getCompanyInitials, isValidLogoDataUrl };

export function getWorkspaceLogo(workspaceId: string | null | undefined): string | null {
  if (!workspaceId || typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(`${LOGO_STORAGE_PREFIX}${workspaceId}`);
  } catch {
    return null;
  }
}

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

export async function resizeLogoFileToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Selecione um arquivo de imagem válido (PNG, JPG, WebP ou SVG).');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('A imagem do logo deve ter no máximo 5 MB.');
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo selecionado.'));
    reader.onload = () => {
      const rawUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawUrl) {
        reject(new Error('Arquivo de imagem vazio.'));
        return;
      }

      if (file.type === 'image/svg+xml' && rawUrl.length <= MAX_CLOUD_LOGO_SAFE_LENGTH) {
        resolve(rawUrl);
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagem não suportado pelo navegador.'));
      img.onload = () => {
        const maxWidth = 320;
        const maxHeight = 120;
        const ratio = Math.min(maxWidth / img.width, maxHeight / img.height, 1);
        const targetW = Math.max(1, Math.round(img.width * ratio));
        const targetH = Math.max(1, Math.round(img.height * ratio));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          if (isValidLogoDataUrl(rawUrl)) {
            resolve(rawUrl);
          } else {
            reject(new Error('Não foi possível processar a imagem no navegador.'));
          }
          return;
        }

        ctx.drawImage(img, 0, 0, targetW, targetH);
        const pngDataUrl = canvas.toDataURL('image/png');
        if (pngDataUrl.length <= MAX_CLOUD_LOGO_SAFE_LENGTH) {
          resolve(pngDataUrl);
          return;
        }

        const opaqueCanvas = document.createElement('canvas');
        opaqueCanvas.width = targetW;
        opaqueCanvas.height = targetH;
        const opaqueCtx = opaqueCanvas.getContext('2d');
        if (opaqueCtx) {
          opaqueCtx.fillStyle = '#ffffff';
          opaqueCtx.fillRect(0, 0, targetW, targetH);
          opaqueCtx.drawImage(img, 0, 0, targetW, targetH);

          for (const mime of ['image/webp', 'image/jpeg'] as const) {
            for (const quality of [0.86, 0.72, 0.56, 0.42]) {
              const compressed = opaqueCanvas.toDataURL(mime, quality);
              if (compressed.length <= MAX_CLOUD_LOGO_SAFE_LENGTH && DATA_URL_IMAGE_PREFIX.test(compressed)) {
                resolve(compressed);
                return;
              }
            }
          }
        }

        reject(new Error('A imagem do logo ficou grande demais para salvar na nuvem. Tente um arquivo menor.'));
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}
