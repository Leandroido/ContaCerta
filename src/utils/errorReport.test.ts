import { describe, expect, it } from 'vitest';
import type { AppErrorLogEntry } from '@/src/types/ledger';
import {
  extractWorkspaceIdFromPath,
  formatErrorLogReport,
  mergeErrorLogs,
} from '@/src/utils/errorReport';

const makeEntry = (overrides: Partial<AppErrorLogEntry>): AppErrorLogEntry => ({
  id: 'e1',
  workspaceId: 'ws1',
  ownerId: 'u1',
  userEmail: 'user@test.com',
  source: 'firestore',
  operation: 'list',
  path: 'workspaces/ws1/sales',
  message: 'Falha',
  details: '',
  buildId: 'b1',
  createdAtMs: 1000,
  origin: 'local',
  ...overrides,
});

describe('errorReport', () => {
  it('extrai workspaceId válido de caminhos do Firestore', () => {
    expect(extractWorkspaceIdFromPath('workspaces/abc_123/sales')).toBe('abc_123');
    expect(extractWorkspaceIdFromPath(' workspaces/ws-9 ')).toBe('ws-9');
    expect(extractWorkspaceIdFromPath('users/u1')).toBeNull();
    expect(extractWorkspaceIdFromPath(null)).toBeNull();
  });

  it('mescla logs sem duplicar IDs, filtra locais por empresa e ordena por data desc', () => {
    const cloud = [makeEntry({ id: 'c1', createdAtMs: 2000, message: 'Cloud' })];
    const local = [
      makeEntry({ id: 'c1', createdAtMs: 9999, message: 'Local duplicado' }),
      makeEntry({ id: 'l1', workspaceId: 'ws1', createdAtMs: 3000, message: 'Local ws1' }),
      makeEntry({ id: 'l2', workspaceId: 'ws2', createdAtMs: 4000, message: 'Local outra ws' }),
    ];

    const merged = mergeErrorLogs(cloud, local, 'ws1');
    expect(merged.map((e) => e.id)).toEqual(['l1', 'c1']);
    expect(merged[1].message).toBe('Cloud');
  });

  it('formata relatório vazio e preenchido', () => {
    expect(formatErrorLogReport([], 'Loja A')).toContain('Nenhum erro registrado.');
    const report = formatErrorLogReport(
      [makeEntry({ details: 'stack info', path: 'workspaces/ws1/sales' })],
      'Loja A'
    );
    expect(report).toContain('ContaCerta — Log de Erros (Loja A)');
    expect(report).toContain('Caminho: workspaces/ws1/sales');
    expect(report).toContain('Detalhes: stack info');
  });
});
