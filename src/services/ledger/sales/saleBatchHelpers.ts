import { collection, deleteField, doc, serverTimestamp, type WriteBatch } from 'firebase/firestore';
import { db } from '@/src/services/firebase';
import type { LedgerMaps } from '@/src/services/ledger/ledgerTypes';
import type { Customer, SaleInput } from '@/src/types/ledger';
import { BLUEPRINT_LIMITS, buildCashSalePaymentNotes, calculateLineSubtotalCents } from '@/src/utils/ledger';

export interface SaleItemsCostSummary {
  itemPayloads: Array<{ unitCostCents?: number; costSubtotalCents?: number }>;
  hasAnyCost: boolean;
  costTotalCents: number;
}

/** Congela o custo unitário e o subtotal de custo de cada item com base no produto atual. */
export function resolveSaleItemsCost(maps: LedgerMaps, items: SaleInput['items']): SaleItemsCostSummary {
  let hasAnyCost = false;
  let costTotalCents = 0;

  const itemPayloads = items.map((item) => {
    const product = maps.products.get(item.productId);
    const rawUnitCost =
      typeof item.unitCostCents === 'number' && Number.isFinite(item.unitCostCents)
        ? Math.max(0, Math.round(item.unitCostCents))
        : product?.costPriceCents;
    if (rawUnitCost === undefined || !Number.isFinite(rawUnitCost)) return {};

    const unitCostCents = Math.max(0, Math.round(rawUnitCost));
    const costSubtotalCents = calculateLineSubtotalCents(item.quantity, unitCostCents);
    hasAnyCost = true;
    costTotalCents += costSubtotalCents;
    return { unitCostCents, costSubtotalCents };
  });

  return { itemPayloads, hasAnyCost, costTotalCents };
}

/** Adiciona ao lote atômico a criação dos documentos `saleItems` de uma venda. */
export function appendSaleItemBatchOps(opts: {
  batch: WriteBatch;
  workspaceId: string;
  uid: string;
  saleId: string;
  customerId: string;
  input: SaleInput;
  costInfo: SaleItemsCostSummary;
}): void {
  opts.input.items.forEach((item, index) => {
    const itemRef = doc(collection(db, 'workspaces', opts.workspaceId, 'saleItems'));
    const lineCost = opts.costInfo.itemPayloads[index];
    const itemData: Record<string, unknown> = {
      ownerId: opts.uid,
      saleId: opts.saleId,
      customerId: opts.customerId,
      productId: item.productId,
      productNameSnapshot: item.productNameSnapshot.trim().slice(0, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX),
      unitSnapshot: item.unitSnapshot.trim().slice(0, BLUEPRINT_LIMITS.PRODUCT_UNIT_MAX),
      quantity: item.quantity,
      unitPriceCents: Math.round(item.unitPriceCents),
      subtotalCents: calculateLineSubtotalCents(item.quantity, item.unitPriceCents),
      saleDate: opts.input.saleDate,
      dueDate: opts.input.dueDate,
      createdAt: serverTimestamp(),
      ...(lineCost.unitCostCents !== undefined && lineCost.costSubtotalCents !== undefined
        ? { unitCostCents: lineCost.unitCostCents, costSubtotalCents: lineCost.costSubtotalCents }
        : {}),
    };
    opts.batch.set(itemRef, itemData);
  });
}

/** Registra a baixa automática no mesmo lote para vendas à vista e limpa contato de cobrança. */
export function appendCashSalePaymentOps(opts: {
  batch: WriteBatch;
  workspaceId: string;
  uid: string;
  customer: Customer;
  totalCents: number;
  saleDate: string;
  method: NonNullable<SaleInput['cashPayment']>['method'];
  sanitizedNotes: string;
}): boolean {
  opts.batch.set(doc(collection(db, 'workspaces', opts.workspaceId, 'payments')), {
    ownerId: opts.uid,
    customerId: opts.customer.id,
    amountCents: opts.totalCents,
    paymentDate: opts.saleDate,
    method: opts.method,
    notes: buildCashSalePaymentNotes(opts.sanitizedNotes),
    createdAt: serverTimestamp(),
  });

  const shouldClearContact = Boolean(opts.customer.lastContactDate || opts.customer.lastContactNote);
  if (shouldClearContact) {
    opts.batch.update(doc(db, 'workspaces', opts.workspaceId, 'customers', opts.customer.id), {
      lastContactDate: deleteField(),
      lastContactNote: deleteField(),
      updatedAt: serverTimestamp(),
    });
  }
  return shouldClearContact;
}
