import { deleteField } from 'firebase/firestore';
import type { Customer, Payment, Sale, SaleItem } from '@/src/types/ledger';

/** Converte um cliente restaurado para payload Firestore limpando lembretes vazios em atualizações. */
export function toCustomerPayload(item: Customer, isUpdate: boolean): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    name: item.name,
    phone: item.phone,
    document: item.document,
    address: item.address,
    notes: item.notes,
    creditLimitCents: item.creditLimitCents,
  };
  if (item.lastContactDate) payload.lastContactDate = item.lastContactDate;
  else if (isUpdate) payload.lastContactDate = deleteField();
  if (item.lastContactNote) payload.lastContactNote = item.lastContactNote;
  else if (isUpdate) payload.lastContactNote = deleteField();
  return payload;
}

export const toSalePayload = (item: Sale): Record<string, unknown> => ({
  customerId: item.customerId,
  customerNameSnapshot: item.customerNameSnapshot,
  saleDate: item.saleDate,
  dueDate: item.dueDate,
  discountCents: item.discountCents,
  totalCents: item.totalCents,
  itemCount: item.itemCount,
  notes: item.notes,
});

/** Converte item de venda restaurado para payload Firestore com custos congelados opcionais. */
export function toSaleItemPayload(item: SaleItem, isUpdate: boolean): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    saleId: item.saleId,
    customerId: item.customerId,
    productId: item.productId,
    productNameSnapshot: item.productNameSnapshot,
    unitSnapshot: item.unitSnapshot,
    quantity: item.quantity,
    unitPriceCents: item.unitPriceCents,
    subtotalCents: item.subtotalCents,
    saleDate: item.saleDate,
    dueDate: item.dueDate,
  };
  if (item.unitCostCents !== undefined) payload.unitCostCents = item.unitCostCents;
  else if (isUpdate) payload.unitCostCents = deleteField();
  if (item.costSubtotalCents !== undefined) payload.costSubtotalCents = item.costSubtotalCents;
  else if (isUpdate) payload.costSubtotalCents = deleteField();
  return payload;
}

export const toPaymentPayload = (item: Payment): Record<string, unknown> => ({
  customerId: item.customerId,
  amountCents: item.amountCents,
  paymentDate: item.paymentDate,
  method: item.method,
  notes: item.notes,
});
