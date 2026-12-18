/**
 * Filtros textuais sem acentuação para listas de saldos de clientes.
 */
import type { CustomerBalanceSummary } from '@/src/types/ledger';

function normalizeSearchText(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

/** Filtra saldos de clientes por nome, telefone ou CPF/CNPJ (case/accent-insensitive). */
export function filterCustomerBalancesByQuery(
  balances: CustomerBalanceSummary[],
  rawQuery: string
): CustomerBalanceSummary[] {
  const q = normalizeSearchText(rawQuery);
  if (!q) return balances;
  return balances.filter(({ customer: c }) =>
    normalizeSearchText(c.name).includes(q) ||
    normalizeSearchText(c.phone).includes(q) ||
    normalizeSearchText(c.document).includes(q)
  );
}

/** Filtra saldos de clientes apenas pelo nome (case/accent-insensitive). */
export function filterCustomerBalancesByName(
  balances: CustomerBalanceSummary[],
  rawQuery: string
): CustomerBalanceSummary[] {
  const q = normalizeSearchText(rawQuery);
  if (!q) return balances;
  return balances.filter((item) => normalizeSearchText(item.customer.name).includes(q));
}
