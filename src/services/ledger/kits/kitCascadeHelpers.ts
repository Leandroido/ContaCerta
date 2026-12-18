import { deleteField, doc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/src/services/firebase';
import type { LedgerBatchOp } from '@/src/services/firestoreMappers';
import type { LedgerMaps } from '@/src/services/ledger/ledgerTypes';
import type { KitItem, Product, RecipeItem } from '@/src/types/ledger';

/** Resultado consolidado de operações e estados locais produzidos pelo recálculo de kits. */
export interface KitCascadeResult {
  ops: LedgerBatchOp[];
  updatedKitProducts: Product[];
  updatedKitItems: KitItem[];
}

/** Aplica nos mapas locais as atualizações de kits e componentes retornadas pelo recálculo em cascata. */
export function applyKitCascadeToMaps(maps: LedgerMaps, kitCascade: KitCascadeResult): void {
  for (const kp of kitCascade.updatedKitProducts) maps.products.set(kp.id, kp);
  for (const ki of kitCascade.updatedKitItems) maps.kitItems.set(ki.id, ki);
}

/** Indexa linhas de kits por kit pai, por componente e receitas por produto para busca O(1). */
export function indexKitAndRecipeLines(allKitItems: KitItem[], allRecipeItems: RecipeItem[]) {
  const kitLinesByKitId = new Map<string, KitItem[]>();
  const kitItemsByComponentId = new Map<string, KitItem[]>();
  for (const item of allKitItems) {
    const byKit = kitLinesByKitId.get(item.kitProductId);
    if (byKit) byKit.push(item);
    else kitLinesByKitId.set(item.kitProductId, [item]);

    const byComp = kitItemsByComponentId.get(item.componentProductId);
    if (byComp) byComp.push(item);
    else kitItemsByComponentId.set(item.componentProductId, [item]);
  }

  const recipeLinesByProductId = new Map<string, RecipeItem[]>();
  for (const rec of allRecipeItems) {
    const list = recipeLinesByProductId.get(rec.productId);
    if (list) list.push(rec);
    else recipeLinesByProductId.set(rec.productId, [rec]);
  }

  return { kitLinesByKitId, kitItemsByComponentId, recipeLinesByProductId };
}

/** Cria operação de atualização de custo (`costPriceCents`) de um produto kit no Firestore. */
export function buildKitCostUpdateOp(basePath: string, kitId: string, costPriceCents?: number): LedgerBatchOp {
  return {
    kind: 'update',
    ref: doc(db, basePath, 'products', kitId),
    data: {
      costPriceCents: costPriceCents !== undefined ? costPriceCents : deleteField(),
      updatedAt: serverTimestamp(),
    },
  };
}

/** Cria operação de atualização dos snapshots de nome e unidade de um componente no kit. */
export function buildKitItemSnapshotOp(
  basePath: string,
  itemId: string,
  componentProductNameSnapshot: string,
  componentUnitSnapshot: string
): LedgerBatchOp {
  return {
    kind: 'update',
    ref: doc(db, basePath, 'kitItems', itemId),
    data: { componentProductNameSnapshot, componentUnitSnapshot, updatedAt: serverTimestamp() },
  };
}
