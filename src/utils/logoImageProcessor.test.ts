import { afterEach, describe, expect, it, vi } from 'vitest';
import { calculateLogoDimensions, compressImageToLogoDataUrl, processLogoFileToDataUrl } from '@/src/utils/logoImageProcessor';
import { MAX_CLOUD_LOGO_SAFE_LENGTH } from '@/src/utils/logoValidation';

describe('logoImageProcessor', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('calculates proportional logo dimensions clamped to max box', () => {
    expect(calculateLogoDimensions(640, 240)).toEqual({ width: 320, height: 120 });
    expect(calculateLogoDimensions(160, 80)).toEqual({ width: 160, height: 80 });
    expect(calculateLogoDimensions(1000, 100)).toEqual({ width: 320, height: 32 });
  });

  it('rejects non-image files and files larger than 5 MB', async () => {
    const textFile = new File(['abc'], 'doc.txt', { type: 'text/plain' });
    await expect(processLogoFileToDataUrl(textFile)).rejects.toThrow('arquivo de imagem válido');

    const hugeFile = new File(['x'], 'big.png', { type: 'image/png' });
    Object.defineProperty(hugeFile, 'size', { value: 6 * 1024 * 1024 });
    await expect(processLogoFileToDataUrl(hugeFile)).rejects.toThrow('no máximo 5 MB');
  });

  it('resolves small SVG files directly without canvas processing', async () => {
    const svgDataUrl = 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=';
    class MockFileReader {
      result = svgDataUrl;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      readAsDataURL() {
        this.onload?.();
      }
    }
    vi.stubGlobal('FileReader', MockFileReader);

    const svgFile = new File(['<svg></svg>'], 'logo.svg', { type: 'image/svg+xml' });
    await expect(processLogoFileToDataUrl(svgFile)).resolves.toBe(svgDataUrl);
  });

  it('compresses PNG when within limit and falls back to JPEG when PNG is oversized', () => {
    const drawImage = vi.fn();
    const fillRect = vi.fn();
    const oversizedPng = `data:image/png;base64,${'A'.repeat(MAX_CLOUD_LOGO_SAFE_LENGTH + 50)}`;
    const compactJpeg = 'data:image/jpeg;base64,AAAA';

    const createCanvasMock = vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      if (tag !== 'canvas') return document.createElement(tag);
      return {
        width: 0,
        height: 0,
        getContext: () => ({ drawImage, fillRect, fillStyle: '' }),
        toDataURL: (mime: string) => (mime === 'image/png' ? oversizedPng : mime === 'image/webp' ? oversizedPng : compactJpeg),
      } as unknown as HTMLCanvasElement;
    });

    const img = { width: 400, height: 200 } as HTMLImageElement;
    expect(compressImageToLogoDataUrl(img, 'data:image/png;base64,AAA')).toBe(compactJpeg);
    expect(createCanvasMock).toHaveBeenCalledWith('canvas');
  });
});
