import { describe, expect, it } from 'vitest';
import type { WorkspacePaymentMethod } from '@/src/types/ledger';
import {
  assertValidPaymentMethodCreate,
  assertValidPaymentMethodUpdate,
  buildCreatedPaymentMethod,
} from '@/src/utils/paymentMethodHelpers';

const baseMethod: WorkspacePaymentMethod = {
  id: 'pm_pix',
  ownerId: 'uid_1',
  code: 'pix',
  label: 'Pix',
  active: true,
  createdAtMs: 100,
  updatedAtMs: 100,
};

describe('paymentMethodHelpers', () => {
  it('validates and sanitizes new payment method input', () => {
    const sanitized = assertValidPaymentMethodCreate(
      { code: 'Vale Refeição', label: '  Vale Refeição  ', active: true },
      [baseMethod]
    );
    expect(sanitized).toEqual({
      code: 'vale_refeicao',
      label: 'Vale Refeição',
      active: true,
    });
  });

  it('builds a complete WorkspacePaymentMethod record', () => {
    expect(
      buildCreatedPaymentMethod('pm_1', 'uid_1', { code: 'pix', label: 'Pix', active: true }, 999)
    ).toEqual({
      id: 'pm_1',
      ownerId: 'uid_1',
      code: 'pix',
      label: 'Pix',
      active: true,
      createdAtMs: 999,
      updatedAtMs: 999,
    });
  });

  it('blocks renaming code when historical payments reference the existing code', () => {
    const methodsMap = new Map<string, WorkspacePaymentMethod>([[baseMethod.id, baseMethod]]);
    expect(() =>
      assertValidPaymentMethodUpdate(
        'pm_pix',
        { code: 'pix_novo', label: 'Pix Novo', active: true },
        methodsMap,
        [{ method: 'pix' }]
      )
    ).toThrow('já existem pagamentos registrados');

    const updated = assertValidPaymentMethodUpdate(
      'pm_pix',
      { code: 'pix', label: 'Pix Instantâneo', active: true },
      methodsMap,
      [{ method: 'pix' }]
    );
    expect(updated.sanitized.label).toBe('Pix Instantâneo');
  });

  it('lança erro ao criar ou atualizar com campos inválidos ou inexistente', () => {
    expect(() =>
      assertValidPaymentMethodCreate({ code: '', label: '', active: true }, [])
    ).toThrow();

    const methodsMap = new Map<string, WorkspacePaymentMethod>([[baseMethod.id, baseMethod]]);
    expect(() =>
      assertValidPaymentMethodUpdate('pm_inexistente', { code: 'cartao', label: 'Cartão', active: true }, methodsMap, [])
    ).toThrow('Forma de pagamento não encontrada.');

    expect(() =>
      assertValidPaymentMethodUpdate('pm_pix', { code: '', label: '', active: true }, methodsMap, [])
    ).toThrow();

    const updatedOtherPayment = assertValidPaymentMethodUpdate(
      'pm_pix',
      { code: 'pix_dois', label: 'Pix Dois', active: true },
      methodsMap,
      [{ method: 'dinheiro' }]
    );
    expect(updatedOtherPayment.sanitized.code).toBe('pix_dois');
  });
});
