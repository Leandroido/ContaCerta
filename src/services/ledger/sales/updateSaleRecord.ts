import { deleteField, doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import { resolveCustomerForSale } from '@/src/services/ledger/customerService';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import {
  appendSaleItemBatchOps,
  resolveSaleItemsCost,
} from '@/src/services/ledger/sales/saleBatchHelpers';
import type { SaleInput } from '@/src/types/ledger';
import { pruneCollectionItems } from '@/src/utils/collectionSync';
import { BLUEPRINT_LIMITS, validateSaleInput } from '@/src/utils/ledger';

/** Atualiza uma venda aberta e substitui seus itens de venda em lote atômico. */
export async function updateCreditSaleRecord(
  ctx: LedgerSessionCtx,
  saleId: string,
  input: SaleInput
): Promise<void> {
  const configuredMethods = Array.from(ctx.maps.paymentMethods.values());
  const check = validateSaleInput(input, configuredMethods.length > 0 ? configuredMethods : undefined);
  if (!check.valid) throw new Error(check.errors[0]);

  const existingSale = ctx.maps.sales.get(saleId);
  if (!existingSale) throw new Error('Venda não encontrada.');
  if (existingSale.status === 'cancelled') {
    throw new Error('Vendas canceladas não podem ser editadas.');
  }

  const customer = await resolveCustomerForSale(ctx, input.customerId);
  if (!customer) throw new Error('Cliente selecionado não encontrado.');

  const batch = writeBatch(db);
  const saleRef = doc(db, 'workspaces', ctx.workspaceId, 'sales', saleId);
  const sanitizedNotes = input.notes.trim().slice(0, BLUEPRINT_LIMITS.SALE_NOTES_MAX);
  const costInfo = resolveSaleItemsCost(ctx.maps, input.items);

  batch.update(saleRef, {
    customerId: customer.id,
    customerNameSnapshot: customer.name.slice(0, BLUEPRINT_LIMITS.CUSTOMER_NAME_MAX),
    saleDate: input.saleDate,
    dueDate: input.dueDate,
    discountCents: check.discountCents,
    costTotalCents: costInfo.hasAnyCost ? costInfo.costTotalCents : deleteField(),
    totalCents: check.totalCents,
    itemCount: input.items.length,
    notes: sanitizedNotes,
    updatedAt: serverTimestamp(),
  });

  const removedItemIds: string[] = [];
  for (const oldItem of Array.from(ctx.maps.saleItems.values()).filter((i) => i.saleId === saleId)) {
    removedItemIds.push(oldItem.id);
    batch.delete(doc(db, 'workspaces', ctx.workspaceId, 'saleItems', oldItem.id));
  }

  appendSaleItemBatchOps({
    batch,
    workspaceId: ctx.workspaceId,
    uid: ctx.uid,
    saleId,
    customerId: customer.id,
    input,
    costInfo,
  });

  try {
    await batch.commit();
    pruneCollectionItems(ctx.maps.saleItems, removedItemIds);
    ctx.emitters.saleItems();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workspaces/${ctx.workspaceId}/sales/${saleId}`);
  }
}
