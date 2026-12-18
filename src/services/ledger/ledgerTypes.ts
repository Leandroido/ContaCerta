/**
 * Contratos compartilhados de sessão, mapas em memória e emissores do livro-razão.
 */
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import type { LedgerCollectionKey } from '@/src/services/firestoreMappers';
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

export interface LedgerMaps {
  products: Map<string, Product>;
  categories: Map<string, ProductCategory>;
  customUnits: Map<string, CustomUnit>;
  paymentMethods: Map<string, WorkspacePaymentMethod>;
  ingredients: Map<string, Ingredient>;
  ingredientPriceHistory: Map<string, IngredientPriceHistoryEntry>;
  recipeItems: Map<string, RecipeItem>;
  kitItems: Map<string, KitItem>;
  customers: Map<string, Customer>;
  sales: Map<string, Sale>;
  saleItems: Map<string, SaleItem>;
  payments: Map<string, Payment>;
}

export interface LedgerEmitters {
  products: () => void;
  categories: () => void;
  customUnits: () => void;
  paymentMethods: () => void;
  ingredients: () => void;
  ingredientPriceHistory: () => void;
  recipeItems: () => void;
  kitItems: () => void;
  customers: () => void;
  sales: () => void;
  saleItems: () => void;
  payments: () => void;
}

export interface LedgerSessionCtx {
  uid: string;
  workspaceId: string;
  maps: LedgerMaps;
  emitters: LedgerEmitters;
}

export interface SubscriptionParams {
  workspaceId: string;
  maps: LedgerMaps;
  emitters: LedgerEmitters;
  cursorsMap: Map<string, QueryDocumentSnapshot<DocumentData>>;
  isStale: () => boolean;
  onCollectionLoaded: (key: LedgerCollectionKey) => void;
  onTailSyncDelta: (delta: number) => void;
  onTruncatedHistory: (truncated: boolean) => void;
  onError: (err: Error) => void;
  includeProductionCatalogs?: boolean;
}

/** Cria a estrutura inicial vazia de mapas em memória por coleção. */
export function createEmptyLedgerMaps(): LedgerMaps {
  return {
    products: new Map(),
    categories: new Map(),
    customUnits: new Map(),
    paymentMethods: new Map(),
    ingredients: new Map(),
    ingredientPriceHistory: new Map(),
    recipeItems: new Map(),
    kitItems: new Map(),
    customers: new Map(),
    sales: new Map(),
    saleItems: new Map(),
    payments: new Map(),
  };
}
