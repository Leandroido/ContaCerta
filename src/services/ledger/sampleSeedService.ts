/**
 * Serviço de criação de dados iniciais de demonstração quando a empresa está vazia.
 */
import { collection, doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import { addDaysISO, getTodayISODate } from '@/src/utils/ledger';

/** Semeia dados de demonstração apenas quando a empresa ainda não possui produtos nem clientes. */
export async function seedSampleDataRecords(ctx: LedgerSessionCtx): Promise<void> {
  if (ctx.maps.products.size > 0 || ctx.maps.customers.size > 0) return;

  const batch = writeBatch(db);
  const today = getTodayISODate();
  const past15 = addDaysISO(today, -15);
  const past5 = addDaysISO(today, -5);
  const duePast = addDaysISO(today, -2);
  const dueFuture = addDaysISO(today, 15);
  const basePath = `workspaces/${ctx.workspaceId}`;

  const p1 = doc(collection(db, basePath, 'products'));
  const p2 = doc(collection(db, basePath, 'products'));
  const p3 = doc(collection(db, basePath, 'products'));

  batch.set(p1, {
    ownerId: ctx.uid,
    name: 'Café Torrado Especial 500g',
    sku: 'CAF-500',
    category: 'Mercearia',
    unit: 'pct',
    unitPriceCents: 2890,
    active: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(p2, {
    ownerId: ctx.uid,
    name: 'Azeite Extra Virgem 500ml',
    sku: 'AZE-500',
    category: 'Mercearia',
    unit: 'un',
    unitPriceCents: 4450,
    active: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(p3, {
    ownerId: ctx.uid,
    name: 'Queijo Minas Curado',
    sku: 'QUE-01',
    category: 'Frios',
    unit: 'kg',
    unitPriceCents: 6200,
    active: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const c1 = doc(collection(db, basePath, 'customers'));
  const c2 = doc(collection(db, basePath, 'customers'));

  batch.set(c1, {
    ownerId: ctx.uid,
    name: 'Mariana Oliveira Souza',
    phone: '(11) 98412-3309',
    document: '312.445.890-12',
    address: 'Rua das Acácias, 142 — Centro',
    notes: 'Acerto quinzenal via Pix.',
    creditLimitCents: 50000,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(c2, {
    ownerId: ctx.uid,
    name: 'Carlos Eduardo Mendes',
    phone: '(11) 97220-1184',
    document: '489.110.223-45',
    address: 'Av. Brasil, 890 — Jardim América',
    notes: 'Cliente mensalista.',
    creditLimitCents: 30000,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const s1 = doc(collection(db, basePath, 'sales'));
  const i1 = doc(collection(db, basePath, 'saleItems'));
  const i2 = doc(collection(db, basePath, 'saleItems'));
  batch.set(s1, {
    ownerId: ctx.uid,
    customerId: c1.id,
    customerNameSnapshot: 'Mariana Oliveira Souza',
    saleDate: past15,
    dueDate: dueFuture,
    totalCents: 10230,
    itemCount: 2,
    status: 'open',
    notes: 'Compra de reposição semanal',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(i1, {
    ownerId: ctx.uid,
    saleId: s1.id,
    customerId: c1.id,
    productId: p1.id,
    productNameSnapshot: 'Café Torrado Especial 500g',
    unitSnapshot: 'pct',
    quantity: 2,
    unitPriceCents: 2890,
    subtotalCents: 5780,
    saleDate: past15,
    dueDate: dueFuture,
    createdAt: serverTimestamp(),
  });
  batch.set(i2, {
    ownerId: ctx.uid,
    saleId: s1.id,
    customerId: c1.id,
    productId: p2.id,
    productNameSnapshot: 'Azeite Extra Virgem 500ml',
    unitSnapshot: 'un',
    quantity: 1,
    unitPriceCents: 4450,
    subtotalCents: 4450,
    saleDate: past15,
    dueDate: dueFuture,
    createdAt: serverTimestamp(),
  });

  const s2 = doc(collection(db, basePath, 'sales'));
  const i3 = doc(collection(db, basePath, 'saleItems'));
  batch.set(s2, {
    ownerId: ctx.uid,
    customerId: c2.id,
    customerNameSnapshot: 'Carlos Eduardo Mendes',
    saleDate: past5,
    dueDate: duePast,
    totalCents: 9300,
    itemCount: 1,
    status: 'open',
    notes: 'Encomenda de fim de semana',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(i3, {
    ownerId: ctx.uid,
    saleId: s2.id,
    customerId: c2.id,
    productId: p3.id,
    productNameSnapshot: 'Queijo Minas Curado',
    unitSnapshot: 'kg',
    quantity: 1.5,
    unitPriceCents: 6200,
    subtotalCents: 9300,
    saleDate: past5,
    dueDate: duePast,
    createdAt: serverTimestamp(),
  });

  const pay1 = doc(collection(db, basePath, 'payments'));
  batch.set(pay1, {
    ownerId: ctx.uid,
    customerId: c1.id,
    amountCents: 4000,
    paymentDate: past5,
    method: 'pix',
    notes: 'Abatimento parcial antecipado',
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${basePath}/seed`);
  }
}
