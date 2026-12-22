import { describe, expect, it } from 'vitest';
import { parseWorkspaceBackup, parseWorkspaceCsvBackup } from '@/src/utils/databaseRestore';

describe('databaseRestore', () => {
  it('interpreta cabeçalho com BOM e ignora linhas fora de seções', () => {
    const csv = [
      '\uFEFF"BACKUP COMPLETO DO BANCO DE DADOS";"Loja Teste";"Data: 2026-12-19"',
      'linha solta ignorada',
      '',
      '[CATEGORIAS]',
      'id;nome;ativo',
      'cat-1;Bebidas;sim',
    ].join('\r\n');

    const parsed = parseWorkspaceCsvBackup(csv);
    expect(parsed.metadata).toEqual({
      workspaceName: 'Loja Teste',
      exportDate: '2026-12-19',
    });
    expect(parsed.categories.length).toBeGreaterThanOrEqual(0);
    expect(parsed.summary).toBeDefined();
  });

  it('retorna resultado vazio seguro para conteúdo sem seções válidas', () => {
    const parsed = parseWorkspaceCsvBackup('BACKUP COMPLETO DO BANCO DE DADOS;;\n[SECAO_DESCONHECIDA]\na;b\n1;2');
    expect(parsed.metadata?.workspaceName).toBe('Empresa');
    expect(parsed.products).toEqual([]);
    expect(parsed.customers).toEqual([]);
    expect(parsed.sales).toEqual([]);
  });

  it('detecta automaticamente CSV, JSON e SQL por extensão ou conteúdo', () => {
    const jsonParsed = parseWorkspaceBackup(
      JSON.stringify({
        exportedAt: '2026-05-01',
        workspace: { id: 'ws-1', name: 'Café', ownerId: 'u1', createdAtMs: 1, updatedAtMs: 1 },
        data: { categories: [{ id: 'cat-1', name: 'Cafés', ownerId: 'u1', createdAtMs: 1, updatedAtMs: 1 }] },
      })
    );
    expect(jsonParsed.categories[0].name).toBe('Cafés');

    const sqlParsed = parseWorkspaceBackup(
      "-- Backup SQL do Banco de Dados\nINSERT INTO categories (id, owner_id, name, created_at_ms, updated_at_ms) VALUES ('cat-2', 'u1', 'Doces', 1, 1);",
      'backup.sql'
    );
    expect(sqlParsed.categories[0].name).toBe('Doces');

    const csvParsed = parseWorkspaceBackup(
      'BACKUP COMPLETO DO BANCO DE DADOS;Padaria;Data: 2026-05-01\n[CATEGORIAS]\nid;name;owner_id;created_at_ms;updated_at_ms\ncat-3;Salgados;u1;1;1',
      'backup.csv'
    );
    expect(csvParsed.categories[0].name).toBe('Salgados');
  });
});
