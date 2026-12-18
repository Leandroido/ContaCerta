/**
 * Contratos de pagamentos recebidos de clientes.
 */
import type { PaymentMethod } from './catalogUnits';

/** Pagamento recebido de cliente e abatido do saldo devedor geral (FIFO por vencimento). */
export interface Payment {
  id: string;
  ownerId: string;
  customerId: string;
  amountCents: number;
  paymentDate: string; // YYYY-MM-DD
  method: PaymentMethod;
  notes: string;
  createdAtMs: number;
}

/** Dados de entrada para registro de novo recebimento. */
export interface PaymentInput {
  customerId: string;
  amountCents: number;
  paymentDate: string;
  method: PaymentMethod;
  notes: string;
}
