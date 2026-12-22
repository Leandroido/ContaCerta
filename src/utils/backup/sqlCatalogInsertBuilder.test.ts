import { describe, expect, it } from 'vitest';
import type { WorkspaceBackupPayload } from '@/src/types/databaseBackup';
import { appendSqlCatalogInsertStatements } from '@/src/utils/backup/sqlCatalogInsertBuilder';

describe('sqlCatalogInsertBuilder', () => {
  it('gera INSERT INTO para catálogos auxiliares, ingredientes, receitas, kits e histórico', () => {
    const payload: WorkspaceBackupPayload = {
      workspace: null,
      categories: [{ id: 'cat-1', ownerId: 'u1', name: 'Bolos', createdAtMs: 1, updatedAtMs: 1 }],
      customUnits: [{ id: 'u-1', ownerId: 'u1', code: 'cx', label: 'Caixa', conversionQuantity: 12, conversionBaseUnit: 'un', createdAtMs: 1, updatedAtMs: 1 }],
      paymentMethods: [{ id: 'pm-1', ownerId: 'u1', code: 'pix', label: 'Pix', active: true, createdAtMs: 1, updatedAtMs: 1 }],
      ingredients: [{ id: 'ing-1', ownerId: 'u1', name: 'Farinha', unit: 'kg', packageQuantity: 1, packagePriceCents: 600, notes: 'Tipo 1', createdAtMs: 1, updatedAtMs: 1 }],
      recipeItems: [{ id: 'r-1', ownerId: 'u1', productId: 'p-1', ingredientId: 'ing-1', ingredientNameSnapshot: 'Farinha', quantity: 0.5, unit: 'kg', createdAtMs: 1, updatedAtMs: 1 }],
      kitItems: [{ id: 'k-1', ownerId: 'u1', kitProductId: 'kit-1', componentProductId: 'p-1', componentProductNameSnapshot: 'Bolo', componentUnitSnapshot: 'un', quantity: 2, createdAtMs: 1, updatedAtMs: 1 }],
      ingredientPriceHistory: [{ id: 'h-1', ownerId: 'u1', ingredientId: 'ing-1', ingredientNameSnapshot: 'Farinha', unit: 'kg', packageQuantity: 1, packagePriceCents: 550, recordedDate: '2026-04-01', notes: 'Promoção', createdAtMs: 1 }],
      products: [],
      customers: [],
      sales: [],
      saleItems: [],
      payments: [],
    };

    const lines: string[] = [];
    appendSqlCatalogInsertStatements(lines, payload);
    const sql = lines.join('\n');

    expect(sql).toContain('INSERT INTO categories');
    expect(sql).toContain('INSERT INTO custom_units');
    expect(sql).toContain('INSERT INTO payment_methods');
    expect(sql).toContain('INSERT INTO ingredients');
    expect(sql).toContain('INSERT INTO recipe_items');
    expect(sql).toContain('INSERT INTO kit_items');
    expect(sql).toContain('INSERT INTO ingredient_price_history');
  });
});
