import type { CustomerBalanceSummary } from '@/src/types/ledger';
import { formatBRL, formatDateBR } from '@/src/utils/ledger';

/**
 * Normaliza telefone brasileiro/internacional para o formato de dígitos aceito pelo `wa.me`.
 */
export function formatPhoneForWhatsApp(rawPhone: string): string | null {
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) return null;
  if (digits.length === 10 || digits.length === 11) {
    return `55${digits}`;
  }
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55')) {
    return digits;
  }
  if (digits.length >= 8) {
    return digits;
  }
  return null;
}

/**
 * Monta a URL de compartilhamento do WhatsApp com mensagem pré-preenchida.
 */
export function buildWhatsAppShareUrl(phoneDigits: string | null, message: string): string {
  const encoded = encodeURIComponent(message);
  return phoneDigits ? `https://wa.me/${phoneDigits}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

/**
 * Gera o link de cobrança rápida no WhatsApp incluindo saldo em aberto, atraso/vencimento e chave Pix da empresa.
 */
export function buildQuickChargeWhatsAppUrl(
  item: CustomerBalanceSummary,
  workspaceName = 'ContaCerta',
  workspacePixKey = ''
): string {
  const companyLabel = workspaceName.trim() || 'ContaCerta';
  const amountText = formatBRL(Math.max(0, item.balanceDueCents));
  let message = `Olá, ${item.customer.name}! Aqui é da ${companyLabel}. `;
  if (item.status === 'em_atraso') {
    message += `Identificamos saldo em aberto de ${amountText} (sendo ${formatBRL(item.overdueCents)} em atraso).`;
  } else if (item.nextDueDate) {
    message += `Lembrando do saldo em aberto de ${amountText}, com vencimento em ${formatDateBR(item.nextDueDate)}.`;
  } else {
    message += `Lembrando do saldo em aberto de ${amountText}.`;
  }
  if (workspacePixKey.trim()) {
    message += `\nChave Pix para pagamento: ${workspacePixKey.trim()}`;
  }
  return buildWhatsAppShareUrl(formatPhoneForWhatsApp(item.customer.phone), message);
}
