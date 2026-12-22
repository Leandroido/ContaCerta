import { describe, expect, it } from 'vitest';
import { buildWorkspaceJsonBackup, type WorkspaceBackupPayload } from '@/src/utils/databaseBackup';
import { parseWorkspaceJsonBackup } from '@/src/utils/restore/parseJsonBackup';

const PAYLOAD: WorkspaceBackupPayload = {
  workspace: {
    id: 'ws-1',
    name: 'Padaria Central',
    ownerId: 'u1',
    pixKey: 'padaria@pix.com',
    createdAtMs: 1000,
    updatedAtMs: 1000,
  },
  categories: [{ id: 'cat-1', ownerId: 'u1', name: 'Pães', createdAtMs: 1, updatedAtMs: 1 }],
  customUnits: [],
  paymentMethods: [],
  products: [
    {
      id: 'p-1',
      ownerId: 'u1',
      name: 'Pão Francês',
      sku: 'PF-1',
      category: 'Pães',
      unit: 'un',
      unitPriceCents: 120,
      costPriceCents: 45,
      active: true,
      showInSales: true,
      createdAtMs: 10,
      updatedAtMs: 10,
    },
  ],
  ingredients: [
    {
      id: 'ing-1',
      ownerId: 'u1',
      name: 'Farinha',
      unit: 'kg',
      packageQuantity: 5,
      packagePriceCents: 2500,
      notes: '',
      createdAtMs: 10,
      updatedAtMs: 10,
    },
  ],
  ingredientPriceHistory: [],
  recipeItems: [],
  kitItems: [],
  customers: [
    {
      id: 'c-1',
      ownerId: 'u1',
      name: 'Maria Silva',
      phone: '11999999999',
      document: '',
      address: '',
      notes: '',
      creditLimitCents: 5000,
      createdAtMs: 10,
      updatedAtMs: 10,
    },
  ],
  sales: [
    {
      id: 's-1',
      ownerId: 'u1',
      customerId: 'c-1',
      customerNameSnapshot: 'Maria Silva',
      saleDate: '2026-04-01',
      dueDate: '2026-04-15',
      discountCents: 0,
      totalCents: 240,
      itemCount: 1,
      status: 'open',
      notes: '',
      createdAtMs: 20,
      updatedAtMs: 20,
    },
  ],
  saleItems: [
    {
      id: 'si-1',
      ownerId: 'u1',
      saleId: 's-1',
      customerId: 'c-1',
      productId: 'p-1',
      productNameSnapshot: 'Pão Francês',
      unitSnapshot: 'un',
      quantity: 2,
      unitPriceCents: 120,
      subtotalCents: 240,
      saleDate: '2026-04-01',
      dueDate: '2026-04-15',
      createdAtMs: 20,
    },
  ],
  payments: [
    {
      id: 'pay-1',
      ownerId: 'u1',
      customerId: 'c-1',
      amountCents: 100,
      paymentDate: '2026-04-02',
      method: 'pix',
      notes: 'Parcial',
      createdAtMs: 30,
    },
  ],
};

describe('parseJsonBackup', () => {
  it('faz round-trip completo do backup JSON gerado pelo ContaCerta', () => {
    const json = buildWorkspaceJsonBackup(PAYLOAD);
    const parsed = parseWorkspaceJsonBackup(json);

    expect(parsed.metadata?.workspaceName).toBe('Padaria Central');
    expect(parsed.workspace?.pixKey).toBe('padaria@pix.com');
    expect(parsed.categories).toHaveLength(1);
    expect(parsed.products[0].costPriceCents).toBe(45);
    expect(parsed.ingredients[0].name).toBe('Farinha');
    expect(parsed.customers[0].name).toBe('Maria Silva');
    expect(parsed.sales[0].totalCents).toBe(240);
    expect(parsed.saleItems[0].quantity).toBe(2);
    expect(parsed.payments[0].amountCents).toBe(100);
    expect(parsed.summary.totalEntities).toBe(7);
    expect(parsed.warnings).toHaveLength(0);
  });

  it('rejeita arquivo vazio ou JSON inválido e registra aviso para coleções inválidas', () => {
    expect(() => parseWorkspaceJsonBackup('   ')).toThrow(/vazio/i);
    expect(() => parseWorkspaceJsonBackup('{invalid')).toThrow(/inválido/i);
    expect(() => parseWorkspaceJsonBackup('[]')).toThrow(/não reconhecido/i);

    const parsed = parseWorkspaceJsonBackup(
      JSON.stringify({ products: 'nao-e-lista', customers: [null] })
    );
    expect(parsed.summary.totalEntities).toBe(0);
    expect(parsed.warnings.length).toBeGreaterThanOrEqual(2);
  });
});
