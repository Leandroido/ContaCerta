import { describe, expect, it } from 'vitest';
import type { WorkspaceBackupPayload } from '@/src/types/databaseBackup';
import { appendCsvProductCatalogSections } from '@/src/utils/backup/csvProductCatalogSections';

describe('csvProductCatalogSections', () => {
  it('serializa empresa, produtos e catálogos auxiliares opcionais em CSV', () => {
    const payload: WorkspaceBackupPayload = {
      workspace: {
        id: 'ws_1',
        ownerId: 'u1',
        name: 'Doceria Sol',
        pixKey: 'pix@sol.com',
        createdAtMs: 100,
        updatedAtMs: 200,
      },
      products: [
        {
          id: 'p1',
          ownerId: 'u1',
          name: 'Trufa',
          sku: 'TR-1',
          category: 'Doces',
          unit: 'un',
          unitPriceCents: 450,
          costPriceCents: 150,
          active: true,
          showInSales: true,
          createdAtMs: 100,
          updatedAtMs: 200,
        },
      ],
      categories: [{ id: 'cat_1', ownerId: 'u1', name: 'Doces', createdAtMs: 100, updatedAtMs: 100 }],
      customUnits: [{ id: 'cu_1', ownerId: 'u1', code: 'cx', label: 'Caixa', createdAtMs: 100, updatedAtMs: 100 }],
      paymentMethods: [{ id: 'pm_1', ownerId: 'u1', code: 'pix', label: 'Pix', active: true, createdAtMs: 100, updatedAtMs: 100 }],
      customers: [],
      sales: [],
      saleItems: [],
      payments: [],
    };

    const lines: string[] = [];
    appendCsvProductCatalogSections(lines, payload);
    const out = lines.join('\n');

    expect(out).toContain('[EMPRESA]');
    expect(out).toContain('"ws_1";"u1";"Doceria Sol";"pix@sol.com"');
    expect(out).toContain('[PRODUTOS]');
    expect(out).toContain('"Trufa"');
    expect(out).toContain('[CATEGORIAS]');
    expect(out).toContain('[UNIDADES_PERSONALIZADAS]');
    expect(out).toContain('[FORMAS_PAGAMENTO]');
  });
});
