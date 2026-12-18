import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildKitProductDedupeKey,
  buildProductDedupeKey,
  buildRecipeProductDedupeKey,
  runDeduplicatedTask,
} from '@/src/utils/ledgerDedupeHelpers';

describe('ledgerDedupeHelpers', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('gera chaves normalizadas para produto simples, receita e kit apenas em criações novas', () => {
    const prodKey = buildProductDedupeKey({
      name: '  Bolo de Milho ',
      sku: ' bol-1 ',
      category: 'Bolos',
      unit: 'un',
      unitPriceCents: 2500,
      active: true,
    });
    expect(prodKey).toBe('prod:bolo de milho:bol-1:2500:nocost');

    expect(
      buildRecipeProductDedupeKey({
        productId: 'p1',
        product: { name: 'A', sku: '', category: 'C', unit: 'un', unitPriceCents: 100, active: true },
        recipeItems: [],
        recipeYield: 1,
      })
    ).toBeNull();

    const recipeKey = buildRecipeProductDedupeKey({
      product: { name: 'Torta', sku: '', category: 'C', unit: 'un', unitPriceCents: 5000, active: true },
      recipeItems: [
        { ingredientId: 'i2', quantity: 2, unit: 'g' },
        { ingredientId: 'i1', quantity: 1, unit: 'kg' },
      ],
      recipeYield: 2,
    });
    expect(recipeKey).toBe('recipe:torta::5000:2:i1_1_kg;i2_2_g');

    const kitKey = buildKitProductDedupeKey({
      name: 'Combo',
      sku: 'k1',
      pricingMode: 'sum',
      unitPriceCents: 9000,
      items: [{ componentProductId: 'p2', quantity: 2 }],
    });
    expect(kitKey).toBe('kit:combo:k1:sum:9000:p2_2:');
  });

  it('reaproveita Promise em voo com mesma chave e limpa em caso de erro ou após janela de expiração', async () => {
    vi.useFakeTimers();
    const map = new Map<string, Promise<string>>();
    let resolveTask!: (value: string) => void;
    const runner = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          resolveTask = resolve;
        })
    );

    const p1 = runDeduplicatedTask(map, 'key-1', runner, 3000);
    const p2 = runDeduplicatedTask(map, 'key-1', runner, 3000);
    expect(runner).toHaveBeenCalledTimes(1);
    expect(p1).toBe(p2);

    resolveTask('ok');
    await expect(Promise.all([p1, p2])).resolves.toEqual(['ok', 'ok']);
    expect(map.has('key-1')).toBe(true);

    await vi.advanceTimersByTimeAsync(3000);
    expect(map.has('key-1')).toBe(false);

    const failingRunner = vi.fn().mockRejectedValueOnce(new Error('falhou'));
    await expect(runDeduplicatedTask(map, 'key-err', failingRunner)).rejects.toThrow('falhou');
    expect(map.has('key-err')).toBe(false);
  });
});
