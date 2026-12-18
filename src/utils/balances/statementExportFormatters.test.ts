import { describe, expect, it } from 'vitest';
import { buildStatementCsv, buildWhatsAppDebtSummary } from '@/src/utils/balances/statementExportFormatters';
import type { CustomerStatement } from '@/src/types/ledger';

describe('statementExportFormatters', () => {
  const statement: CustomerStatement = {
    summary: {
      customer: { id: 'c1', ownerId: 'u1', name: 'Ana', phone: '11999', address: '', document: '123', notes: '', creditLimitCents: 0, createdAtMs: 1, updatedAtMs: 1 },
      totalPurchasedCents: 1500, totalPaidCents: 500, balanceDueCents: 1000, overdueCents: 0,
      openSalesCount: 1, itemsCount: 1, lastSaleDate: '2026-03-01', lastPaymentDate: '2026-03-02',
      nextDueDate: '2026-03-20', status: 'em_dia', creditLimitExceeded: false,
    },
    sales: [], saleItems: [], payments: [],
    ledgerEntries: [
      { id: 'sale-1', date: '2026-03-01', kind: 'sale', referenceId: 's1', description: 'Venda', details: '=SUM(A1)', dueDate: '2026-03-20', debitCents: 1000, creditCents: 0, runningBalanceCents: 1000 },
    ],
    generatedAtIso: '2026-03-10T10:00:00Z',
  };

  it('gera CSV com BOM e protege células iniciadas com fórmula', () => {
    const csv = buildStatementCsv(statement);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('"\'=SUM(A1)"');
    expect(csv).toContain('Ana');
  });

  it('gera mensagem WhatsApp com empresa, valor e chave Pix', () => {
    const msg = buildWhatsAppDebtSummary(statement, 'Padaria Sol', 'pix@sol.com', new Date(2026, 2, 10, 9));
    expect(msg).toContain('Padaria Sol - Extrato');
    expect(msg).toContain('Ana');
    expect(msg).toContain('10,00');
    expect(msg).toContain('PIX: pix@sol.com');
  });
});
