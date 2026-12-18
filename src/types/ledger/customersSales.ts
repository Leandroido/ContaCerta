/**
 * Contratos de clientes, vendas, itens vendidos e pagamentos recebidos.
 */
import type { PaymentMethod } from './catalogUnits';
import type { SaleStatus } from './workspaceAccess';

/** Cliente cadastrado na empresa para controle de vendas a prazo e recebimentos. */
export interface Customer {
  id: string;
  ownerId: string;
  name: string;
  phone: string;
  document: string;
  address: string;
  notes: string;
  /** Limite de crédito em centavos (0 indica sem limite configurado). */
  creditLimitCents: number;
  /** Data ISO (YYYY-MM-DD) do último contato de cobrança registrado. */
  lastContactDate?: string;
  /** Nota resumida do último contato de cobrança realizado. */
  lastContactNote?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

/** Dados de entrada para criação ou edição de cliente. */
export interface CustomerInput {
  name: string;
  phone: string;
  document: string;
  address: string;
  notes: string;
  creditLimitCents: number;
}

/** Cabeçalho de uma venda registrada no livro-razão. */
export interface Sale {
  id: string;
  ownerId: string;
  customerId: string;
  customerNameSnapshot: string;
  saleDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  discountCents?: number;
  /** Custo total apurado no momento da venda para preservar o lucro histórico. */
  costTotalCents?: number;
  totalCents: number;
  itemCount: number;
  status: SaleStatus;
  notes: string;
  createdAtMs: number;
  updatedAtMs: number;
}

/** Item individual pertencente a uma venda (preserva snapshot de preço, unidade e custo histórico). */
export interface SaleItem {
  id: string;
  ownerId: string;
  saleId: string;
  customerId: string;
  productId: string;
  productNameSnapshot: string;
  unitSnapshot: string;
  quantity: number;
  unitPriceCents: number;
  subtotalCents: number;
  unitCostCents?: number;
  costSubtotalCents?: number;
  saleDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  createdAtMs: number;
}

/** Rascunho de linha de produto antes do envio de uma venda. */
export interface SaleLineDraft {
  productId: string;
  productNameSnapshot: string;
  unitSnapshot: string;
  quantity: number;
  unitPriceCents: number;
  unitCostCents?: number;
}

/** Payload completo para registro ou edição de venda (com opção de baixa automática à vista). */
export interface SaleInput {
  customerId: string;
  saleDate: string;
  dueDate: string;
  discountCents?: number;
  notes: string;
  items: SaleLineDraft[];
  cashPayment?: { method: PaymentMethod };
}
