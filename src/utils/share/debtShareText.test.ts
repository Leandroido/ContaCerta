import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/src/services/reportExportService', () => ({
  formatPhoneForWhatsApp: vi.fn((p: string) => (p ? `55${p.replace(/\D/g, '')}` : '')),
}));

import {
  buildCustomerReportSlug,
  buildWhatsAppShareUrl,
  copyShareImageOrFallbackText,
} from './debtShareText';

describe('debtShareText', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('normaliza slug de cliente e monta URL do WhatsApp', () => {
    expect(buildCustomerReportSlug('Café & Pão São José!')).toBe('cafe-pao-sao-jose');
    expect(buildWhatsAppShareUrl('11999998888', 'Olá')).toContain('https://wa.me/5511999998888?text=');
  });

  it('faz fallback para texto quando cópia de imagem é bloqueada', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    const result = await copyShareImageOrFallbackText({
      previewUrl: 'blob:1',
      pngBlob: new Blob(['png'], { type: 'image/png' }),
      waUrl: 'https://wa.me/',
      summaryText: 'Resumo teste',
      customerName: 'João',
    });

    expect(result.copiedImage).toBe(false);
    expect(result.feedback?.type).toBe('success');
    expect(writeText).toHaveBeenCalledWith('Resumo teste');
  });

  it('copia imagem PNG diretamente quando ClipboardItem e clipboard.write funcionam', async () => {
    const write = vi.fn().mockResolvedValue(undefined);
    class FakeClipboardItem {
      data: Record<string, Blob>;
      constructor(data: Record<string, Blob>) {
        this.data = data;
      }
    }
    vi.stubGlobal('ClipboardItem', FakeClipboardItem);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { write, writeText: vi.fn() },
    });

    const result = await copyShareImageOrFallbackText({
      previewUrl: 'blob:1',
      pngBlob: new Blob(['png'], { type: 'image/png' }),
      waUrl: 'https://wa.me/',
      summaryText: 'Resumo teste',
      customerName: 'João',
    });

    expect(result).toEqual({ copiedImage: true });
    expect(write).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });

  it('retorna erro quando clipboard bloqueia tanto imagem quanto texto e trata nome vazio no slug', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        write: vi.fn().mockRejectedValue(new Error('blocked')),
        writeText: vi.fn().mockRejectedValue(new Error('blocked')),
      },
    });

    const result = await copyShareImageOrFallbackText({
      previewUrl: 'blob:1',
      pngBlob: new Blob(['png'], { type: 'image/png' }),
      waUrl: 'https://wa.me/',
      summaryText: 'Resumo teste',
      customerName: 'João',
    });

    expect(result.copiedImage).toBe(false);
    expect(result.feedback?.type).toBe('error');
    expect(buildCustomerReportSlug('!!!')).toBe('cliente');
    expect(buildWhatsAppShareUrl('', 'Oi')).toBe('https://wa.me/?text=Oi');
  });
});
