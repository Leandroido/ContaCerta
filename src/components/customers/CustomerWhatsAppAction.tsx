/**
 * Botão ou link de cobrança via WhatsApp compartilhado entre visão móvel e desktop de Clientes.
 */
import { MessageCircle } from 'lucide-react';
import type { CustomerBalanceSummary } from '@/src/types/ledger';
import { buildQuickChargeWhatsAppUrl } from '@/src/utils/whatsapp';

interface CustomerWhatsAppActionProps {
  item: CustomerBalanceSummary;
  workspaceName: string;
  workspacePixKey: string;
  sharingCustomerId?: string | null;
  onShareWhatsApp?: (customerId: string) => void;
  variant: 'mobile' | 'desktop';
}

/** Dispara imagem de cobrança ou abre link direto de WhatsApp para clientes com saldo devedor. */
export function CustomerWhatsAppAction({
  item,
  workspaceName,
  workspacePixKey,
  sharingCustomerId,
  onShareWhatsApp,
  variant,
}: CustomerWhatsAppActionProps) {
  if (item.balanceDueCents <= 0) return null;

  const c = item.customer;
  const className =
    variant === 'mobile'
      ? 'min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-emerald-700 bg-white border border-emerald-200 hover:bg-emerald-50 rounded-lg transition-colors disabled:opacity-50'
      : 'p-1.5 text-emerald-700 hover:bg-emerald-50 rounded-md disabled:opacity-50';

  if (onShareWhatsApp) {
    return (
      <button
        type="button"
        onClick={() => onShareWhatsApp(c.id)}
        disabled={sharingCustomerId === c.id}
        aria-label={`Cobrar ${c.name} no WhatsApp`}
        title="Cobrar no WhatsApp (gerar imagem)"
        className={className}
      >
        <MessageCircle
          className={`w-4 h-4 ${sharingCustomerId === c.id ? 'animate-pulse text-emerald-500' : ''}`}
        />
      </button>
    );
  }

  return (
    <a
      href={buildQuickChargeWhatsAppUrl(item, workspaceName, workspacePixKey)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Cobrar ${c.name} no WhatsApp`}
      title="Cobrar no WhatsApp"
      className={className}
    >
      <MessageCircle className="w-4 h-4" />
    </a>
  );
}
