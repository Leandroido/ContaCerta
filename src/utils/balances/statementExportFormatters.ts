/**
 * Formatadores de exportação do extrato individual (CSV compatível com Excel e texto WhatsApp).
 */
import { formatBRL, formatDateBR, getGreetingByHour } from '@/src/utils/formatters';
import type { CustomerStatement } from '@/src/types/ledger';

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** Gera CSV com BOM UTF-8 e separador `;` para o extrato individual de saldo devedor. */
export function buildStatementCsv(statement: CustomerStatement): string {
  const { summary, ledgerEntries } = statement;
  const lines: string[] = [
    ['Relatório Individual de Saldo Devedor', summary.customer.name].map(escapeCsvCell).join(';'),
    ['CPF/CNPJ', summary.customer.document || 'Não informado', 'Telefone', summary.customer.phone || 'Não informado']
      .map(escapeCsvCell).join(';'),
    ['Total a Receber', formatBRL(Math.max(0, summary.balanceDueCents)), 'Total em Atraso', formatBRL(summary.overdueCents)]
      .map(escapeCsvCell).join(';'),
    '',
    ['Data', 'Tipo', 'Descrição', 'Detalhes', 'Vencimento', 'Débito', 'Crédito', 'Saldo Acumulado']
      .map(escapeCsvCell).join(';'),
  ];

  for (const row of ledgerEntries) {
    lines.push(
      [
        formatDateBR(row.date),
        row.kind === 'sale' ? 'Venda' : 'Pagamento',
        row.description,
        row.details,
        row.dueDate ? formatDateBR(row.dueDate) : '—',
        row.debitCents > 0 ? formatBRL(row.debitCents) : '—',
        row.creditCents > 0 ? formatBRL(row.creditCents) : '—',
        formatBRL(row.runningBalanceCents),
      ].map(escapeCsvCell).join(';')
    );
  }

  return '\uFEFF' + lines.join('\n');
}

/** Gera mensagem resumida para envio de cobrança/extrato pelo WhatsApp. */
export function buildWhatsAppDebtSummary(
  statement: CustomerStatement,
  workspaceName?: string,
  workspacePixKeyOrNow?: string | Date,
  nowArg?: Date
): string {
  const company = workspaceName?.trim() || 'Minha Empresa';
  const customerName = statement.summary.customer.name.trim();
  const totalDueCents = Math.max(0, statement.summary.balanceDueCents);
  const pixKey = typeof workspacePixKeyOrNow === 'string' ? workspacePixKeyOrNow.trim() : '';
  const now = workspacePixKeyOrNow instanceof Date ? workspacePixKeyOrNow : (nowArg ?? new Date());
  const greeting = getGreetingByHour(now);
  const greetingLine = customerName
    ? `${greeting}, ${customerName}, tudo bem? Estou enviando seu extrato desse mês. Obrigado!`
    : `${greeting}, tudo bem? Estou enviando seu extrato desse mês. Obrigado!`;

  const lines = [`${company} - Extrato`, '', greetingLine, '', `Valor total: ${formatBRL(totalDueCents)}`];
  if (pixKey) lines.push(`PIX: ${pixKey}`);
  return lines.join('\n');
}
