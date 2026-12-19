import { collection, doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import { resolveCustomerForSale } from '@/src/services/ledger/customerService';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import {
  appendCashSalePaymentOps,
  appendSaleItemBatchOps,
  resolveSaleItemsCost,
} from '@/src/services/ledger/sales/saleBatchHelpers';
import type { SaleInput } from '@/src/types/ledger';
import { BLUEPRINT_LIMITS, validateSaleInput } from '@/src/utils/ledger';

/** Registra uma venda a prazo (ou à vista com baixa automática) congelando custos dos itens. */
export async function createCreditSaleRecord(
  ctx: LedgerSessionCtx,
  input: SaleInput
): Promise<string> {
  const configuredMethods = Array.from(ctx.maps.paymentMethods.values());
  const check = validateSaleInput(input, configuredMethods.length > 0 ? configuredMethods : undefined);
  if (!check.valid) throw new Error(check.errors[0]);

  const customer = await resolveCustomerForSale(ctx, input.customerId);
  if (!customer) throw new Error('Cliente selecionado não encontrado.');

  const batch = writeBatch(db);
  const saleRef = doc(collection(db, 'workspaces', ctx.workspaceId, 'sales'));
  const sanitizedNotes = input.notes.trim().slice(0, BLUEPRINT_LIMITS.SALE_NOTES_MAX);
  const costInfo = resolveSaleItemsCost(ctx.maps, input.items);

  const saleData: Record<string, unknown> = {
    ownerId: ctx.uid,
    customerId: customer.id,
    customerNameSnapshot: customer.name.slice(0, BLUEPRINT_LIMITS.CUSTOMER_NAME_MAX),
    saleDate: input.saleDate,
    dueDate: input.dueDate,
    discountCents: check.discountCents,
    totalCents: check.totalCents,
    itemCount: input.items.length,
    status: 'open',
    notes: sanitizedNotes,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (costInfo.hasAnyCost) saleData.costTotalCents = costInfo.costTotalCents;

  batch.set(saleRef, saleData);
  appendSaleItemBatchOps({
    batch,
    workspaceId: ctx.workspaceId,
    uid: ctx.uid,
    saleId: saleRef.id,
    customerId: customer.id,
    input,
    costInfo,
  });

  const shouldClearCustomerContact =
    input.cashPayment && check.totalCents > 0
      ? appendCashSalePaymentOps({
          batch,
          workspaceId: ctx.workspaceId,
          uid: ctx.uid,
          customer,
          totalCents: check.totalCents,
          saleDate: input.saleDate,
          method: input.cashPayment.method,
          sanitizedNotes,
        })
      : false;

  try {
    await batch.commit();
    if (shouldClearCustomerContact) {
      ctx.maps.customers.set(customer.id, {
        ...customer,
        lastContactDate: undefined,
        lastContactNote: undefined,
        updatedAtMs: Date.now(),
      });
      ctx.emitters.customers();
    }
    return saleRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `workspaces/${ctx.workspaceId}/sales/${saleRef.id}`);
  }
}
