import { describe, expect, it } from 'vitest';
import { buildSampleTransactions } from './sampleSeedTransactions';

describe('sampleSeedTransactions', () => {
  it('gera vendas, itens e pagamento vinculados aos IDs informados', () => {
    const tx = buildSampleTransactions({
      ownerId: 'u-1',
      today: '2026-03-20',
      createdAt: '__TS__',
      productIds: ['p1', 'p2', 'p3'],
      customerIds: ['c1', 'c2'],
      saleIds: ['s1', 's2'],
    });

    expect(tx.sales).toHaveLength(2);
    expect(tx.sales[0]).toMatchObject({
      customerId: 'c1',
      saleDate: '2026-03-05',
      dueDate: '2026-04-04',
      totalCents: 10230,
    });
    expect(tx.saleItems).toHaveLength(3);
    expect(tx.payment).toMatchObject({
      customerId: 'c1',
      amountCents: 4000,
      paymentDate: '2026-03-15',
    });
  });
});
