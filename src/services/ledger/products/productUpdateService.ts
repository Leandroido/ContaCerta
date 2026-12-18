/**
 * Atualização de produtos existentes e propagação em cascata para kits dependentes.
 */
import { deleteField, doc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import { commitChunkedOps, type LedgerBatchOp } from '@/src/services/firestoreMappers';
import { applyKitCascadeToMaps, collectAffectedKitUpdates } from '@/src/services/ledger/kitCostCascade';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import type { Product, ProductInput } from '@/src/types/ledger';
import { validateProductInput } from '@/src/utils/ledger';

/** Atualiza um produto e propaga alterações para kits dependentes. */
export async function updateProductRecord(
  ctx: LedgerSessionCtx,
  productId: string,
  input: ProductInput
): Promise<void> {
  const existingProd = ctx.maps.products.get(productId);
  const resolvedShowInSales =
    typeof input.showInSales === 'boolean' ? input.showInSales : (existingProd?.showInSales ?? true);
  const check = validateProductInput({ ...input, showInSales: resolvedShowInSales });
  if (!check.valid) throw new Error(check.errors[0]);

  const basePath = `workspaces/${ctx.workspaceId}`;
  const { costPriceCents, recipeYield, recipeNotes, recipeCompleted, isKit, kitPricingMode, ...baseFields } =
    check.sanitized;
  const updatePayload: Record<string, unknown> = {
    ...baseFields,
    costPriceCents: costPriceCents !== undefined ? costPriceCents : deleteField(),
    recipeYield: recipeYield !== undefined ? recipeYield : deleteField(),
    recipeNotes: recipeNotes !== undefined ? recipeNotes : deleteField(),
    recipeCompleted: recipeCompleted !== undefined ? recipeCompleted : deleteField(),
    isKit: isKit !== undefined ? isKit : deleteField(),
    kitPricingMode: kitPricingMode !== undefined ? kitPricingMode : deleteField(),
    updatedAt: serverTimestamp(),
  };

  const now = Date.now();
  const ops: LedgerBatchOp[] = [
    { kind: 'update', ref: doc(db, basePath, 'products', productId), data: updatePayload },
  ];

  const updatedLocalProduct: Product = {
    id: productId,
    ownerId: existingProd?.ownerId ?? ctx.uid,
    ...baseFields,
    showInSales: resolvedShowInSales,
    createdAtMs: existingProd?.createdAtMs ?? now,
    updatedAtMs: now,
  };
  if (costPriceCents !== undefined) updatedLocalProduct.costPriceCents = costPriceCents;
  if (recipeYield !== undefined) updatedLocalProduct.recipeYield = recipeYield;
  if (recipeNotes !== undefined) updatedLocalProduct.recipeNotes = recipeNotes;
  if (recipeCompleted !== undefined) updatedLocalProduct.recipeCompleted = recipeCompleted;
  if (isKit !== undefined) updatedLocalProduct.isKit = isKit;
  if (kitPricingMode !== undefined) updatedLocalProduct.kitPricingMode = kitPricingMode;

  const nextProductsMap = new Map(ctx.maps.products);
  nextProductsMap.set(productId, updatedLocalProduct);
  const kitCascade = collectAffectedKitUpdates(ctx.maps, nextProductsMap, new Set([productId]), basePath, now);
  ops.push(...kitCascade.ops);

  try {
    await commitChunkedOps(ops);
    ctx.maps.products.set(productId, updatedLocalProduct);
    applyKitCascadeToMaps(ctx.maps, kitCascade);
    ctx.emitters.products();
    if (kitCascade.updatedKitItems.length > 0) ctx.emitters.kitItems();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${basePath}/products/${productId}`);
  }
}
