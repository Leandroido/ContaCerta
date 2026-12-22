import { describe, expect, it } from 'vitest';
import type { WorkspaceBackupPayload } from '@/src/types/databaseBackup';
import { appendSqlInsertStatements } from '@/src/utils/backup/sqlInsertBuilder';

describe('sqlInsertBuilder', () => {
  it('gera comandos INSERT INTO com escape seguro e valores NULL quando opcionais ausentes', () => {
    const payload: WorkspaceBackupPayload = {
      workspace: {
        id: 'ws_1',
        ownerId: 'u1',
        name: "Doceria d'Avó",
        createdAtMs: 100,
        updatedAtMs: 200,
      },
      products: [
        {
          id: 'p1',
          ownerId: 'u1',
          name: 'Pudim',
          sku: 'P1',
          category: 'Sobremesas',
          unit: 'un',
          unitPriceCents: 3000,
          active: true,
          showInSales: true,
          createdAtMs: 100,
          updatedAtMs: 200,
        },
      ],
      customers: [],
      sales: [],
      saleItems: [],
      payments: [],
    };

    const lines: string[] = [];
    appendSqlInsertStatements(lines, payload);
    const sql = lines.join('\n');

    expect(sql).toContain("INSERT INTO workspaces");
    expect(sql).toContain("'Doceria d''Avó'");
    expect(sql).toContain('INSERT INTO products');
    expect(sql).toContain('3000, NULL, NULL, NULL, NULL, FALSE, NULL, TRUE, TRUE');
  });
});
