import { describe, expect, it } from 'vitest';
import {
  buildWorkspaceCsvBackup,
  buildWorkspaceSlug,
  buildWorkspaceSqlBackup,
  type WorkspaceBackupPayload,
} from '@/src/utils/databaseBackup';

const EMPTY_PAYLOAD: WorkspaceBackupPayload = {
  workspace: {
    id: 'ws-1',
    name: 'Padaria Central',
    ownerId: 'u1',
    createdAtMs: 1000,
    updatedAtMs: 1000,
  },
  customUnits: [],
  categories: [],
  paymentMethods: [],
  products: [],
  ingredients: [],
  ingredientPriceHistory: [],
  recipeItems: [],
  kitItems: [],
  customers: [],
  sales: [],
  saleItems: [],
  payments: [],
};

describe('databaseBackup', () => {
  it('gera slug seguro a partir do nome da empresa', () => {
    expect(buildWorkspaceSlug('Padaria São José!')).toBeTruthy();
  });

  it('gera CSV com BOM UTF-8 e cabeçalho da empresa', () => {
    const csv = buildWorkspaceCsvBackup(EMPTY_PAYLOAD);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('BACKUP COMPLETO DO BANCO DE DADOS');
    expect(csv).toContain('Padaria Central');
  });

  it('gera script SQL transacional com resumo dos registros', () => {
    const sql = buildWorkspaceSqlBackup({ ...EMPTY_PAYLOAD, workspace: null });
    expect(sql).toContain('BEGIN;');
    expect(sql).toContain('COMMIT;');
    expect(sql).toContain('-- Empresa: Empresa');
    expect(sql).toContain('0 produto(s), 0 cliente(s), 0 venda(s)');
  });
});
