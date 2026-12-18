/**
 * Serviço de persistência para categorias de produtos da empresa.
 */
import { collection, deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import { commitChunkedOps, type LedgerBatchOp } from '@/src/services/firestoreMappers';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import type { Product, ProductCategory, ProductCategoryInput } from '@/src/types/ledger';
import { validateCategoryInput } from '@/src/utils/ledger';

/** Cria uma nova categoria de produtos. */
export async function createCategoryRecord(
  ctx: LedgerSessionCtx,
  input: ProductCategoryInput
): Promise<ProductCategory> {
  const check = validateCategoryInput(input, Array.from(ctx.maps.categories.values()));
  if (!check.valid) throw new Error(check.errors[0]);

  const basePath = `workspaces/${ctx.workspaceId}`;
  const ref = doc(collection(db, basePath, 'categories'));
  try {
    await setDoc(ref, {
      ownerId: ctx.uid,
      name: check.sanitized.name,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = Date.now();
    const created: ProductCategory = {
      id: ref.id,
      ownerId: ctx.uid,
      name: check.sanitized.name,
      createdAtMs: now,
      updatedAtMs: now,
    };
    ctx.maps.categories.set(ref.id, created);
    ctx.emitters.categories();
    return created;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${basePath}/categories/${ref.id}`);
  }
}

/** Atualiza o nome de uma categoria e sincroniza os produtos vinculados. */
export async function updateCategoryRecord(
  ctx: LedgerSessionCtx,
  categoryId: string,
  input: ProductCategoryInput
): Promise<void> {
  const existing = ctx.maps.categories.get(categoryId);
  if (!existing) throw new Error('Categoria não encontrada.');

  const check = validateCategoryInput(input, Array.from(ctx.maps.categories.values()), categoryId);
  if (!check.valid) throw new Error(check.errors[0]);

  const basePath = `workspaces/${ctx.workspaceId}`;
  const oldNameLower = existing.name.trim().toLowerCase();
  const nextName = check.sanitized.name;
  const now = Date.now();

  const ops: LedgerBatchOp[] = [
    {
      kind: 'update',
      ref: doc(db, basePath, 'categories', categoryId),
      data: { name: nextName, updatedAt: serverTimestamp() },
    },
  ];

  const updatedProductsLocal: Product[] = [];
  if (existing.name !== nextName) {
    for (const prod of ctx.maps.products.values()) {
      if (prod.category.trim().toLowerCase() === oldNameLower) {
        ops.push({
          kind: 'update',
          ref: doc(db, basePath, 'products', prod.id),
          data: { category: nextName, updatedAt: serverTimestamp() },
        });
        updatedProductsLocal.push({ ...prod, category: nextName, updatedAtMs: now });
      }
    }
  }

  try {
    await commitChunkedOps(ops);
    ctx.maps.categories.set(categoryId, { ...existing, name: nextName, updatedAtMs: now });
    for (const prod of updatedProductsLocal) ctx.maps.products.set(prod.id, prod);
    ctx.emitters.categories();
    if (updatedProductsLocal.length > 0) ctx.emitters.products();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${basePath}/categories/${categoryId}`);
  }
}

/** Exclui uma categoria caso não haja produtos vinculados a ela. */
export async function deleteCategoryRecord(
  ctx: LedgerSessionCtx,
  categoryId: string
): Promise<void> {
  const existing = ctx.maps.categories.get(categoryId);
  if (!existing) return;

  const nameLower = existing.name.trim().toLowerCase();
  const usedCount = Array.from(ctx.maps.products.values()).filter(
    (p) => p.category.trim().toLowerCase() === nameLower
  ).length;
  if (usedCount > 0) {
    throw new Error(
      `Há ${usedCount} produto(s) vinculado(s) à categoria "${existing.name}". Renomeie ou mova esses produtos antes de excluir.`
    );
  }

  const basePath = `workspaces/${ctx.workspaceId}`;
  try {
    await deleteDoc(doc(db, basePath, 'categories', categoryId));
    ctx.maps.categories.delete(categoryId);
    ctx.emitters.categories();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${basePath}/categories/${categoryId}`);
  }
}
