import { describe, expect, it } from 'vitest';
import { mergeUnitOptions } from '@/src/utils/units/unitOptions';
import type { CustomUnit, UnitOption } from '@/src/types/ledger';

const builtIn: UnitOption[] = [
  { value: 'un', label: 'Unidade (un)' },
  { value: 'kg', label: 'Quilo (kg)' },
];

describe('unitOptions', () => {
  it('mescla fallback padrão com personalizadas quando não há unidades básicas no banco', () => {
    const custom: CustomUnit[] = [
      { id: '1', ownerId: 'o1', code: 'bdj', label: 'Bandeja', createdAtMs: 1, updatedAtMs: 1 },
    ];
    expect(mergeUnitOptions(builtIn, custom)).toEqual([
      { value: 'un', label: 'Unidade (un)' },
      { value: 'kg', label: 'Quilo (kg)' },
      { value: 'bdj', label: 'Bandeja (bdj)' },
    ]);
  });

  it('usa exclusivamente o catálogo do banco quando há unidade básica cadastrada', () => {
    const custom: CustomUnit[] = [
      { id: '1', ownerId: 'o1', code: 'un', label: 'Unidade DB', createdAtMs: 1, updatedAtMs: 1 },
      { id: '2', ownerId: 'o1', code: 'cx', label: 'Caixa', createdAtMs: 1, updatedAtMs: 1 },
    ];
    expect(mergeUnitOptions(builtIn, custom)).toEqual([
      { value: 'un', label: 'Unidade DB (un)' },
      { value: 'cx', label: 'Caixa (cx)' },
    ]);
  });
});
