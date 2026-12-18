import { describe, expect, it, vi } from 'vitest';
import {
  drawRoundedRect,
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

    drawRoundedRect(ctx, 0, 0, 100, 50, 8);
    expect(ctx.beginPath).toHaveBeenCalledTimes(1);
    expect(ctx.closePath).toHaveBeenCalledTimes(1);
  });
});
