import { describe, expect, it } from 'vitest';
import { MASTER_USER_EMAIL } from '@/src/utils/constants';
import {
  isMasterEmail,
  isValidId,
  validateInviteEmail,
  validatePlatformAdminInput,
} from '@/src/utils/validators/commonValidators';

describe('commonValidators', () => {
  it('valida IDs compatíveis com Firestore', () => {
    expect(isValidId('abc_123-XYZ')).toBe(true);
    expect(isValidId('')).toBe(false);
    expect(isValidId('a/b')).toBe(false);
    expect(isValidId(undefined)).toBe(false);
  });

  it('identifica e-mails Master por bootstrap ou lista dinâmica', () => {
    expect(isMasterEmail(MASTER_USER_EMAIL.toUpperCase())).toBe(true);
    expect(isMasterEmail('extra@admin.com', ['EXTRA@admin.com'])).toBe(true);
    expect(isMasterEmail('comum@user.com')).toBe(false);
    expect(isMasterEmail(null)).toBe(false);
  });

  it('valida e-mail de convite e cadastro de administrador Master', () => {
    expect(validateInviteEmail('  USER@Empresa.COM ').normalized).toBe('user@empresa.com');
    expect(validateInviteEmail('invalido').valid).toBe(false);
    expect(validateInviteEmail('').valid).toBe(false);

    const existing = [
      { id: 'a1', ownerId: 'root', email: 'm1@test.com', label: 'M1', createdAtMs: 1, updatedAtMs: 1 },
    ];
    expect(validatePlatformAdminInput({ email: 'm1@test.com', label: 'Outro' }, existing).valid).toBe(false);
    expect(validatePlatformAdminInput({ email: 'm1@test.com', label: 'Atualizado' }, existing, 'a1').valid).toBe(true);
    expect(validatePlatformAdminInput({ email: 'm2@test.com', label: ' Novo ' }, existing)).toEqual({
      valid: true,
      errors: [],
      sanitized: { email: 'm2@test.com', label: 'Novo' },
    });
  });
});
