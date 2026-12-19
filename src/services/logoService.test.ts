import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getCompanyInitials,
  getWorkspaceLogo,
  isValidLogoDataUrl,
  resizeLogoFileToDataUrl,
  saveWorkspaceLogo,
} from '@/src/services/logoService';

const processorMocks = vi.hoisted(() => ({
  processLogoFileToDataUrl: vi.fn(),
}));

vi.mock('@/src/utils/logoImageProcessor', () => ({
  processLogoFileToDataUrl: (file: File) => processorMocks.processLogoFileToDataUrl(file),
}));

describe('logoService', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('saves, reads and clears workspace logo from localStorage', () => {
    expect(getWorkspaceLogo(null)).toBeNull();
    saveWorkspaceLogo('ws_1', 'data:image/png;base64,ABC');
    expect(getWorkspaceLogo('ws_1')).toBe('data:image/png;base64,ABC');

    saveWorkspaceLogo('ws_1', null);
    expect(getWorkspaceLogo('ws_1')).toBeNull();
  });

  it('delegates file resizing to logoImageProcessor and re-exports validation helpers', async () => {
    const file = new File(['img'], 'logo.png', { type: 'image/png' });
    processorMocks.processLogoFileToDataUrl.mockResolvedValueOnce('data:image/png;base64,OK');

    await expect(resizeLogoFileToDataUrl(file)).resolves.toBe('data:image/png;base64,OK');
    expect(processorMocks.processLogoFileToDataUrl).toHaveBeenCalledWith(file);
    expect(getCompanyInitials('Padaria Central')).toBe('PC');
    expect(isValidLogoDataUrl('data:image/png;base64,OK')).toBe(true);
  });
});
