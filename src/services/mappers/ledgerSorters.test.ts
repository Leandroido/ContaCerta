import { describe, expect, it } from 'vitest';
import {
  sortCategories,
  sortCustomers,
  sortCustomUnits,
  sortIngredientPriceHistory,
  sortIngredients,
  sortKitItems,
  sortPaymentMethods,
  sortPayments,
  sortProducts,
  sortRecipeItems,
  sortSaleItems,
  sortSales,
} from '@/src/services/mappers/ledgerSorters';

describe('ledgerSorters', () => {
  it('ordena produtos, clientes e catálogos auxiliares alfabeticamente', () => {
    const products = sortProducts([
      { id: '2', ownerId: 'u', name: 'Zebra', sku: '', category: '', unit: 'un', unitPriceCents: 0, active: true, showInSales: true, createdAtMs: 1, updatedAtMs: 1 },
      { id: '1', ownerId: 'u', name: 'Amora', sku: '', category: '', unit: 'un', unitPriceCents: 0, active: true, showInSales: true, createdAtMs: 1, updatedAtMs: 1 },
    ]);
    expect(products.map((p) => p.name)).toEqual(['Amora', 'Zebra']);

    const customers = sortCustomers([
      { id: '2', ownerId: 'u', name: 'Bruno', phone: '', document: '', address: '', notes: '', creditLimitCents: 0, createdAtMs: 1, updatedAtMs: 1 },
      { id: '1', ownerId: 'u', name: 'Ana', phone: '', document: '', address: '', notes: '', creditLimitCents: 0, createdAtMs: 1, updatedAtMs: 1 },
    ]);
    expect(customers.map((c) => c.name)).toEqual(['Ana', 'Bruno']);

    const units = sortCustomUnits([
      { id: '2', ownerId: 'u', code: 'pct', label: 'Pacote', createdAtMs: 1, updatedAtMs: 1 },
      { id: '1', ownerId: 'u', code: 'CX', label: 'Caixa', createdAtMs: 1, updatedAtMs: 1 },
    ]);
    expect(units.map((u) => u.code)).toEqual(['CX', 'pct']);

    const categories = sortCategories([
      { id: '2', ownerId: 'u', name: 'Salgados', createdAtMs: 1, updatedAtMs: 1 },
      { id: '1', ownerId: 'u', name: 'doces', createdAtMs: 1, updatedAtMs: 1 },
    ]);
    expect(categories.map((c) => c.name)).toEqual(['doces', 'Salgados']);

    const methods = sortPaymentMethods([
      { id: '2', ownerId: 'u', code: 'pix', label: 'Pix', active: true, createdAtMs: 1, updatedAtMs: 1 },
      { id: '1', ownerId: 'u', code: 'din', label: 'dinheiro', active: true, createdAtMs: 1, updatedAtMs: 1 },
    ]);
    expect(methods.map((m) => m.code)).toEqual(['din', 'pix']);

    const ingredients = sortIngredients([
      { id: '2', ownerId: 'u', name: 'Leite', unit: 'lt', packageQuantity: 1, packagePriceCents: 500, notes: '', createdAtMs: 1, updatedAtMs: 1 },
      { id: '1', ownerId: 'u', name: 'açúcar', unit: 'kg', packageQuantity: 1, packagePriceCents: 400, notes: '', createdAtMs: 1, updatedAtMs: 1 },
    ]);
    expect(ingredients.map((i) => i.id)).toEqual(['1', '2']);
  });

  it('ordena receitas e kits por nome com desempate por createdAtMs crescente', () => {
    const recipes = sortRecipeItems([
      { id: 'r2', ownerId: 'u', productId: 'p', ingredientId: 'i1', ingredientNameSnapshot: 'Farinha', quantity: 1, unit: 'kg', createdAtMs: 20, updatedAtMs: 20 },
      { id: 'r1', ownerId: 'u', productId: 'p', ingredientId: 'i1', ingredientNameSnapshot: 'farinha', quantity: 1, unit: 'kg', createdAtMs: 10, updatedAtMs: 10 },
      { id: 'r3', ownerId: 'u', productId: 'p', ingredientId: 'i2', ingredientNameSnapshot: 'Açúcar', quantity: 1, unit: 'kg', createdAtMs: 30, updatedAtMs: 30 },
    ]);
    expect(recipes.map((r) => r.id)).toEqual(['r3', 'r1', 'r2']);

    const kits = sortKitItems([
      { id: 'k2', ownerId: 'u', kitProductId: 'k', componentProductId: 'p1', componentProductNameSnapshot: 'Suco', componentUnitSnapshot: 'un', quantity: 1, createdAtMs: 20, updatedAtMs: 20 },
      { id: 'k1', ownerId: 'u', kitProductId: 'k', componentProductId: 'p1', componentProductNameSnapshot: 'suco', componentUnitSnapshot: 'un', quantity: 1, createdAtMs: 10, updatedAtMs: 10 },
      { id: 'k3', ownerId: 'u', kitProductId: 'k', componentProductId: 'p2', componentProductNameSnapshot: 'Bolo', componentUnitSnapshot: 'un', quantity: 1, createdAtMs: 30, updatedAtMs: 30 },
    ]);
    expect(kits.map((k) => k.id)).toEqual(['k3', 'k1', 'k2']);
  });

  it('ordena vendas, itens, pagamentos e histórico de preços do mais recente ao mais antigo com desempate', () => {
    const sales = sortSales([
      { id: '1', ownerId: 'u', customerId: 'c1', customerNameSnapshot: 'Ana', saleDate: '2026-01-01', dueDate: '2026-01-01', discountCents: 0, totalCents: 100, itemCount: 1, status: 'open', notes: '', createdAtMs: 1, updatedAtMs: 1 },
      { id: '2', ownerId: 'u', customerId: 'c1', customerNameSnapshot: 'Ana', saleDate: '2026-02-01', dueDate: '2026-02-01', discountCents: 0, totalCents: 100, itemCount: 1, status: 'open', notes: '', createdAtMs: 2, updatedAtMs: 2 },
      { id: '3', ownerId: 'u', customerId: 'c1', customerNameSnapshot: 'Ana', saleDate: '2026-02-01', dueDate: '2026-02-01', discountCents: 0, totalCents: 100, itemCount: 1, status: 'open', notes: '', createdAtMs: 5, updatedAtMs: 5 },
    ]);
    expect(sales.map((s) => s.id)).toEqual(['3', '2', '1']);

    const saleItems = sortSaleItems([
      { id: 'si1', ownerId: 'u', saleId: 's1', customerId: 'c1', productId: 'p1', productNameSnapshot: 'Pão', unitSnapshot: 'un', quantity: 1, unitPriceCents: 100, subtotalCents: 100, saleDate: '2026-01-01', dueDate: '2026-01-01', createdAtMs: 1 },
      { id: 'si2', ownerId: 'u', saleId: 's2', customerId: 'c1', productId: 'p1', productNameSnapshot: 'Pão', unitSnapshot: 'un', quantity: 1, unitPriceCents: 100, subtotalCents: 100, saleDate: '2026-02-01', dueDate: '2026-02-01', createdAtMs: 2 },
      { id: 'si3', ownerId: 'u', saleId: 's2', customerId: 'c1', productId: 'p1', productNameSnapshot: 'Pão', unitSnapshot: 'un', quantity: 1, unitPriceCents: 100, subtotalCents: 100, saleDate: '2026-02-01', dueDate: '2026-02-01', createdAtMs: 8 },
    ]);
    expect(saleItems.map((si) => si.id)).toEqual(['si3', 'si2', 'si1']);

    const payments = sortPayments([
      { id: 'pay1', ownerId: 'u', customerId: 'c1', amountCents: 100, paymentDate: '2026-01-01', method: 'pix', notes: '', createdAtMs: 1 },
      { id: 'pay2', ownerId: 'u', customerId: 'c1', amountCents: 100, paymentDate: '2026-02-01', method: 'pix', notes: '', createdAtMs: 2 },
      { id: 'pay3', ownerId: 'u', customerId: 'c1', amountCents: 100, paymentDate: '2026-02-01', method: 'pix', notes: '', createdAtMs: 9 },
    ]);
    expect(payments.map((p) => p.id)).toEqual(['pay3', 'pay2', 'pay1']);

    const history = sortIngredientPriceHistory([
      { id: 'h1', ownerId: 'u', ingredientId: 'i1', ingredientNameSnapshot: 'Leite', unit: 'lt', packageQuantity: 1, packagePriceCents: 400, recordedDate: '2026-01-01', notes: '', createdAtMs: 1 },
      { id: 'h2', ownerId: 'u', ingredientId: 'i1', ingredientNameSnapshot: 'Leite', unit: 'lt', packageQuantity: 1, packagePriceCents: 500, recordedDate: '2026-02-01', notes: '', createdAtMs: 2 },
      { id: 'h3', ownerId: 'u', ingredientId: 'i1', ingredientNameSnapshot: 'Leite', unit: 'lt', packageQuantity: 1, packagePriceCents: 550, recordedDate: '2026-02-01', notes: '', createdAtMs: 7 },
    ]);
    expect(history.map((h) => h.id)).toEqual(['h3', 'h2', 'h1']);
  });
});
