import { describe, expect, it } from 'vitest';
import type { CustomerBalanceSummary } from '@/src/types/ledger';
import {
  buildQuickChargeWhatsAppUrl,
  buildWhatsAppShareUrl,
  formatPhoneForWhatsApp,
} from '@/src/utils/whatsapp';

const makeSummary = (overrides: Partial<CustomerBalanceSummary>): CustomerBalanceSummary => ({
  customer: {
    id: 'c1',
    ownerId: 'u1',
    name: 'João',
    phone: '(11) 98765-4321',
    document: '',
    address: '',
    notes: '',
    creditLimitCents: 0,
    createdAtMs: 1,
    updatedAtMs: 1,
  },
  totalPurchasedCents: 10000,
  totalPaidCents: 0,
  balanceDueCents: 10000,
  overdueCents: 5000,
  openSalesCount: 1,
  itemsCount: 1,
  lastSaleDate: '2026-12-01',
  lastPaymentDate: null,
  status: 'em_atraso',
  nextDueDate: '2026-12-25',
  creditLimitExceeded: false,
  ...overrides,
});

describe('whatsapp', () => {
  it('normaliza telefones brasileiros e internacionais para wa.me', () => {
    expect(formatPhoneForWhatsApp('(11) 98765-4321')).toBe('5511987654321');
    expect(formatPhoneForWhatsApp('5511987654321')).toBe('5511987654321');
    expect(formatPhoneForWhatsApp('+44 20 7946 0958')).toBe('442079460958');
    expect(formatPhoneForWhatsApp('1234')).toBeNull();
    expect(formatPhoneForWhatsApp('')).toBeNull();
  });

  it('monta URL com e sem número de telefone', () => {
    expect(buildWhatsAppShareUrl('5511999999999', 'Oi!')).toBe('https://wa.me/5511999999999?text=Oi!');
    expect(buildWhatsAppShareUrl(null, 'Oi!')).toBe('https://wa.me/?text=Oi!');
  });

  it('gera mensagem de cobrança para atraso, vencimento próximo e sem vencimento com Pix', () => {
    const overdueUrl = buildQuickChargeWhatsAppUrl(makeSummary({ status: 'em_atraso' }), 'Loja Sol', 'pix@sol.com');
    const overdueMsg = decodeURIComponent(overdueUrl.split('text=')[1]);
    expect(overdueMsg).toContain('em atraso');
    expect(overdueMsg).toContain('Chave Pix para pagamento: pix@sol.com');

    const dueUrl = buildQuickChargeWhatsAppUrl(makeSummary({ status: 'em_dia', nextDueDate: '2026-12-25' }), '  ');
    const dueMsg = decodeURIComponent(dueUrl.split('text=')[1]);
    expect(dueMsg).toContain('ContaCerta');
    expect(dueMsg).toContain('vencimento em 25/12/2026');

    const openUrl = buildQuickChargeWhatsAppUrl(makeSummary({ status: 'em_dia', nextDueDate: undefined }));
    const openMsg = decodeURIComponent(openUrl.split('text=')[1]);
    expect(openMsg).toContain('saldo em aberto');
    expect(openMsg).not.toContain('vencimento em');
  });
});
