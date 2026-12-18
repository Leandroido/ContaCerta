import { describe, expect, it } from 'vitest';
import type { WorkspaceBackupPayload } from '@/src/types/databaseBackup';
import { appendCsvFinancialSections } from '@/src/utils/backup/csvFinancialSections';

describe('csvFinancialSections', () => {
  it('gera seções de clientes, vendas, itens vendidos e pagamentos sem linha extra ao final', () => {
    const payload: WorkspaceBackupPayload = {
      workspace: null,
      products: [],
      customers: [
        {
          id: 'c1',
          ownerId: 'u1',
          name: 'Marcos',
          phone: '11999990000',
          document: '',
          address: '',
          notes: '',
          creditLimitCents: 50000,
          lastContactDate: '2026-04-03',
          createdAtMs: 10,
          updatedAtMs: 10,
        },
      ],
      sales: [
        {
          id: 's1',
          ownerId: 'u1',
          customerId: 'c1',
          customerNameSnapshot: 'Marcos',
          saleDate: '2026-04-01',
          dueDate: '2026-05-01',
          totalCents: 2500,
          itemCount: 1,
          status: 'open',
          notes: '',
          createdAtMs: 10,
          updatedAtMs: 10,
        },
      ],
      saleItems: [
        {
          id: 'si1',
          ownerId: 'u1',
          saleId: 's1',
          customerId: 'c1',
          productId: 'p1',
          productNameSnapshot: 'Bolo',
          unitSnapshot: 'un',
          quantity: 1,
          unitPriceCents: 2500,
          subtotalCents: 2500,
          saleDate: '2026-04-01',
          dueDate: '2026-05-01',
          createdAtMs: 10,
        },
      ],
      payments: [
        {
          id: 'pay1',
          ownerId: 'u1',
          customerId: 'c1',
          amountCents: 1000,
          paymentDate: '2026-04-02',
          method: 'pix',
          notes: '',
          createdAtMs: 10,
        },
      ],
    };

    const lines: string[] = [];
    appendCsvFinancialSections(lines, payload);
    const out = lines.join('\n');

    expect(out).toContain('[CLIENTES]');
    expect(out).toContain('[VENDAS]');
    expect(out).toContain('[ITENS_VENDIDOS]');
    expect(out).toContain('[PAGAMENTOS]');
    expect(out).toContain('"2026-04-03"');
    expect(lines[lines.length - 1]).not.toBe('');
  });
});
