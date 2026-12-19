/**
 * Modelos iniciais de vendas, itens vendidos e pagamentos da carga de demonstração.
 */
import { addDaysISO } from '@/src/utils/ledger';

interface SampleTransactionIds {
  ownerId: string;
  today: string;
  createdAt: unknown;
  productIds: [string, string, string];
  customerIds: [string, string];
  saleIds: [string, string];
}

/** Monta os payloads de vendas, itens de venda e pagamento da carga inicial de exemplo. */
export function buildSampleTransactions({
  ownerId,
  today,
  createdAt,
  productIds: [p1, p2, p3],
  customerIds: [c1, c2],
  saleIds: [s1, s2],
}: SampleTransactionIds) {
  const past15 = addDaysISO(today, -15);
  const past5 = addDaysISO(today, -5);
  const duePast = addDaysISO(today, -2);
  const dueFuture = addDaysISO(today, 15);

  const sales = [
    {
      ownerId, customerId: c1, customerNameSnapshot: 'Mariana Oliveira Souza',
      saleDate: past15, dueDate: dueFuture, totalCents: 10230, itemCount: 2,
      status: 'open', notes: 'Compra de reposição semanal', createdAt, updatedAt: createdAt,
    },
    {
      ownerId, customerId: c2, customerNameSnapshot: 'Carlos Eduardo Mendes',
      saleDate: past5, dueDate: duePast, totalCents: 9300, itemCount: 1,
      status: 'open', notes: 'Encomenda de fim de semana', createdAt, updatedAt: createdAt,
    },
  ];

  const saleItems = [
    {
      ownerId, saleId: s1, customerId: c1, productId: p1,
      productNameSnapshot: 'Café Torrado Especial 500g', unitSnapshot: 'pct',
      quantity: 2, unitPriceCents: 2890, subtotalCents: 5780,
      saleDate: past15, dueDate: dueFuture, createdAt,
    },
    {
      ownerId, saleId: s1, customerId: c1, productId: p2,
      productNameSnapshot: 'Azeite Extra Virgem 500ml', unitSnapshot: 'un',
      quantity: 1, unitPriceCents: 4450, subtotalCents: 4450,
      saleDate: past15, dueDate: dueFuture, createdAt,
    },
    {
      ownerId, saleId: s2, customerId: c2, productId: p3,
      productNameSnapshot: 'Queijo Minas Curado', unitSnapshot: 'kg',
      quantity: 1.5, unitPriceCents: 6200, subtotalCents: 9300,
      saleDate: past5, dueDate: duePast, createdAt,
    },
  ];

  const payment = {
    ownerId, customerId: c1, amountCents: 4000,
    paymentDate: past5, method: 'pix', notes: 'Abatimento parcial antecipado', createdAt,
  };

  return { sales, saleItems, payment };
}
