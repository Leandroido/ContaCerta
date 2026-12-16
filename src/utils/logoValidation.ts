import { BLUEPRINT_LIMITS } from '@/src/utils/constants';

export const DATA_URL_IMAGE_PREFIX = /^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/;
export const MAX_CLOUD_LOGO_SAFE_LENGTH = BLUEPRINT_LIMITS.WORKSPACE_LOGO_MAX - 5_000;

export function isValidLogoDataUrl(dataUrl: string | null | undefined): boolean {
  if (!dataUrl || typeof dataUrl !== 'string') return false;
  return dataUrl.length <= BLUEPRINT_LIMITS.WORKSPACE_LOGO_MAX && DATA_URL_IMAGE_PREFIX.test(dataUrl);
}

export function getCompanyInitials(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'EM';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}
