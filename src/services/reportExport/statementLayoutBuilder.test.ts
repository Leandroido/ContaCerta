import { describe, expect, it } from 'vitest';
import { prepareStatementLayout } from '@/src/services/reportExport/statementLayoutBuilder';
import type { CustomerStatement } from '@/src/types/ledger';

const mockCtx = {
  font: '',
  measureText: (txt: string) => ({ width: txt.length * 7 }),
} as unknown as CanvasRenderingContext2D;

const baseStatement: CustomerStatement = {
  summary: {
    customer: {
      id: 'c1', ownerId: 'u1', name: 'Maria Silva', phone: '11999990000',
      document: '123', address: 'Rua A', notes: '', creditLimitCents: 0, createdAtMs: 1, updatedAtMs: 1,
    },
    totalPurchasedCents: 5000, totalPaidCents: 0, balanceDueCents: 5000, overdueCents: 0,
    openSalesCount: 1, itemsCount: 1, lastSaleDate: '2026-01-05', lastPaymentDate: null,
    nextDueDate: '2026-01-20', status: 'em_dia', creditLimitExceeded: false,
  },
  sales: [{
    id: 's1', ownerId: 'u1', customerId: 'c1', customerNameSnapshot: 'Maria Silva',
    saleDate: '2026-01-05', dueDate: '2026-01-20', totalCents: 5000, itemCount: 1,
    status: 'open', notes: 'Entrega rápida', createdAtMs: 1, updatedAtMs: 1,
    isOverdue: false, unpaidPortionCents: 5000,
    items: [{
      id: 'it1', ownerId: 'u1', saleId: 's1', customerId: 'c1', productId: 'p1',
      productNameSnapshot: 'Café', unitSnapshot: 'un', quantity: 2, unitPriceCents: 2500,
      subtotalCents: 5000, saleDate: '2026-01-05', dueDate: '2026-01-20', createdAtMs: 1,
    }],
  }],
  saleItems: [], payments: [], ledgerEntries: [], generatedAtIso: '2026-01-05',
};

describe('prepareStatementLayout', () => {
  it('prepara linhas do cliente, contatos e alturas totais das vendas a receber', () => {
    const layout = prepareStatementLayout(mockCtx, baseStatement);
    expect(layout.customerNameLines).toEqual(['Maria Silva']);
    expect(layout.contactLines.length).toBeGreaterThan(0);
    expect(layout.preparedRows).toHaveLength(1);
    expect(layout.totalHeight).toBeGreaterThan(200);
  });
});
