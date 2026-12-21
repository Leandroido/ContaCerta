import { describe, expect, it } from 'vitest';
import { BLUEPRINT_LIMITS } from '@/src/utils/constants';
import {
  getCompanyInitials,
  isValidLogoDataUrl,
  MAX_CLOUD_LOGO_SAFE_LENGTH,
} from '@/src/utils/logoValidation';

describe('logoValidation', () => {
  it('valida data URLs de imagem e respeita o limite do blueprint', () => {
    expect(MAX_CLOUD_LOGO_SAFE_LENGTH).toBe(BLUEPRINT_LIMITS.WORKSPACE_LOGO_MAX - 5_000);
    expect(isValidLogoDataUrl('data:image/png;base64,iVBORw0KGgo=')).toBe(true);
    expect(isValidLogoDataUrl('data:image/svg+xml;base64,PHN2Zz4=')).toBe(false);
    expect(isValidLogoDataUrl('https://evil.com/logo.png')).toBe(false);
    expect(isValidLogoDataUrl('')).toBe(false);
    expect(isValidLogoDataUrl(null)).toBe(false);

    const oversized = `data:image/png;base64,${'A'.repeat(BLUEPRINT_LIMITS.WORKSPACE_LOGO_MAX)}`;
    expect(isValidLogoDataUrl(oversized)).toBe(false);
  });

  it('extrai iniciais da empresa', () => {
    expect(getCompanyInitials('')).toBe('EM');
    expect(getCompanyInitials('Padaria')).toBe('PA');
    expect(getCompanyInitials('Padaria Central Sul')).toBe('PC');
  });
});
