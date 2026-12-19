/**
 * Funções auxiliares de lote e integridade referencial para categorias de produtos no Firestore.
 */
import { doc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/src/services/firebase';
import type { LedgerBatchOp } from '@/src/services/firestoreMappers';
import type { Product } from '@/src/types/ledger';

/** Conta quantos produtos estão vinculados a uma categoria pelo nome normalizado. */
export function countCategoryLinkedProducts(
  products: Iterable<Product>,
  categoryName: string
): number {
  const target = categoryName.trim().toLowerCase();
  let count = 0;
  for (const prod of products) {
    if (prod.category.trim().toLowerCase() === target) {
      count += 1;
    }
  }
  return count;
}

/**
 * Monta operações em lote para renomear a categoria e propagar o novo nome aos produtos vinculados.
 */
export function buildCategoryRenameBatchOps(params: {
  basePath: string;
  categoryId: string;
  oldName: string;
  nextName: string;
  products: Iterable<Product>;
  now: number;
}): { ops: LedgerBatchOp[]; updatedProductsLocal: Product[] } {
  const { basePath, categoryId, oldName, nextName, products, now } = params;
  const ts = serverTimestamp();
  const ops: LedgerBatchOp[] = [
    {
      kind: 'update',
      ref: doc(db, basePath, 'categories', categoryId),
      data: { name: nextName, updatedAt: ts },
    },
  ];

  const updatedProductsLocal: Product[] = [];
  if (oldName !== nextName) {
    const oldLower = oldName.trim().toLowerCase();
    for (const prod of products) {
      if (prod.category.trim().toLowerCase() === oldLower) {
        ops.push({
          kind: 'update',
          ref: doc(db, basePath, 'products', prod.id),
          data: { category: nextName, updatedAt: ts },
        });
        updatedProductsLocal.push({ ...prod, category: nextName, updatedAtMs: now });
      }
    }
  }

  return { ops, updatedProductsLocal };
}
