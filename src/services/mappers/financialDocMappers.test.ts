import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/src/services/mappers/firestoreBatchHelpers', () => ({
  timestampToMs: () => 1000,
}));

import {
  mapCustomerDoc,
  mapPaymentDoc,
  mapSaleDoc,
  mapSaleItemDoc,
} from '@/src/services/mappers/financialDocMappers';

const snap = (id: string, data: Record<string, unknown>) =>
  ({ id, data: () => data }) as unknown as QueryDocumentSnapshot<DocumentData>;

describe('financialDocMappers', () => {
  it('mapeia clientes, vendas, itens de venda e pagamentos preservando snapshots opcionais', () => {
    expect(mapCustomerDoc(snap('c1', { name: 'Ana', lastContactDate: ' 2026-02-01 ' })).lastContactDate).toBe('2026-02-01');
    expect(mapSaleDoc(snap('s1', { status: 'cancelled', costTotalCents: 1200.4 })).costTotalCents).toBe(1200);
    expect(mapSaleItemDoc(snap('si1', { unitCostCents: 300, costSubtotalCents: 600 })).costSubtotalCents).toBe(600);
    expect(mapPaymentDoc(snap('p1', { amountCents: 500 })).method).toBe('pix');
  });
});
