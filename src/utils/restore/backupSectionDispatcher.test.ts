import { describe, expect, it } from 'vitest';
import { dispatchBackupSection } from '@/src/utils/restore/backupSectionDispatcher';
import { createEmptyBackupResult } from '@/src/utils/restore/csvRestoreHelpers';

describe('backupSectionDispatcher', () => {
  it('despacha seções conhecidas e retorna false para seção desconhecida', () => {
    const warnings: string[] = [];
    const result = createEmptyBackupResult(warnings);

    const handled = dispatchBackupSection('CATEGORIAS', {
      headers: ['id', 'name', 'owner_id', 'created_at_ms', 'updated_at_ms'],
      cells: ['cat-1', 'Padaria', 'u-1', '100', '100'],
      rowNum: 1,
      result,
      warnings,
    });

    expect(handled).toBe(true);
    expect(result.categories).toHaveLength(1);
    expect(result.categories[0].name).toBe('Padaria');

    const unknown = dispatchBackupSection('INEXISTENTE', {
      headers: [],
      cells: [],
      rowNum: 2,
      result,
      warnings,
    });
    expect(unknown).toBe(false);
  });
});
