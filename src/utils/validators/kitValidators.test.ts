import { describe, expect, it } from 'vitest';
import type { Product } from '@/src/types/ledger';
import { BLUEPRINT_LIMITS } from '@/src/utils/constants';
import { validateKitLines, wouldCreateKitCycle } from '@/src/utils/validators/kitValidators';

function makeProduct(id: string, name: string, isKit = false): Product {
  return {
    id,
    ownerId: 'uid_1',
    name,
    sku: '',
    category: 'Geral',
    unit: 'un',
    unitPriceCents: 1000,
    active: true,
    isKit,
    createdAtMs: 1,
    updatedAtMs: 1,
  };
}

describe('kitValidators', () => {
  it('detects direct, indirect and absent cycles between kits', () => {
    const items = [
      { kitProductId: 'kit_b', componentProductId: 'kit_c' },
      { kitProductId: 'kit_c', componentProductId: 'kit_a' },
      { kitProductId: 'kit_b', componentProductId: 'kit_c' }, // duplicate edge exercises visited branch
    ];

    expect(wouldCreateKitCycle(undefined, 'kit_a', items)).toBe(false);
    expect(wouldCreateKitCycle('kit_a', 'kit_a', items)).toBe(true);
    expect(wouldCreateKitCycle('kit_a', 'kit_b', items)).toBe(true);
    expect(wouldCreateKitCycle('kit_a', 'prod_simple', items)).toBe(false);
  });

  it('validates empty list, max items limit and invalid component IDs', () => {
    const productsById = new Map<string, Product>([['p1', makeProduct('p1', 'Item 1')]]);

    expect(validateKitLines([], productsById).errors).toContain(
      'Adicione os produtos que compõem o kit.'
    );

    const tooMany = Array.from({ length: BLUEPRINT_LIMITS.KIT_MAX_ITEMS + 1 }, (_, i) => ({
      componentProductId: `p_${i}`,
      quantity: 1,
    }));
    expect(validateKitLines(tooMany, productsById).errors).toContain(
      `Máximo de ${BLUEPRINT_LIMITS.KIT_MAX_ITEMS} produtos diferentes por kit.`
    );

    expect(
      validateKitLines([{ componentProductId: 'bad id!', quantity: 1 }], productsById).errors
    ).toContain('Selecione um produto válido em todas as linhas do kit.');
  });

  it('rejects self-reference, duplicate components, missing products, cycles and invalid quantity', () => {
    const productsById = new Map<string, Product>([
      ['kit_a', makeProduct('kit_a', 'Kit A', true)],
      ['kit_b', makeProduct('kit_b', 'Kit B', true)],
      ['p1', makeProduct('p1', 'Bolo')],
    ]);

    expect(
      validateKitLines([{ componentProductId: 'kit_a', quantity: 1 }], productsById, 'kit_a').errors
    ).toContain('Um kit não pode conter a si mesmo.');

    expect(
      validateKitLines(
        [
          { componentProductId: 'p1', quantity: 1 },
          { componentProductId: 'p1', quantity: 2 },
        ],
        productsById,
        'kit_a'
      ).errors
    ).toContain('Não repita o mesmo produto no kit; ajuste a quantidade na linha correspondente.');

    expect(
      validateKitLines([{ componentProductId: 'missing_1', quantity: 1 }], productsById, 'kit_a').errors
    ).toContain('Um dos produtos selecionados no kit não foi encontrado.');

    expect(
      validateKitLines(
        [{ componentProductId: 'kit_b', quantity: 1 }],
        productsById,
        'kit_a',
        [{ kitProductId: 'kit_b', componentProductId: 'kit_a' }]
      ).errors
    ).toContain('"Kit B" cria uma referência circular com este kit.');

    expect(
      validateKitLines([{ componentProductId: 'p1', quantity: 0 }], productsById, 'kit_a').errors
    ).toContain('Informe uma quantidade válida para "Bolo".');

    expect(
      validateKitLines([{ componentProductId: 'p1', quantity: 2 }], productsById, 'kit_a')
    ).toEqual({ valid: true, errors: [] });
  });
});
