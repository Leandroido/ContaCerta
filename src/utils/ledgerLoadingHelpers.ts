/**
 * Funções puras para flags iniciais, estado de carregamento e detecção de histórico extenso.
 */
import type { LedgerCollectionKey } from '@/src/services/firestoreMappers';
import { FIRESTORE_PAGE_SIZE } from '@/src/utils/collectionSync';

/** Cria o mapa inicial de flags de carregamento das coleções do livro-razão. */
export function createDefaultLoadedFlags(): Record<LedgerCollectionKey, boolean> {
  return {
    products: false,
    categories: false,
    customUnits: false,
    paymentMethods: false,
    ingredients: false,
    ingredientPriceHistory: true,
    recipeItems: false,
    kitItems: false,
    customers: false,
    sales: false,
    saleItems: false,
    payments: false,
  };
}

/** Indica se as coleções essenciais (e opcionais de produção) ainda estão carregando. */
export function isCoreLedgerLoading(
  uid: string | null,
  workspaceId: string | null,
  loadedFlags: Record<LedgerCollectionKey, boolean>,
  includeProductionCatalogs: boolean
): boolean {
  if (!uid || !workspaceId) return false;
  const corePending =
    !loadedFlags.products ||
    !loadedFlags.categories ||
    !loadedFlags.customUnits ||
    !loadedFlags.paymentMethods ||
    !loadedFlags.ingredientPriceHistory ||
    !loadedFlags.customers ||
    !loadedFlags.sales ||
    !loadedFlags.saleItems ||
    !loadedFlags.payments;
  if (corePending) return true;
  if (!includeProductionCatalogs) return false;
  return !loadedFlags.ingredients || !loadedFlags.recipeItems || !loadedFlags.kitItems;
}

/** Indica se os dados principais do painel inicial ainda estão carregando. */
export function isOverviewLedgerLoading(
  uid: string | null,
  workspaceId: string | null,
  loadedFlags: Record<LedgerCollectionKey, boolean>
): boolean {
  if (!uid || !workspaceId) return false;
  return (
    !loadedFlags.customers ||
    !loadedFlags.sales ||
    !loadedFlags.saleItems ||
    !loadedFlags.payments
  );
}

/** Verifica se alguma coleção atingiu o limite de paginação inicial do Firestore. */
export function computeHasLargeHistory(collections: ReadonlyArray<ReadonlyArray<unknown>>): boolean {
  return collections.some((items) => items.length >= FIRESTORE_PAGE_SIZE);
}
