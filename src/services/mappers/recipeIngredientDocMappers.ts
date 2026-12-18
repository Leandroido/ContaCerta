import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import { timestampToMs } from '@/src/services/mappers/firestoreBatchHelpers';
import type {
  Ingredient,
  IngredientPriceHistoryEntry,
  KitItem,
  MeasureUnit,
  RecipeItem,
} from '@/src/types/ledger';
import { isValidMeasureUnit } from '@/src/utils/ledger';

/** Mapeia documento de ingrediente/insumo do catálogo. */
export function mapIngredientDoc(d: QueryDocumentSnapshot<DocumentData>): Ingredient {
  const data = d.data();
  const rawUnit = String(data.unit ?? 'un');
  const unit: MeasureUnit = isValidMeasureUnit(rawUnit) ? rawUnit : 'un';
  return {
    id: d.id,
    ownerId: String(data.ownerId ?? ''),
    name: String(data.name ?? ''),
    unit,
    packageQuantity: Number(data.packageQuantity ?? 1),
    packagePriceCents: Number(data.packagePriceCents ?? 0),
    notes: String(data.notes ?? ''),
    createdAtMs: timestampToMs(data.createdAt),
    updatedAtMs: timestampToMs(data.updatedAt),
  };
}

/** Mapeia entrada do histórico de preços de um ingrediente. */
export function mapIngredientPriceHistoryDoc(
  d: QueryDocumentSnapshot<DocumentData>
): IngredientPriceHistoryEntry {
  const data = d.data();
  const rawUnit = String(data.unit ?? 'un');
  const unit: MeasureUnit = isValidMeasureUnit(rawUnit) ? rawUnit : 'un';
  return {
    id: d.id,
    ownerId: String(data.ownerId ?? ''),
    ingredientId: String(data.ingredientId ?? ''),
    ingredientNameSnapshot: String(data.ingredientNameSnapshot ?? ''),
    unit,
    packageQuantity: Number(data.packageQuantity ?? 1),
    packagePriceCents: Number(data.packagePriceCents ?? 0),
    recordedDate: String(data.recordedDate ?? ''),
    notes: String(data.notes ?? ''),
    createdAtMs: timestampToMs(data.createdAt),
  };
}

/** Mapeia item de receita (ficha técnica) de um produto. */
export function mapRecipeItemDoc(d: QueryDocumentSnapshot<DocumentData>): RecipeItem {
  const data = d.data();
  const rawUnit = String(data.unit ?? 'un');
  const unit: MeasureUnit = isValidMeasureUnit(rawUnit) ? rawUnit : 'un';
  return {
    id: d.id,
    ownerId: String(data.ownerId ?? ''),
    productId: String(data.productId ?? ''),
    ingredientId: String(data.ingredientId ?? ''),
    ingredientNameSnapshot: String(data.ingredientNameSnapshot ?? ''),
    quantity: Number(data.quantity ?? 0),
    unit,
    createdAtMs: timestampToMs(data.createdAt),
    updatedAtMs: timestampToMs(data.updatedAt),
  };
}

/** Mapeia componente de um kit/combo de produtos. */
export function mapKitItemDoc(d: QueryDocumentSnapshot<DocumentData>): KitItem {
  const data = d.data();
  return {
    id: d.id,
    ownerId: String(data.ownerId ?? ''),
    kitProductId: String(data.kitProductId ?? ''),
    componentProductId: String(data.componentProductId ?? ''),
    componentProductNameSnapshot: String(data.componentProductNameSnapshot ?? ''),
    componentUnitSnapshot: String(data.componentUnitSnapshot ?? 'un'),
    quantity: Number(data.quantity ?? 1),
    createdAtMs: timestampToMs(data.createdAt),
    updatedAtMs: timestampToMs(data.updatedAt),
  };
}
