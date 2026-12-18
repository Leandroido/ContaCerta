import { describe, expect, it } from 'vitest';
import type { WorkspaceBackupPayload } from '@/src/types/databaseBackup';
import { appendCsvRecipeKitSections } from '@/src/utils/backup/csvRecipeKitSections';

describe('csvRecipeKitSections', () => {
  it('inclui seções de ingredientes, kits, histórico e receitas quando preenchidas', () => {
    const payload: WorkspaceBackupPayload = {
      workspace: null,
      products: [],
      customers: [],
      sales: [],
      saleItems: [],
      payments: [],
      ingredients: [
        {
          id: 'ing_1',
          ownerId: 'u1',
          name: 'Cacau',
          unit: 'kg',
          packageQuantity: 1,
          packagePriceCents: 3200,
          notes: '',
          createdAtMs: 10,
          updatedAtMs: 10,
        },
      ],
      kitItems: [
        {
          id: 'ki_1',
          ownerId: 'u1',
          kitProductId: 'kit_1',
          componentProductId: 'p1',
          componentProductNameSnapshot: 'Trufa',
          componentUnitSnapshot: 'un',
          quantity: 6,
          createdAtMs: 10,
          updatedAtMs: 10,
        },
      ],
      ingredientPriceHistory: [
        {
          id: 'iph_1',
          ownerId: 'u1',
          ingredientId: 'ing_1',
          ingredientNameSnapshot: 'Cacau',
          unit: 'kg',
          packageQuantity: 1,
          packagePriceCents: 3200,
          recordedDate: '2026-04-01',
          notes: 'Compra',
          createdAtMs: 10,
        },
      ],
      recipeItems: [
        {
          id: 'ri_1',
          ownerId: 'u1',
          productId: 'p1',
          ingredientId: 'ing_1',
          ingredientNameSnapshot: 'Cacau',
          quantity: 0.2,
          unit: 'kg',
          createdAtMs: 10,
          updatedAtMs: 10,
        },
      ],
    };

    const lines: string[] = [];
    appendCsvRecipeKitSections(lines, payload);
    const out = lines.join('\n');

    expect(out).toContain('[INGREDIENTES]');
    expect(out).toContain('[KITS_ITENS]');
    expect(out).toContain('[HISTORICO_PRECOS_INGREDIENTES]');
    expect(out).toContain('[RECEITAS_ITENS]');
    expect(out).toContain('"Cacau"');
    expect(out).toContain('"Trufa"');
  });
});
