import type {
  Customer,
  CustomUnit,
  Ingredient,
  IngredientPriceHistoryEntry,
  KitItem,
  Payment,
  Product,
  ProductCategory,
  RecipeItem,
  Sale,
  SaleItem,
  WorkspacePaymentMethod,
} from '@/src/types/ledger';

/** Ordena produtos alfabeticamente em pt-BR. */
export function sortProducts(list: Product[]): Product[] {
  return list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

/** Ordena unidades personalizadas pela sigla. */
export function sortCustomUnits(list: CustomUnit[]): CustomUnit[] {
  return list.sort((a, b) => a.code.localeCompare(b.code, 'pt-BR', { sensitivity: 'base' }));
}

/** Ordena categorias de produtos alfabeticamente. */
export function sortCategories(list: ProductCategory[]): ProductCategory[] {
  return list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }));
}

/** Ordena formas de pagamento pelo rótulo exibido. */
export function sortPaymentMethods(list: WorkspacePaymentMethod[]): WorkspacePaymentMethod[] {
  return list.sort((a, b) => a.label.localeCompare(b.label, 'pt-BR', { sensitivity: 'base' }));
}

/** Ordena ingredientes alfabeticamente. */
export function sortIngredients(list: Ingredient[]): Ingredient[] {
  return list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }));
}

/** Ordena histórico de preços da data mais recente para a mais antiga. */
export function sortIngredientPriceHistory(list: IngredientPriceHistoryEntry[]): IngredientPriceHistoryEntry[] {
  return list.sort((a, b) => b.recordedDate.localeCompare(a.recordedDate) || b.createdAtMs - a.createdAtMs);
}

/** Ordena itens de receita pelo nome do ingrediente. */
export function sortRecipeItems(list: RecipeItem[]): RecipeItem[] {
  return list.sort(
    (a, b) =>
      a.ingredientNameSnapshot.localeCompare(b.ingredientNameSnapshot, 'pt-BR', { sensitivity: 'base' }) ||
      a.createdAtMs - b.createdAtMs
  );
}

/** Ordena componentes de kit pelo nome do produto. */
export function sortKitItems(list: KitItem[]): KitItem[] {
  return list.sort(
    (a, b) =>
      a.componentProductNameSnapshot.localeCompare(b.componentProductNameSnapshot, 'pt-BR', {
        sensitivity: 'base',
      }) || a.createdAtMs - b.createdAtMs
  );
}

/** Ordena clientes alfabeticamente. */
export function sortCustomers(list: Customer[]): Customer[] {
  return list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }));
}

/** Ordena vendas da data mais recente para a mais antiga. */
export function sortSales(list: Sale[]): Sale[] {
  return list.sort((a, b) => b.saleDate.localeCompare(a.saleDate) || b.createdAtMs - a.createdAtMs);
}

/** Ordena itens vendidos da data mais recente para a mais antiga. */
export function sortSaleItems(list: SaleItem[]): SaleItem[] {
  return list.sort((a, b) => b.saleDate.localeCompare(a.saleDate) || b.createdAtMs - a.createdAtMs);
}

/** Ordena pagamentos da data mais recente para a mais antiga. */
export function sortPayments(list: Payment[]): Payment[] {
  return list.sort((a, b) => b.paymentDate.localeCompare(a.paymentDate) || b.createdAtMs - a.createdAtMs);
}
