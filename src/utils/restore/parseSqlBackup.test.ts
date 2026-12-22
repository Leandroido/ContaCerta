import { describe, expect, it } from 'vitest';
import { buildWorkspaceSqlBackup, type WorkspaceBackupPayload } from '@/src/utils/databaseBackup';
import { parseWorkspaceSqlBackup } from '@/src/utils/restore/parseSqlBackup';

const PAYLOAD: WorkspaceBackupPayload = {
  workspace: { id: 'ws-1', name: "Padaria D'Ávila", ownerId: 'u1', pixKey: 'pix@davila.com', createdAtMs: 1000, updatedAtMs: 1000 },
  categories: [{ id: 'cat-1', ownerId: 'u1', name: 'Pães', createdAtMs: 10, updatedAtMs: 10 }],
  customUnits: [{ id: 'cu-1', ownerId: 'u1', code: 'dz', label: 'Dúzia', conversionQuantity: 12, conversionBaseUnit: 'un', createdAtMs: 10, updatedAtMs: 10 }],
  paymentMethods: [{ id: 'pm-1', ownerId: 'u1', code: 'pix', label: 'Pix', active: true, createdAtMs: 10, updatedAtMs: 10 }],
  ingredients: [{ id: 'ing-1', ownerId: 'u1', name: 'Farinha', unit: 'kg', packageQuantity: 5, packagePriceCents: 2500, notes: 'Tipo 1', createdAtMs: 10, updatedAtMs: 10 }],
  recipeItems: [{ id: 'rec-1', ownerId: 'u1', productId: 'p-1', ingredientId: 'ing-1', ingredientNameSnapshot: 'Farinha', quantity: 0.5, unit: 'kg', createdAtMs: 10, updatedAtMs: 10 }],
  kitItems: [{ id: 'kit-1', ownerId: 'u1', kitProductId: 'p-kit', componentProductId: 'p-1', componentProductNameSnapshot: "Pão D'Água, especial", componentUnitSnapshot: 'un', quantity: 6, createdAtMs: 10, updatedAtMs: 10 }],
  ingredientPriceHistory: [{ id: 'h-1', ownerId: 'u1', ingredientId: 'ing-1', ingredientNameSnapshot: 'Farinha', unit: 'kg', packageQuantity: 5, packagePriceCents: 2300, recordedDate: '2026-03-20', notes: 'Cotação', createdAtMs: 10 }],
  products: [
    {
      id: 'p-1',
      ownerId: 'u1',
      name: "Pão D'Água, especial",
      sku: 'PAO-1',
      category: 'Pães',
      unit: 'un',
      unitPriceCents: 150,
      costPriceCents: 60,
      recipeYield: 10,
      recipeCompleted: true,
      recipeNotes: 'Forno\n200C',
      active: true,
      showInSales: false,
      createdAtMs: 10,
      updatedAtMs: 10,
    },
  ],
  customers: [
    {
      id: 'c-1',
      ownerId: 'u1',
      name: 'João',
      phone: '11988887777',
      document: '',
      address: 'Rua A\nBairro B',
      notes: 'Cliente vip',
      creditLimitCents: 3000,
      lastContactDate: '2026-04-02',
      lastContactNote: 'Cobrado no WhatsApp',
      createdAtMs: 10,
      updatedAtMs: 10,
    },
  ],
  sales: [
    {
      id: 's-1',
      ownerId: 'u1',
      customerId: 'c-1',
      customerNameSnapshot: 'João',
      saleDate: '2026-04-01',
      dueDate: '2026-04-10',
      discountCents: 50,
      costTotalCents: 120,
      totalCents: 250,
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
      productNameSnapshot: "Pão D'Água, especial",
      unitSnapshot: 'un',
      quantity: 2,
      unitPriceCents: 150,
      subtotalCents: 300,
      unitCostCents: 60,
      costSubtotalCents: 120,
      saleDate: '2026-04-01',
      dueDate: '2026-04-10',
      createdAtMs: 20,
    },
  ],
  payments: [
    { id: 'pay-1', ownerId: 'u1', customerId: 'c-1', amountCents: 100, paymentDate: '2026-04-03', method: 'dinheiro', notes: '', createdAtMs: 30 },
  ],
};

describe('parseSqlBackup', () => {
  it('faz round-trip completo das 13 tabelas preservando aspas, vírgulas, quebras de linha e campos opcionais', () => {
    const sql = buildWorkspaceSqlBackup(PAYLOAD);
    const parsed = parseWorkspaceSqlBackup(sql);

    expect(parsed.metadata?.workspaceName).toBe("Padaria D'Ávila");
    expect(parsed.workspace?.pixKey).toBe('pix@davila.com');
    expect(parsed.categories[0].name).toBe('Pães');
    expect(parsed.customUnits[0].conversionQuantity).toBe(12);
    expect(parsed.paymentMethods[0].code).toBe('pix');
    expect(parsed.ingredients[0].packagePriceCents).toBe(2500);
    expect(parsed.recipeItems[0].quantity).toBe(0.5);
    expect(parsed.kitItems[0].quantity).toBe(6);
    expect(parsed.ingredientPriceHistory[0].recordedDate).toBe('2026-03-20');
    expect(parsed.products[0].name).toBe("Pão D'Água, especial");
    expect(parsed.products[0].recipeYield).toBe(10);
    expect(parsed.products[0].recipeCompleted).toBe(true);
    expect(parsed.products[0].recipeNotes).toBe('Forno\n200C');
    expect(parsed.products[0].showInSales).toBe(false);
    expect(parsed.customers[0].address).toBe('Rua A\nBairro B');
    expect(parsed.customers[0].lastContactDate).toBe('2026-04-02');
    expect(parsed.customers[0].lastContactNote).toBe('Cobrado no WhatsApp');
    expect(parsed.sales[0].costTotalCents).toBe(120);
    expect(parsed.saleItems[0].unitCostCents).toBe(60);
    expect(parsed.saleItems[0].costSubtotalCents).toBe(120);
    expect(parsed.payments[0].amountCents).toBe(100);
    expect(parsed.summary.totalEntities).toBe(12);
    expect(parsed.warnings).toHaveLength(0);
  });

  it('registra aviso para INSERT malformado e ignora tabelas desconhecidas', () => {
    const parsed = parseWorkspaceSqlBackup("INSERT INTO tabela_estranha (id) VALUES ('1');\nINSERT INTO products INVALID;");
    expect(parsed.summary.totalEntities).toBe(0);
    expect(parsed.warnings).toHaveLength(1);
  });
});
