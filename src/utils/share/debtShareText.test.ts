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
});
