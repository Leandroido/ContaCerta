import { describe, expect, it } from 'vitest';
import {
  appendCsvSection,
  buildWorkspaceSlug,
  csvRow,
  escapeCsvCell,
  escapeSqlString,
} from '@/src/utils/backup/backupFormatters';

describe('backupFormatters', () => {
  it('protege células CSV contra injeção de fórmulas e escapa aspas', () => {
    expect(escapeCsvCell('=SUM(A1)')).toBe('"\'=SUM(A1)"');
    expect(escapeCsvCell('+123')).toBe('"\'+123"');
    expect(escapeCsvCell('Bolo "Especial"')).toBe('"Bolo ""Especial"""');
    expect(csvRow(['a', 10, true])).toBe('"a";"10";"true"');
  });

  it('adiciona seção CSV apenas quando há linhas ou includeEmpty está ativo', () => {
    const lines: string[] = [];
    appendCsvSection(lines, '[VAZIA]', ['id'], []);
    expect(lines).toEqual([]);

    appendCsvSection(lines, '[OBRIGATORIA]', ['id'], [], true);
    expect(lines).toEqual(['[OBRIGATORIA]', '"id"', '']);
  });

  it('escapa strings SQL e gera slugs ASCII limpos para nomes de empresa', () => {
    expect(escapeSqlString("Pão d'Água\nLinha2\0")).toBe("'Pão d''Água\\nLinha2'");
    expect(buildWorkspaceSlug('Confeitaria São João!')).toBe('confeitaria-sao-joao');
    expect(buildWorkspaceSlug(undefined)).toBe('empresa');
  });
});
