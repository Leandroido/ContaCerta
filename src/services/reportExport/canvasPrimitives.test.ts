import { describe, expect, it, vi } from 'vitest';
import {
  canvasToBlob,
  drawRoundedRect,
  loadImage,
  triggerBlobDownload,
  wrapTextLines,
} from '@/src/services/reportExport/canvasPrimitives';

describe('canvasPrimitives', () => {
  it('quebra texto longo respeitando largura máxima e desenha retângulo arredondado', () => {
    const ctx = {
      measureText: (txt: string) => ({ width: txt.length * 10 }),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      quadraticCurveTo: vi.fn(),
      closePath: vi.fn(),
    } as unknown as CanvasRenderingContext2D;

    expect(wrapTextLines(ctx, '   ', 100)).toEqual([]);
    expect(wrapTextLines(ctx, 'Cafe especial torrado', 100)).toEqual(['Cafe', 'especial', 'torrado']);
    expect(wrapTextLines(ctx, 'Supercalifragil', 40)).toEqual(['Supe', 'rcal', 'ifra', 'gil']);

    drawRoundedRect(ctx, 0, 0, 100, 50, 8);
    expect(ctx.beginPath).toHaveBeenCalledTimes(1);
    expect(ctx.closePath).toHaveBeenCalledTimes(1);
  });

  it('carrega imagem ou retorna null em erro, gera blob e dispara download', async () => {
    class OkImage {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_v: string) {
        this.onload?.();
      }
    }
    vi.stubGlobal('Image', OkImage);
    await expect(loadImage('data:image/png;base64,AAA')).resolves.toBeInstanceOf(OkImage);

    class FailImage {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_v: string) {
        this.onerror?.();
      }
    }
    vi.stubGlobal('Image', FailImage);
    await expect(loadImage('broken')).resolves.toBeNull();

    const expectedBlob = new Blob(['ok'], { type: 'image/png' });
    const okCanvas = {
      toBlob: (cb: (b: Blob | null) => void) => cb(expectedBlob),
    } as unknown as HTMLCanvasElement;
    await expect(canvasToBlob(okCanvas, 'image/png')).resolves.toBe(expectedBlob);

    const failCanvas = {
      toBlob: (cb: (b: Blob | null) => void) => cb(null),
    } as unknown as HTMLCanvasElement;
    await expect(canvasToBlob(failCanvas, 'image/jpeg', 0.8)).rejects.toThrow('Falha ao gerar imagem (image/jpeg)');

    vi.useFakeTimers();
    const createObjectURL = vi.fn(() => 'blob:mock-url');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL });
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    triggerBlobDownload(expectedBlob, 'extrato.png');
    expect(createObjectURL).toHaveBeenCalledWith(expectedBlob);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1000);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-url');

    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
});
