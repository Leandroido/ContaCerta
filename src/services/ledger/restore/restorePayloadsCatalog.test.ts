import { describe, expect, it, vi } from 'vitest';
import type { CustomUnit, Product } from '@/src/types/ledger';

vi.mock('firebase/firestore', () => ({
  deleteField: vi.fn(() => '__DELETE__'),
}));

import {
  toCustomUnitPayload,
  toProductPayload,
} from './restorePayloadsCatalog';

describe('restorePayloadsCatalog', () => {
  it('remove campos opcionais via deleteField quando atualiza produto sem esses atributos', () => {
    const product: Product = {
      id: 'p-1',
      ownerId: 'ws-1',
      sku: 'P01',
      name: 'Bolo Simples',
      category: 'Doces',
      unit: 'un',
      unitPriceCents: 1500,
      active: true,
      showInSales: true,
      createdAtMs: 1,
      updatedAtMs: 1,
    };

    const payload = toProductPayload(product, true);
    expect(payload.name).toBe('Bolo Simples');
    expect(payload.costPriceCents).toBe('__DELETE__');
    expect(payload.isKit).toBe('__DELETE__');
  });

  it('limpa conversão de unidade personalizada ao atualizar unidade simples', () => {
    const unit: CustomUnit = {
      id: 'cu-1',
      ownerId: 'ws-1',
      code: 'bdj',
      label: 'Bandeja',
      createdAtMs: 1,
      updatedAtMs: 1,
    };

    const payload = toCustomUnitPayload(unit, true);
    expect(payload).toEqual({
      code: 'bdj',
      label: 'Bandeja',
      conversionQuantity: '__DELETE__',
      conversionBaseUnit: '__DELETE__',
    });
  });
});
