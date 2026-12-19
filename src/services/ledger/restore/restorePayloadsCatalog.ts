import { deleteField } from 'firebase/firestore';
import type {
  CustomUnit,
  Ingredient,
  IngredientPriceHistoryEntry,
  KitItem,
  Product,
  ProductCategory,
  RecipeItem,
  WorkspacePaymentMethod,
} from '@/src/types/ledger';

function assignOptional(
  payload: Record<string, unknown>,
  key: string,
  value: unknown,
  isUpdate: boolean
): void {
  if (value !== undefined) payload[key] = value;
  else if (isUpdate) payload[key] = deleteField();
}

export const toCategoryPayload = (item: ProductCategory): Record<string, unknown> => ({
  name: item.name,
});

/** Converte uma unidade personalizada para payload Firestore removendo conversão ausente em updates. */
export function toCustomUnitPayload(item: CustomUnit, isUpdate: boolean): Record<string, unknown> {
  const payload: Record<string, unknown> = { code: item.code, label: item.label };
  if (item.conversionQuantity && item.conversionBaseUnit) {
    payload.conversionQuantity = item.conversionQuantity;
    payload.conversionBaseUnit = item.conversionBaseUnit;
  } else if (isUpdate) {
    payload.conversionQuantity = deleteField();
    payload.conversionBaseUnit = deleteField();
  }
  return payload;
}

export const toPaymentMethodPayload = (item: WorkspacePaymentMethod): Record<string, unknown> => ({
  code: item.code,
  label: item.label,
  active: item.active,
});

export const toIngredientPayload = (item: Ingredient): Record<string, unknown> => ({
  name: item.name,
  unit: item.unit,
  packageQuantity: item.packageQuantity,
  packagePriceCents: item.packagePriceCents,
  notes: item.notes,
});

/** Converte um produto restaurado para payload Firestore preservando remoção explícita de opcionais. */
export function toProductPayload(item: Product, isUpdate: boolean): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    name: item.name,
    sku: item.sku,
    category: item.category,
    unit: item.unit,
    unitPriceCents: item.unitPriceCents,
    active: item.active,
    showInSales: item.showInSales,
  };
  assignOptional(payload, 'costPriceCents', item.costPriceCents, isUpdate);
  assignOptional(payload, 'recipeYield', item.recipeYield, isUpdate);
  assignOptional(payload, 'recipeNotes', item.recipeNotes, isUpdate);
  assignOptional(payload, 'recipeCompleted', item.recipeCompleted, isUpdate);
  assignOptional(payload, 'isKit', item.isKit, isUpdate);
  assignOptional(payload, 'kitPricingMode', item.kitPricingMode, isUpdate);
  return payload;
}

export const toRecipeItemPayload = (item: RecipeItem): Record<string, unknown> => ({
  productId: item.productId,
  ingredientId: item.ingredientId,
  ingredientNameSnapshot: item.ingredientNameSnapshot,
  quantity: item.quantity,
  unit: item.unit,
});

export const toKitItemPayload = (item: KitItem): Record<string, unknown> => ({
  kitProductId: item.kitProductId,
  componentProductId: item.componentProductId,
  componentProductNameSnapshot: item.componentProductNameSnapshot,
  componentUnitSnapshot: item.componentUnitSnapshot,
  quantity: item.quantity,
});

export const toIngredientPriceHistoryPayload = (
  item: IngredientPriceHistoryEntry
): Record<string, unknown> => ({
  ingredientId: item.ingredientId,
  ingredientNameSnapshot: item.ingredientNameSnapshot,
  unit: item.unit,
  packageQuantity: item.packageQuantity,
  packagePriceCents: item.packagePriceCents,
  recordedDate: item.recordedDate,
  notes: item.notes,
});
