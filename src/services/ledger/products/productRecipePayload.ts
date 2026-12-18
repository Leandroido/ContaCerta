/**
 * Validação e montagem do payload de produto com ficha técnica (receita).
 */
import { collection, deleteField, doc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/src/services/firebase';
import type { LedgerBatchOp } from '@/src/services/firestoreMappers';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import type { Product, ProductInput, RecipeItemInput } from '@/src/types/ledger';
import { computeRecipeCostSummary, validateProductInput, validateRecipeLines } from '@/src/utils/ledger';

/** Dados de entrada para salvar produto acompanhado de receita. */
export interface SaveProductWithRecipeInput {
  productId?: string;
  product: ProductInput;
  recipeItems: RecipeItemInput[];
  recipeYield: number;
  recipeNotes?: string;
  recipeCompleted?: boolean;
}

/** Valida produto/receita e constrói a operação principal no Firestore e o registro local. */
export function prepareProductWithRecipeDraft(
  ctx: LedgerSessionCtx,
  opts: SaveProductWithRecipeInput,
  now: number
): { targetProductId: string; isEditing: boolean; productOp: LedgerBatchOp; nextLocalProduct: Product } {
  const existingLocalProduct = opts.productId ? ctx.maps.products.get(opts.productId) : undefined;
  const resolvedShowInSales =
    typeof opts.product.showInSales === 'boolean' ? opts.product.showInSales : (existingLocalProduct?.showInSales ?? true);

  const productCheck = validateProductInput({
    ...opts.product,
    showInSales: resolvedShowInSales,
    recipeNotes: opts.recipeNotes ?? opts.product.recipeNotes,
    recipeCompleted: opts.recipeCompleted ?? opts.product.recipeCompleted,
  });
  if (!productCheck.valid) throw new Error(productCheck.errors[0]);

  const customUnits = Array.from(ctx.maps.customUnits.values());
  const hasRecipe = opts.recipeItems.length > 0;
  const effectiveYield = hasRecipe ? opts.recipeYield : 1;
  if (hasRecipe) {
    const recipeCheck = validateRecipeLines(opts.recipeItems, ctx.maps.ingredients, effectiveYield, customUnits);
    if (!recipeCheck.valid) throw new Error(recipeCheck.errors[0]);
  }

  const summary = hasRecipe
    ? computeRecipeCostSummary(opts.recipeItems, ctx.maps.ingredients, effectiveYield, customUnits)
    : null;
  if (summary && (summary.hasIncompatibleUnits || summary.missingIngredientsCount > 0)) {
    throw new Error('Corrija as unidades incompatíveis ou ingredientes ausentes na receita antes de salvar.');
  }

  const basePath = `workspaces/${ctx.workspaceId}`;
  const isEditing = Boolean(opts.productId);
  const productRef = isEditing ? doc(db, basePath, 'products', opts.productId!) : doc(collection(db, basePath, 'products'));
  const resolvedCostPriceCents = hasRecipe ? summary!.unitCostCents : productCheck.sanitized.costPriceCents;
  const resolvedRecipeYield = hasRecipe ? summary!.recipeYield : undefined;
  const resolvedRecipeNotes = productCheck.sanitized.recipeNotes;
  const resolvedRecipeCompleted = hasRecipe ? Boolean(productCheck.sanitized.recipeCompleted) : undefined;
  const { costPriceCents: _c, recipeYield: _y, recipeNotes: _n, recipeCompleted: _rc, isKit: _k, kitPricingMode: _km, ...baseFields } =
    productCheck.sanitized;

  const productOp: LedgerBatchOp = isEditing
    ? {
        kind: 'update', ref: productRef,
        data: {
          ...baseFields,
          costPriceCents: resolvedCostPriceCents !== undefined ? resolvedCostPriceCents : deleteField(),
          recipeYield: resolvedRecipeYield !== undefined ? resolvedRecipeYield : deleteField(),
          recipeNotes: resolvedRecipeNotes !== undefined ? resolvedRecipeNotes : deleteField(),
          recipeCompleted: resolvedRecipeCompleted !== undefined ? resolvedRecipeCompleted : deleteField(),
          isKit: deleteField(), kitPricingMode: deleteField(), updatedAt: serverTimestamp(),
        },
      }
    : {
        kind: 'set', ref: productRef,
        data: {
          ownerId: ctx.uid, ...baseFields, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
          ...(resolvedCostPriceCents !== undefined ? { costPriceCents: resolvedCostPriceCents } : {}),
          ...(resolvedRecipeYield !== undefined ? { recipeYield: resolvedRecipeYield } : {}),
          ...(resolvedRecipeNotes !== undefined ? { recipeNotes: resolvedRecipeNotes } : {}),
          ...(resolvedRecipeCompleted !== undefined ? { recipeCompleted: resolvedRecipeCompleted } : {}),
        },
      };

  const nextLocalProduct: Product = {
    id: productRef.id, ownerId: existingLocalProduct?.ownerId ?? ctx.uid, ...baseFields,
    showInSales: resolvedShowInSales, costPriceCents: resolvedCostPriceCents, recipeYield: resolvedRecipeYield,
    createdAtMs: existingLocalProduct?.createdAtMs ?? now, updatedAtMs: now,
    ...(resolvedRecipeNotes !== undefined ? { recipeNotes: resolvedRecipeNotes } : {}),
    ...(resolvedRecipeCompleted !== undefined ? { recipeCompleted: resolvedRecipeCompleted } : {}),
  };

  return { targetProductId: productRef.id, isEditing, productOp, nextLocalProduct };
}
