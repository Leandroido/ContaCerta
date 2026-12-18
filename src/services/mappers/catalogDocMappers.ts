import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import { timestampToMs } from '@/src/services/mappers/firestoreBatchHelpers';
import type {
  CustomUnit,
  Product,
  ProductCategory,
  WorkspacePaymentMethod,
} from '@/src/types/ledger';
import { isValidKitPricingMode, isValidMeasureUnit } from '@/src/utils/ledger';

/** Mapeia documento de produto com metadados opcionais de receita e kit. */
export function mapProductDoc(d: QueryDocumentSnapshot<DocumentData>): Product {
  const data = d.data();
  const product: Product = {
    id: d.id,
    ownerId: String(data.ownerId ?? ''),
    name: String(data.name ?? ''),
    sku: String(data.sku ?? ''),
    category: String(data.category ?? 'Geral'),
    unit: String(data.unit ?? 'un'),
    unitPriceCents: Number(data.unitPriceCents ?? 0),
    active: Boolean(data.active),
    showInSales: typeof data.showInSales === 'boolean' ? data.showInSales : true,
    createdAtMs: timestampToMs(data.createdAt),
    updatedAtMs: timestampToMs(data.updatedAt),
  };
  if (typeof data.costPriceCents === 'number' && Number.isFinite(data.costPriceCents)) {
    product.costPriceCents = Math.round(data.costPriceCents);
  }
  if (typeof data.recipeYield === 'number' && Number.isFinite(data.recipeYield) && data.recipeYield > 0) {
    product.recipeYield = Number(data.recipeYield);
  }
  if (typeof data.recipeNotes === 'string' && data.recipeNotes.trim()) {
    product.recipeNotes = data.recipeNotes;
  }
  if (typeof data.recipeCompleted === 'boolean') {
    product.recipeCompleted = data.recipeCompleted;
  }
  if (typeof data.isKit === 'boolean') {
    product.isKit = data.isKit;
  }
  if (typeof data.kitPricingMode === 'string' && isValidKitPricingMode(data.kitPricingMode)) {
    product.kitPricingMode = data.kitPricingMode;
  }
  return product;
}

/** Mapeia documento de unidade personalizada com fator de conversão opcional. */
export function mapCustomUnitDoc(d: QueryDocumentSnapshot<DocumentData>): CustomUnit {
  const data = d.data();
  const unit: CustomUnit = {
    id: d.id,
    ownerId: String(data.ownerId ?? ''),
    code: String(data.code ?? '').trim(),
    label: String(data.label ?? data.code ?? '').trim(),
    createdAtMs: timestampToMs(data.createdAt),
    updatedAtMs: timestampToMs(data.updatedAt),
  };
  if (
    typeof data.conversionQuantity === 'number' &&
    Number.isFinite(data.conversionQuantity) &&
    data.conversionQuantity > 0
  ) {
    unit.conversionQuantity = data.conversionQuantity;
  }
  if (typeof data.conversionBaseUnit === 'string' && isValidMeasureUnit(data.conversionBaseUnit)) {
    unit.conversionBaseUnit = data.conversionBaseUnit;
  }
  return unit;
}

/** Mapeia categoria de produto do catálogo. */
export function mapCategoryDoc(d: QueryDocumentSnapshot<DocumentData>): ProductCategory {
  const data = d.data();
  return {
    id: d.id,
    ownerId: String(data.ownerId ?? ''),
    name: String(data.name ?? '').trim(),
    createdAtMs: timestampToMs(data.createdAt),
    updatedAtMs: timestampToMs(data.updatedAt),
  };
}

/** Mapeia forma de pagamento configurada no workspace. */
export function mapPaymentMethodDoc(d: QueryDocumentSnapshot<DocumentData>): WorkspacePaymentMethod {
  const data = d.data();
  return {
    id: d.id,
    ownerId: String(data.ownerId ?? ''),
    code: String(data.code ?? '').trim(),
    label: String(data.label ?? data.code ?? '').trim(),
    active: typeof data.active === 'boolean' ? data.active : true,
    createdAtMs: timestampToMs(data.createdAt),
    updatedAtMs: timestampToMs(data.updatedAt),
  };
}
