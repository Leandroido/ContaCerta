import { describe, expect, it } from 'vitest';
import {
  buildWorkspaceCsvBackup,
  buildWorkspaceJsonBackup,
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

  it('gera JSON estruturado com metadados, contagens e fallback de listas opcionais', () => {
    const raw = buildWorkspaceJsonBackup({
      ...EMPTY_PAYLOAD,
      customUnits: undefined,
      ingredientPriceHistory: undefined,
      products: [
        {
          id: 'p-1',
          ownerId: 'u1',
          name: 'Pão',
          sku: 'PAO-1',
          category: 'Padaria',
          unit: 'un',
          unitPriceCents: 100,
          costPriceCents: 50,
          active: true,
          createdAtMs: 1,
          updatedAtMs: 1,
        },
      ],
    });
    const parsed = JSON.parse(raw);

    expect(parsed.format).toBe('contacerta-backup');
    expect(parsed.version).toBe(1);
    expect(parsed.exportedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(parsed.workspace?.name).toBe('Padaria Central');
    expect(parsed.counts.products).toBe(1);
    expect(parsed.counts.customUnits).toBe(0);
    expect(parsed.counts.ingredientPriceHistory).toBe(0);
    expect(parsed.data.customUnits).toEqual([]);
    expect(parsed.data.ingredientPriceHistory).toEqual([]);
    expect(parsed.data.products).toHaveLength(1);
  });

  it('gera script SQL transacional com resumo dos registros', () => {
    const sql = buildWorkspaceSqlBackup({ ...EMPTY_PAYLOAD, workspace: null });
    expect(sql).toContain('BEGIN;');
    expect(sql).toContain('COMMIT;');
    expect(sql).toContain('-- Empresa: Empresa');
    expect(sql).toContain('0 produto(s), 0 cliente(s), 0 venda(s)');
  });
});
