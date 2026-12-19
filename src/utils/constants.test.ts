import { describe, expect, it } from 'vitest';
import {
  canEditWorkspaceData,
  DEFAULT_PAYMENT_METHODS,
  isAdminRole,
  MASTER_USER_EMAIL,
  PAYMENT_METHOD_LABELS,
  VALID_PAYMENT_METHODS,
  WORKSPACE_ROLE_LABELS,
} from '@/src/utils/constants';

describe('constants', () => {
  it('define permissões corretas para cada papel RBAC', () => {
    expect(canEditWorkspaceData('admin')).toBe(true);
    expect(canEditWorkspaceData('operator')).toBe(true);
    expect(canEditWorkspaceData('viewer')).toBe(false);

    expect(isAdminRole('admin')).toBe(true);
    expect(isAdminRole('operator')).toBe(false);
    expect(isAdminRole('viewer')).toBe(false);
  });

  it('mantém rótulos e formas de pagamento padrão consistentes', () => {
    expect(MASTER_USER_EMAIL).toContain('@');
    expect(WORKSPACE_ROLE_LABELS.admin).toBe('Administrador');
    expect(WORKSPACE_ROLE_LABELS.operator).toBe('Operador');
    expect(WORKSPACE_ROLE_LABELS.viewer).toBe('Visualizador');

    expect(VALID_PAYMENT_METHODS).toEqual(DEFAULT_PAYMENT_METHODS.map((m) => m.code));
    for (const code of VALID_PAYMENT_METHODS) {
      expect(PAYMENT_METHOD_LABELS[code]).toBeTruthy();
    }
  });
});
