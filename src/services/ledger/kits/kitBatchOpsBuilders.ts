import { collection, deleteField, doc, serverTimestamp, type DocumentReference } from 'firebase/firestore';
import { db } from '@/src/services/firebase';
import type { LedgerBatchOp } from '@/src/services/firestoreMappers';
import type { KitItem, KitItemInput, KitPricingMode, Product } from '@/src/types/ledger';
import { BLUEPRINT_LIMITS } from '@/src/utils/ledger';

/** Monta a operação de criação ou atualização do documento principal do produto kit. */
export function buildKitProductWriteOp(opts: {
  isEditing: boolean;
  productRef: DocumentReference;
  uid: string;
  baseFields: Record<string, unknown>;
  sanitizedCostPriceCents: number | undefined;
  pricingMode: KitPricingMode;
}): LedgerBatchOp {
  if (opts.isEditing) {
    return {
      kind: 'update',
      ref: opts.productRef,
      data: {
        ...opts.baseFields,
        costPriceCents: opts.sanitizedCostPriceCents !== undefined ? opts.sanitizedCostPriceCents : deleteField(),
        recipeYield: deleteField(),
        recipeNotes: deleteField(),
        recipeCompleted: deleteField(),
        isKit: true,
        kitPricingMode: opts.pricingMode,
        updatedAt: serverTimestamp(),
      },
    };
  }
  const createData: Record<string, unknown> = {
    ownerId: opts.uid,
    ...opts.baseFields,
    isKit: true,
    kitPricingMode: opts.pricingMode,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (opts.sanitizedCostPriceCents !== undefined) createData.costPriceCents = opts.sanitizedCostPriceCents;
  return { kind: 'set', ref: opts.productRef, data: createData };
}

/** Monta as operações de criação dos itens componentes de um kit e retorna os espelhos locais. */
export function buildKitItemCreateOps(opts: {
  basePath: string;
  uid: string;
  kitProductId: string;
  items: KitItemInput[];
  productsById: Map<string, Product>;
  now: number;
}): { ops: LedgerBatchOp[]; createdLocalKitItems: KitItem[] } {
  const ops: LedgerBatchOp[] = [];
  const createdLocalKitItems: KitItem[] = [];

  for (const line of opts.items) {
    const comp = opts.productsById.get(line.componentProductId)!;
    const lineRef = doc(collection(db, opts.basePath, 'kitItems'));
    const cleanQty = Math.round(line.quantity * 10000) / 10000;
    const compNameSnap = comp.name.slice(0, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX);
    const compUnitSnap = comp.unit.slice(0, BLUEPRINT_LIMITS.PRODUCT_UNIT_MAX);

    ops.push({
      kind: 'set',
      ref: lineRef,
      data: {
        ownerId: opts.uid,
        kitProductId: opts.kitProductId,
        componentProductId: comp.id,
        componentProductNameSnapshot: compNameSnap,
        componentUnitSnapshot: compUnitSnap,
        quantity: cleanQty,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });
    createdLocalKitItems.push({
      id: lineRef.id,
      ownerId: opts.uid,
      kitProductId: opts.kitProductId,
      componentProductId: comp.id,
      componentProductNameSnapshot: compNameSnap,
      componentUnitSnapshot: compUnitSnap,
      quantity: cleanQty,
      createdAtMs: opts.now,
      updatedAtMs: opts.now,
    });
  }

  return { ops, createdLocalKitItems };
}
