import { describe, expect, it } from 'vitest';
import { buildSampleCustomers, buildSampleProducts } from './sampleSeedCatalogData';

describe('sampleSeedCatalogData', () => {
  it('gera produtos e clientes iniciais com valores em centavos e ownerId consistente', () => {
    const products = buildSampleProducts('u-1', '__TS__');
    const customers = buildSampleCustomers('u-1', '__TS__');

    expect(products).toHaveLength(3);
    expect(products.every((p) => p.ownerId === 'u-1' && p.unitPriceCents > 0)).toBe(true);
    expect(customers).toHaveLength(2);
    expect(customers.every((c) => c.ownerId === 'u-1' && c.creditLimitCents > 0)).toBe(true);
  });
});
