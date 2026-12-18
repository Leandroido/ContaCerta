import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DebtShareModal } from '@/src/components/DebtShareModal';
import { useCustomerDebtShare } from '@/src/hooks/useCustomerDebtShare';
import * as reportExportService from '@/src/services/reportExportService';
import type { Customer, CustomerBalanceSummary, Sale, SaleItem } from '@/src/types/ledger';

const sampleCustomer: Customer = {
  id: 'c_1',
  ownerId: 'u1',
  name: 'Mariana Souza',
  phone: '(11) 98888-7777',
  document: '',
  address: '',
  notes: '',
  creditLimitCents: 0,
  createdAtMs: 1000,
  updatedAtMs: 1000,
};

const sampleBalance: CustomerBalanceSummary = {
  customer: sampleCustomer,
  totalPurchasedCents: 15000,
  totalPaidCents: 0,
  balanceDueCents: 15000,
  overdueCents: 15000,
  openSalesCount: 1,
  itemsCount: 1,
  lastSaleDate: '2026-04-01',
  lastPaymentDate: null,
  nextDueDate: '2026-04-10',
  status: 'em_atraso',
  creditLimitExceeded: false,
};

const sampleSale: Sale = {
  id: 's_1',
  ownerId: 'u1',
  customerId: 'c_1',
  customerNameSnapshot: 'Mariana Souza',
  saleDate: '2026-04-01',
  dueDate: '2026-04-10',
  totalCents: 15000,
  itemCount: 1,
  status: 'open',
  notes: '',
  createdAtMs: 1000,
  updatedAtMs: 1000,
};

const sampleSaleItem: SaleItem = {
  id: 'si_1',
  ownerId: 'u1',
  saleId: 's_1',
  customerId: 'c_1',
  productId: 'p_1',
  productNameSnapshot: 'Bolo Caseiro',
  unitSnapshot: 'un',
  quantity: 1,
  unitPriceCents: 15000,
  subtotalCents: 15000,
  saleDate: '2026-04-01',
  dueDate: '2026-04-10',
  createdAtMs: 1000,
};

function TestDebtShareComponent({
  workspaceName = 'Confeitaria Aurora',
  workspacePixKey = 'pix@aurora.com',
  workspaceLogo = null,
  onRecordContact,
}: {
  workspaceName?: string;
  workspacePixKey?: string;
  workspaceLogo?: string | null;
  onRecordContact?: (customerId: string, contactDate: string, note: string) => Promise<void>;
}) {
  const share = useCustomerDebtShare({
    workspaceName,
    workspaceLogo,
    workspacePixKey,
    balances: [sampleBalance],
    sales: [sampleSale],
    saleItems: [sampleSaleItem],
    payments: [],
    onRecordContact,
  });

  return (
    <div>
      <button
        type="button"
        onClick={() => void share.shareCustomerDebt('c_1')}
        disabled={share.sharingCustomerId === 'c_1'}
      >
        {share.sharingCustomerId === 'c_1' ? 'Gerando...' : 'Cobrar Mariana no WhatsApp'}
      </button>

      {share.actionFeedback && <p>{share.actionFeedback.text}</p>}

      <DebtShareModal
        shareModal={share.shareModal}
        copiedImage={share.copiedImage}
        onClose={share.closeShareModal}
        onCopyImage={share.handleCopyModalImage}
      />
    </div>
  );
}

describe('Compartilhamento de extrato de dívida em imagem via WhatsApp', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('gera imagem do extrato e abre o modal quando o navegador não suporta compartilhamento nativo de arquivos', async () => {
    const user = userEvent.setup();

    const dummyJpgBlob = new Blob(['fake-jpg'], { type: 'image/jpeg' });
    const dummyPngBlob = new Blob(['fake-png'], { type: 'image/png' });

    vi.spyOn(reportExportService, 'renderStatementToShareBlobs').mockResolvedValue({
      jpgBlob: dummyJpgBlob,
      pngBlob: dummyPngBlob,
    });

    // Mock createObjectURL e revokeObjectURL
    const mockObjectUrl = 'blob:http://localhost/test-preview-id';
    const createObjectUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue(mockObjectUrl);
    const revokeObjectUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const onRecordContact = vi.fn().mockResolvedValue(undefined);

    render(<TestDebtShareComponent onRecordContact={onRecordContact} />);

    const button = screen.getByRole('button', { name: 'Cobrar Mariana no WhatsApp' });
    await user.click(button);

    expect(onRecordContact).toHaveBeenCalledWith(
      'c_1',
      expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      'Cobrança WhatsApp'
    );

    expect(reportExportService.renderStatementToShareBlobs).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceName: 'Confeitaria Aurora',
        workspacePixKey: 'pix@aurora.com',
        statement: expect.objectContaining({
          summary: expect.objectContaining({
            customer: expect.objectContaining({ id: 'c_1', name: 'Mariana Souza' }),
            balanceDueCents: 15000,
          }),
        }),
      })
    );

    expect(createObjectUrlSpy).toHaveBeenCalledWith(dummyJpgBlob);

    // Modal aberto com pré-visualização
    expect(await screen.findByText('Compartilhar Relatório no WhatsApp')).toBeInTheDocument();
    expect(screen.getByText(/Imagem gerada para/i)).toHaveTextContent('Mariana Souza');
    expect(screen.getByRole('button', { name: 'Copiar Imagem' })).toBeInTheDocument();

    const waLink = screen.getByRole('link', { name: /Abrir WhatsApp/i });
    expect(waLink).toHaveAttribute('href', expect.stringContaining('https://wa.me/5511988887777?text='));
    const href = decodeURIComponent(waLink.getAttribute('href') ?? '');
    expect(href).toContain('150,00');
    expect(href).toContain('pix@aurora.com');

    // Fechar modal revoga URL
    const closeButton = screen.getByRole('button', { name: 'Fechar' });
    await user.click(closeButton);
    expect(revokeObjectUrlSpy).toHaveBeenCalledWith(mockObjectUrl);
  });

  it('fecha o DebtShareModal ao pressionar a tecla Escape', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <DebtShareModal
        shareModal={{
          customerName: 'Mariana Souza',
          previewUrl: 'blob:http://localhost/test',
          waUrl: 'https://wa.me/5511988887777',
          pngBlob: new Blob(['fake'], { type: 'image/png' }),
          summaryText: 'Resumo de teste',
        }}
        copiedImage={false}
        onClose={onClose}
        onCopyImage={vi.fn()}
      />
    );

    expect(screen.getByText('Compartilhar Relatório no WhatsApp')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('aciona navigator.share diretamente quando suportado pelo dispositivo móvel', async () => {
    const user = userEvent.setup();
    const mockShare = vi.fn().mockResolvedValue(undefined);

    Object.defineProperty(navigator, 'share', {
      value: mockShare,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(navigator, 'canShare', {
      value: vi.fn().mockReturnValue(true),
      configurable: true,
      writable: true,
    });

    vi.spyOn(reportExportService, 'renderStatementToShareBlobs').mockResolvedValue({
      jpgBlob: new Blob(['fake-jpg'], { type: 'image/jpeg' }),
      pngBlob: new Blob(['fake-png'], { type: 'image/png' }),
    });

    const onRecordContact = vi.fn().mockResolvedValue(undefined);
    render(<TestDebtShareComponent onRecordContact={onRecordContact} />);

    await user.click(screen.getByRole('button', { name: 'Cobrar Mariana no WhatsApp' }));

    expect(mockShare).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Relatório — Mariana Souza',
        files: expect.arrayContaining([expect.any(File)]),
      })
    );
    expect(onRecordContact).toHaveBeenCalledWith(
      'c_1',
      expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      'Cobrança WhatsApp'
    );

    // Como o share nativo foi bem-sucedido, o modal e a mensagem de sucesso não são exibidos
    expect(screen.queryByText('Compartilhar Relatório no WhatsApp')).not.toBeInTheDocument();
    expect(screen.queryByText('Relatório compartilhado com sucesso.')).not.toBeInTheDocument();
  });
});
