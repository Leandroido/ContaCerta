/**
 * Utilitário de leitura, redimensionamento e compressão de logos em canvas.
 */
import { DATA_URL_IMAGE_PREFIX, isValidLogoDataUrl, MAX_CLOUD_LOGO_SAFE_LENGTH } from '@/src/utils/logoValidation';

const MAX_LOGO_FILE_BYTES = 5 * 1024 * 1024;
const DEFAULT_MAX_WIDTH = 320;
const DEFAULT_MAX_HEIGHT = 120;

/** Calcula dimensões proporcionais dentro do limite de largura e altura. */
export function calculateLogoDimensions(
  width: number,
  height: number,
  maxWidth = DEFAULT_MAX_WIDTH,
  maxHeight = DEFAULT_MAX_HEIGHT
): { width: number; height: number } {
  const ratio = Math.min(maxWidth / width, maxHeight / height, 1);
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  };
}

/** Comprime um elemento de imagem carregado para Data URL compatível com a nuvem. */
export function compressImageToLogoDataUrl(img: HTMLImageElement, rawUrl: string): string {
  const { width, height } = calculateLogoDimensions(img.width, img.height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    if (isValidLogoDataUrl(rawUrl)) return rawUrl;
    throw new Error('Não foi possível processar a imagem no navegador.');
  }

  ctx.drawImage(img, 0, 0, width, height);
  const pngDataUrl = canvas.toDataURL('image/png');
  if (pngDataUrl.length <= MAX_CLOUD_LOGO_SAFE_LENGTH) return pngDataUrl;

  const opaqueCanvas = document.createElement('canvas');
  opaqueCanvas.width = width;
  opaqueCanvas.height = height;
  const opaqueCtx = opaqueCanvas.getContext('2d');

  if (opaqueCtx) {
    opaqueCtx.fillStyle = '#ffffff';
    opaqueCtx.fillRect(0, 0, width, height);
    opaqueCtx.drawImage(img, 0, 0, width, height);

    for (const mime of ['image/webp', 'image/jpeg'] as const) {
      for (const quality of [0.86, 0.72, 0.56, 0.42]) {
        const compressed = opaqueCanvas.toDataURL(mime, quality);
        if (compressed.length <= MAX_CLOUD_LOGO_SAFE_LENGTH && DATA_URL_IMAGE_PREFIX.test(compressed)) {
          return compressed;
        }
      }
    }
  }

  throw new Error('A imagem do logo ficou grande demais para salvar na nuvem. Tente um arquivo menor.');
}

/** Lê, valida e converte um arquivo de imagem para Data URL otimizado. */
export async function processLogoFileToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Selecione um arquivo de imagem válido (PNG, JPG, WebP ou SVG).');
  }
  if (file.size > MAX_LOGO_FILE_BYTES) {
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
        try {
          resolve(compressImageToLogoDataUrl(img, rawUrl));
        } catch (error) {
          reject(error instanceof Error ? error : new Error('Não foi possível processar a imagem no navegador.'));
        }
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}
