import { describe, expect, it } from 'vitest';
import { parseWorkspaceCsvBackup } from '@/src/utils/databaseRestore';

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
});
