import {
  doc,
  Timestamp,
  writeBatch,
  type DocumentData,
  type DocumentReference,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { db } from '@/src/services/firebase';
import type {
  AppErrorLogEntry,
  AppErrorSource,
  Customer,
  CustomUnit,
  Ingredient,
  IngredientPriceHistoryEntry,
  KitItem,
  MeasureUnit,
  Payment,
  PlatformAdmin,
  Product,
  ProductCategory,
  RecipeItem,
  Sale,
  SaleItem,
  UserMembership,
  Workspace,
  WorkspaceInvite,
  WorkspaceMember,
  WorkspacePaymentMethod,
  WorkspaceRole,
} from '@/src/types/ledger';
import { isValidKitPricingMode, isValidMeasureUnit } from '@/src/utils/ledger';

export type LedgerCollectionKey =
  | 'products'
  | 'categories'
  | 'customUnits'
  | 'paymentMethods'
  | 'ingredients'
  | 'ingredientPriceHistory'
  | 'recipeItems'
  | 'kitItems'
  | 'customers'
  | 'sales'
  | 'saleItems'
  | 'payments';

export type LedgerBatchOp =
  | { kind: 'update'; ref: DocumentReference<DocumentData>; data: Record<string, unknown> }
  | { kind: 'set'; ref: DocumentReference<DocumentData>; data: Record<string, unknown> }
  | { kind: 'delete'; ref: DocumentReference<DocumentData> };

export async function commitChunkedOps(ops: LedgerBatchOp[]): Promise<void> {
  for (let i = 0; i < ops.length; i += 400) {
    const chunk = ops.slice(i, i + 400);
    const batch = writeBatch(db);
    for (const op of chunk) {
      if (op.kind === 'update') {
        batch.update(op.ref, op.data);
      } else if (op.kind === 'set') {
        batch.set(op.ref, op.data);
      } else {
        batch.delete(op.ref);
      }
    }
    await batch.commit();
  }
}

export function ledgerDocRef(basePath: string, collectionName: string, id: string): DocumentReference<DocumentData> {
  return doc(db, basePath, collectionName, id);
}

export function timestampToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (
    val &&
    typeof val === 'object' &&
    'toMillis' in val &&
    typeof (val as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

export function mapPlatformAdminDoc(d: QueryDocumentSnapshot<DocumentData>): PlatformAdmin {
  const data = d.data();
  return {
    id: d.id,
    ownerId: String(data.ownerId ?? ''),
    email: String(data.email ?? '').trim().toLowerCase(),
    label: String(data.label ?? ''),
    createdAtMs: timestampToMs(data.createdAt),
    updatedAtMs: timestampToMs(data.updatedAt),
  };
}

export function mapMembershipDoc(d: QueryDocumentSnapshot<DocumentData>): UserMembership {
  const data = d.data();
  return {
    workspaceId: String(data.workspaceId ?? d.id),
    workspaceName: String(data.workspaceName ?? 'Empresa'),
    role: (data.role as WorkspaceRole) ?? 'viewer',
    joinedAtMs: timestampToMs(data.joinedAt),
  };
}

export function mapWorkspaceDoc(id: string, data: DocumentData): Workspace {
  return {
    id,
    ownerId: String(data.ownerId ?? ''),
    name: String(data.name ?? 'Empresa'),
    pixKey: String(data.pixKey ?? ''),
    createdAtMs: timestampToMs(data.createdAt),
    updatedAtMs: timestampToMs(data.updatedAt),
  };
}

export function mapWorkspaceMemberDoc(
  d: QueryDocumentSnapshot<DocumentData>,
  fallbackWorkspaceId: string
): WorkspaceMember {
  const data = d.data();
  return {
    workspaceId: String(data.workspaceId ?? fallbackWorkspaceId),
    uid: String(data.uid ?? d.id),
    email: String(data.email ?? ''),
    displayName: String(data.displayName ?? ''),
    role: (data.role as WorkspaceRole) ?? 'viewer',
    inviteId: String(data.inviteId ?? ''),
    joinedAtMs: timestampToMs(data.joinedAt),
  };
}

export function mapWorkspaceInviteDoc(d: QueryDocumentSnapshot<DocumentData>): WorkspaceInvite {
  const data = d.data();
  return {
    id: d.id,
    workspaceId: String(data.workspaceId ?? ''),
    workspaceName: String(data.workspaceName ?? 'Empresa'),
    invitedEmail: String(data.invitedEmail ?? ''),
    role: (data.role === 'viewer' ? 'viewer' : 'operator') as WorkspaceInvite['role'],
    invitedByUid: String(data.invitedByUid ?? ''),
    invitedByEmail: String(data.invitedByEmail ?? ''),
    status: (data.status === 'accepted' ? 'accepted' : 'pending') as WorkspaceInvite['status'],
    createdAtMs: timestampToMs(data.createdAt),
  };
}

export function mapCloudErrorLogDoc(
  d: QueryDocumentSnapshot<DocumentData>,
  workspaceId: string
): AppErrorLogEntry {
  const data = d.data();
  return {
    id: d.id,
    workspaceId,
    ownerId: String(data.ownerId ?? ''),
    userEmail: String(data.userEmail ?? ''),
    source: String(data.source ?? 'runtime') as AppErrorSource,
    operation: String(data.operation ?? ''),
    path: String(data.path ?? ''),
    message: String(data.message ?? ''),
    details: String(data.details ?? ''),
    buildId: String(data.buildId ?? ''),
    createdAtMs: timestampToMs(data.createdAt),
    origin: 'cloud',
  };
}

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

export function mapCustomerDoc(d: QueryDocumentSnapshot<DocumentData>): Customer {
  const data = d.data();
  const customer: Customer = {
    id: d.id,
    ownerId: String(data.ownerId ?? ''),
    name: String(data.name ?? ''),
    phone: String(data.phone ?? ''),
    document: String(data.document ?? ''),
    address: String(data.address ?? ''),
    notes: String(data.notes ?? ''),
    creditLimitCents: Number(data.creditLimitCents ?? 0),
    createdAtMs: timestampToMs(data.createdAt),
    updatedAtMs: timestampToMs(data.updatedAt),
  };
  if (typeof data.lastContactDate === 'string' && data.lastContactDate.trim()) {
    customer.lastContactDate = data.lastContactDate.trim();
  }
  if (typeof data.lastContactNote === 'string' && data.lastContactNote.trim()) {
    customer.lastContactNote = data.lastContactNote.trim();
  }
  return customer;
}

export function mapSaleDoc(d: QueryDocumentSnapshot<DocumentData>): Sale {
  const data = d.data();
  const sale: Sale = {
    id: d.id,
    ownerId: String(data.ownerId ?? ''),
    customerId: String(data.customerId ?? ''),
    customerNameSnapshot: String(data.customerNameSnapshot ?? ''),
    saleDate: String(data.saleDate ?? ''),
    dueDate: String(data.dueDate ?? ''),
    discountCents: Number(data.discountCents ?? 0),
    totalCents: Number(data.totalCents ?? 0),
    itemCount: Number(data.itemCount ?? 0),
    status: data.status === 'cancelled' ? 'cancelled' : 'open',
    notes: String(data.notes ?? ''),
    createdAtMs: timestampToMs(data.createdAt),
    updatedAtMs: timestampToMs(data.updatedAt),
  };
  if (typeof data.costTotalCents === 'number' && Number.isFinite(data.costTotalCents)) {
    sale.costTotalCents = Math.round(data.costTotalCents);
  }
  return sale;
}

export function mapSaleItemDoc(d: QueryDocumentSnapshot<DocumentData>): SaleItem {
  const data = d.data();
  const item: SaleItem = {
    id: d.id,
    ownerId: String(data.ownerId ?? ''),
    saleId: String(data.saleId ?? ''),
    customerId: String(data.customerId ?? ''),
    productId: String(data.productId ?? ''),
    productNameSnapshot: String(data.productNameSnapshot ?? ''),
    unitSnapshot: String(data.unitSnapshot ?? 'un'),
    quantity: Number(data.quantity ?? 0),
    unitPriceCents: Number(data.unitPriceCents ?? 0),
    subtotalCents: Number(data.subtotalCents ?? 0),
    saleDate: String(data.saleDate ?? ''),
    dueDate: String(data.dueDate ?? ''),
    createdAtMs: timestampToMs(data.createdAt),
  };
  if (typeof data.unitCostCents === 'number' && Number.isFinite(data.unitCostCents)) {
    item.unitCostCents = Math.round(data.unitCostCents);
  }
  if (typeof data.costSubtotalCents === 'number' && Number.isFinite(data.costSubtotalCents)) {
    item.costSubtotalCents = Math.round(data.costSubtotalCents);
  }
  return item;
}

export function mapPaymentDoc(d: QueryDocumentSnapshot<DocumentData>): Payment {
  const data = d.data();
  return {
    id: d.id,
    ownerId: String(data.ownerId ?? ''),
    customerId: String(data.customerId ?? ''),
    amountCents: Number(data.amountCents ?? 0),
    paymentDate: String(data.paymentDate ?? ''),
    method: (data.method as Payment['method']) ?? 'pix',
    notes: String(data.notes ?? ''),
    createdAtMs: timestampToMs(data.createdAt),
  };
}

export function sortProducts(list: Product[]): Product[] {
  return list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

export function sortCustomUnits(list: CustomUnit[]): CustomUnit[] {
  return list.sort((a, b) => a.code.localeCompare(b.code, 'pt-BR', { sensitivity: 'base' }));
}

export function sortCategories(list: ProductCategory[]): ProductCategory[] {
  return list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }));
}

export function sortPaymentMethods(list: WorkspacePaymentMethod[]): WorkspacePaymentMethod[] {
  return list.sort((a, b) => a.label.localeCompare(b.label, 'pt-BR', { sensitivity: 'base' }));
}

export function sortIngredients(list: Ingredient[]): Ingredient[] {
  return list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }));
}

export function sortIngredientPriceHistory(
  list: IngredientPriceHistoryEntry[]
): IngredientPriceHistoryEntry[] {
  return list.sort((a, b) => b.recordedDate.localeCompare(a.recordedDate) || b.createdAtMs - a.createdAtMs);
}

export function sortRecipeItems(list: RecipeItem[]): RecipeItem[] {
  return list.sort(
    (a, b) =>
      a.ingredientNameSnapshot.localeCompare(b.ingredientNameSnapshot, 'pt-BR', { sensitivity: 'base' }) ||
      a.createdAtMs - b.createdAtMs
  );
}

export function sortKitItems(list: KitItem[]): KitItem[] {
  return list.sort(
    (a, b) =>
      a.componentProductNameSnapshot.localeCompare(b.componentProductNameSnapshot, 'pt-BR', {
        sensitivity: 'base',
      }) || a.createdAtMs - b.createdAtMs
  );
}

export function sortCustomers(list: Customer[]): Customer[] {
  return list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }));
}

export function sortSales(list: Sale[]): Sale[] {
  return list.sort((a, b) => b.saleDate.localeCompare(a.saleDate) || b.createdAtMs - a.createdAtMs);
}

export function sortSaleItems(list: SaleItem[]): SaleItem[] {
  return list.sort((a, b) => b.saleDate.localeCompare(a.saleDate) || b.createdAtMs - a.createdAtMs);
}

export function sortPayments(list: Payment[]): Payment[] {
  return list.sort((a, b) => b.paymentDate.localeCompare(a.paymentDate) || b.createdAtMs - a.createdAtMs);
}
