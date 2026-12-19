import { describe, expect, it, vi } from 'vitest';
import type { Product } from '@/src/types/ledger';

vi.mock('firebase/firestore', () => ({
  doc: vi.fn((_db: unknown, ...segs: string[]) => ({ path: segs.join('/') })),
  serverTimestamp: vi.fn(() => '__TS__'),
}));

vi.mock('@/src/services/firebase', () => ({ db: {} }));

import { buildCategoryRenameBatchOps, countCategoryLinkedProducts } from './categoryBatchHelpers';

const products: Product[] = [
  {
    id: 'p-1',
    ownerId: 'ws-1',
    sku: 'A1',
    name: 'Brigadeiro',
    category: 'Doces',
    unit: 'un',
    unitPriceCents: 400,
    active: true,
    showInSales: true,
    createdAtMs: 1,
    updatedAtMs: 1,
  },
  {
    id: 'p-2',
    ownerId: 'ws-1',
    sku: 'B1',
    name: 'Suco',
    category: 'Bebidas',
    unit: 'un',
    unitPriceCents: 600,
    active: true,
    showInSales: true,
    createdAtMs: 1,
    updatedAtMs: 1,
  },
];

describe('categoryBatchHelpers', () => {
  it('conta produtos vinculados ignorando maiúsculas e espaços', () => {
    expect(countCategoryLinkedProducts(products, '  doces ')).toBe(1);
    expect(countCategoryLinkedProducts(products, 'Salgados')).toBe(0);
  });

  it('gera ops de atualização para a categoria e produtos vinculados quando o nome muda', () => {
    const { ops, updatedProductsLocal } = buildCategoryRenameBatchOps({
      basePath: 'workspaces/ws-1',
      categoryId: 'cat-1',
      oldName: 'Doces',
      nextName: 'Doces Finos',
      products,
      now: 5000,
    });

    expect(ops).toHaveLength(2);
    expect(updatedProductsLocal).toHaveLength(1);
    expect(updatedProductsLocal[0]).toMatchObject({ id: 'p-1', category: 'Doces Finos', updatedAtMs: 5000 });
  });
});
