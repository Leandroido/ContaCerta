/**
 * Montadores internos de operações em lote para itens de receita vinculados a produtos ou kits.
 */
import { collection, doc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/src/services/firebase';
import type { LedgerBatchOp } from '@/src/services/firestoreMappers';
import type { Ingredient, RecipeItem, RecipeItemInput } from '@/src/types/ledger';
import { BLUEPRINT_LIMITS } from '@/src/utils/ledger';

/** Gera operações de criação em lote para linhas de receita e os objetos locais correspondentes. */
export function buildRecipeLineOps(opts: {
  basePath: string;
  uid: string;
  productId: string;
  lines: RecipeItemInput[];
  ingredientsById: Map<string, Ingredient>;
  now: number;
}): { ops: LedgerBatchOp[]; createdLocalRecipeItems: RecipeItem[] } {
  const ops: LedgerBatchOp[] = [];
  const createdLocalRecipeItems: RecipeItem[] = [];

  for (const line of opts.lines) {
    const ing = opts.ingredientsById.get(line.ingredientId)!;
    const lineRef = doc(collection(db, opts.basePath, 'recipeItems'));
    const cleanQty = Math.round(line.quantity * 10000) / 10000;
    const ingName = ing.name.slice(0, BLUEPRINT_LIMITS.INGREDIENT_NAME_MAX);

    ops.push({
      kind: 'set',
      ref: lineRef,
      data: {
        ownerId: opts.uid,
        productId: opts.productId,
        ingredientId: ing.id,
        ingredientNameSnapshot: ingName,
        quantity: cleanQty,
        unit: line.unit,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });

    createdLocalRecipeItems.push({
      id: lineRef.id,
      ownerId: opts.uid,
      productId: opts.productId,
      ingredientId: ing.id,
      ingredientNameSnapshot: ingName,
      quantity: cleanQty,
      unit: line.unit,
      createdAtMs: opts.now,
      updatedAtMs: opts.now,
    });
  }

  return { ops, createdLocalRecipeItems };
}
