/**
 * Validadores comuns de identificadores, e-mails de convite e administradores Master.
 */
import type { PlatformAdmin, PlatformAdminInput } from '@/src/types/ledger';
import { BLUEPRINT_LIMITS, MASTER_USER_EMAIL } from '@/src/utils/constants';

/** Verifica se o identificador informado respeita o formato e tamanho do Firestore. */
export function isValidId(id?: string): boolean {
  return (
    typeof id === 'string' &&
    id.trim().length >= 1 &&
    id.trim().length <= BLUEPRINT_LIMITS.ID_MAX &&
    BLUEPRINT_LIMITS.ID_PATTERN.test(id.trim())
  );
}

function readConfiguredMasterEmail(): string {
  try {
    const env = (import.meta as unknown as { env?: Record<string, unknown> })?.env;
    const raw = typeof env?.VITE_MASTER_USER_EMAIL === 'string' ? env.VITE_MASTER_USER_EMAIL : '';
    return raw.trim().toLowerCase();
  } catch {
    return '';
  }
}

/** Verifica se o e-mail informado pertence ao Master configurado por ambiente, bootstrap ou banco de dados. */
export function isMasterEmail(
  email: string | null | undefined,
  extraMasterEmails: ReadonlyArray<string> = []
): boolean {
  const normalized = (email ?? '').trim().toLowerCase();
  if (!normalized) return false;
  const configured = readConfiguredMasterEmail();
  if (normalized === (configured || MASTER_USER_EMAIL) || normalized === MASTER_USER_EMAIL) {
    return true;
  }
  return extraMasterEmails.some((item) => item.trim().toLowerCase() === normalized);
}

/** Valida e normaliza o e-mail usado em convites e acessos. */
export function validateInviteEmail(rawEmail: string): { valid: boolean; normalized: string; error?: string } {
  const normalized = rawEmail.trim().toLowerCase();
  if (!normalized || normalized.length > BLUEPRINT_LIMITS.EMAIL_MAX) {
    return { valid: false, normalized, error: 'Informe um e-mail válido.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    return { valid: false, normalized, error: 'Formato de e-mail inválido.' };
  }
  return { valid: true, normalized };
}

/** Valida e sanitiza o cadastro de um administrador Master armazenado na coleção global. */
export function validatePlatformAdminInput(
  input: PlatformAdminInput,
  existingAdmins: ReadonlyArray<PlatformAdmin> = [],
  ignoreAdminId?: string
): { valid: boolean; errors: string[]; sanitized: { email: string; label: string } } {
  const errors: string[] = [];
  const emailCheck = validateInviteEmail(input.email ?? '');
  const label = (input.label ?? '').trim().slice(0, BLUEPRINT_LIMITS.PLATFORM_ADMIN_LABEL_MAX);

  if (!emailCheck.valid) {
    errors.push(emailCheck.error ?? 'Informe um e-mail válido.');
  } else {
    const duplicated = existingAdmins.some(
      (admin) => admin.id !== ignoreAdminId && admin.email.trim().toLowerCase() === emailCheck.normalized
    );
    if (duplicated) {
      errors.push(`O e-mail "${emailCheck.normalized}" já está cadastrado como administrador Master.`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: { email: emailCheck.normalized, label },
  };
}
