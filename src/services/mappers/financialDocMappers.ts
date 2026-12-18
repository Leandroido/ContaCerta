import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import { timestampToMs } from '@/src/services/mappers/firestoreBatchHelpers';
import type { Customer, Payment, Sale, SaleItem } from '@/src/types/ledger';

/** Mapeia documento de cliente com metadados opcionais de último contato. */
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

/** Mapeia venda com custo total congelado opcional. */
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

/** Mapeia item de venda preservando snapshot de custo unitário e subtotal. */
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

/** Mapeia documento de pagamento/recebimento de cliente. */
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
