import { useState } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PaymentModal } from '@/src/components/PaymentModal';
import { SaleModal } from '@/src/components/SaleModal';
import { usePersistOnHide } from '@/src/hooks/usePersistOnHide';
import { CustomersPage } from '@/src/pages/CustomersPage';
import type { CustomerBalanceSummary, Product } from '@/src/types/ledger';

function setDocumentVisibilityState(state: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => state,
  });
}

function triggerVisibilityChange(state: DocumentVisibilityState) {
  setDocumentVisibilityState(state);
  document.dispatchEvent(new Event('visibilitychange'));
}

interface TestDraftState {
  name: string;
  amount: string;
}

function DraftHarness({
  storageKey,
  enabled = true,
}: {
  storageKey: string;
  enabled?: boolean;
}) {
  const [state, setState] = useState<TestDraftState>({ name: '', amount: '' });
  const { clearPersisted } = usePersistOnHide(storageKey, state, setState, { enabled });

  return (
    <div>
      <input
        aria-label="Nome"
        value={state.name}
        onChange={(e) => setState((prev) => ({ ...prev, name: e.target.value }))}
      />
      <input
        aria-label="Valor"
        value={state.amount}
        onChange={(e) => setState((prev) => ({ ...prev, amount: e.target.value }))}
      />
      <button
        type="button"
        onClick={() => {
          clearPersisted();
          setState({ name: '', amount: '' });
        }}
      >
        Limpar
      </button>
    </div>
  );
}

const sampleBalances: CustomerBalanceSummary[] = [
  {
    customer: {
      id: 'cust_1',
      ownerId: 'u1',
      name: 'Maria Oliveira',
      phone: '11999991111',
      document: '',
      address: '',
      creditLimitCents: 0,
      notes: '',
      createdAtMs: 1000,
      updatedAtMs: 1000,
    },
    totalPurchasedCents: 15000,
    totalPaidCents: 0,
    balanceDueCents: 15000,
    overdueCents: 0,
    openSalesCount: 1,
    itemsCount: 2,
    lastSaleDate: '2026-04-01',
    lastPaymentDate: null,
    nextDueDate: '2026-05-01',
    status: 'em_dia',
    creditLimitExceeded: false,
  },
];

const sampleProducts: Product[] = [
  {
    id: 'prod_1',
    ownerId: 'u1',
    name: 'Bolo de Cenoura',
    sku: 'BOL-01',
    category: 'Bolos',
    unit: 'un',
    unitPriceCents: 3500,
    active: true,
    showInSales: true,
    createdAtMs: 1000,
    updatedAtMs: 1000,
  },
];

describe('usePersistOnHide', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    setDocumentVisibilityState('visible');
  });

  afterEach(() => {
    setDocumentVisibilityState('visible');
  });

  it('salva apenas quando visibilityState === hidden, restaura ao montar e limpa a chave em seguida', async () => {
    const user = userEvent.setup();
    const storageKey = 'test:draft:harness';

    const firstMount = render(<DraftHarness storageKey={storageKey} />);
    await user.type(screen.getByLabelText('Nome'), 'Carlos Silva');
    await user.type(screen.getByLabelText('Valor'), '120,50');

    // Enquanto visível, não grava no sessionStorage
    expect(window.sessionStorage.getItem(storageKey)).toBeNull();

    // Dispara visibilitychange ainda visível -> não deve salvar
    triggerVisibilityChange('visible');
    expect(window.sessionStorage.getItem(storageKey)).toBeNull();

    // Usuário alterna de app -> visibilityState === 'hidden' -> deve salvar
    triggerVisibilityChange('hidden');
    expect(window.sessionStorage.getItem(storageKey)).toBe(
      JSON.stringify({ name: 'Carlos Silva', amount: '120,50' })
    );

    // Simula Android encerrando e recarregando o PWA
    firstMount.unmount();
    setDocumentVisibilityState('visible');

    render(<DraftHarness storageKey={storageKey} />);
    expect(screen.getByLabelText('Nome')).toHaveValue('Carlos Silva');
    expect(screen.getByLabelText('Valor')).toHaveValue('120,50');

    // Chave deve ter sido removida após restauração automática
    await waitFor(() => {
      expect(window.sessionStorage.getItem(storageKey)).toBeNull();
    });
  });

  it('clearPersisted remove dados salvos para evitar restauração após envio', async () => {
    const user = userEvent.setup();
    const storageKey = 'test:draft:clear';

    const firstMount = render(<DraftHarness storageKey={storageKey} />);
    await user.type(screen.getByLabelText('Nome'), 'Teste');
    triggerVisibilityChange('hidden');
    expect(window.sessionStorage.getItem(storageKey)).not.toBeNull();

    await user.click(screen.getByRole('button', { name: 'Limpar' }));
    expect(window.sessionStorage.getItem(storageKey)).toBeNull();

    firstMount.unmount();
    render(<DraftHarness storageKey={storageKey} />);
    expect(screen.getByLabelText('Nome')).toHaveValue('');
  });

  it('descarta JSON corrompido no sessionStorage sem quebrar a renderização', () => {
    const storageKey = 'test:draft:corrupt';
    window.sessionStorage.setItem(storageKey, '{json-invalido');

    render(<DraftHarness storageKey={storageKey} />);
    expect(screen.getByLabelText('Nome')).toHaveValue('');
    expect(window.sessionStorage.getItem(storageKey)).toBeNull();
  });

  it('respeita enabled=false sem salvar nem restaurar', async () => {
    const user = userEvent.setup();
    const storageKey = 'test:draft:disabled';
    window.sessionStorage.setItem(storageKey, JSON.stringify({ name: 'Salvo', amount: '10' }));

    render(<DraftHarness storageKey={storageKey} enabled={false} />);
    expect(screen.getByLabelText('Nome')).toHaveValue('');

    await user.type(screen.getByLabelText('Nome'), 'Novo');
    triggerVisibilityChange('hidden');
    // Chave original permanece intacta pois enabled=false
    expect(window.sessionStorage.getItem(storageKey)).toBe(
      JSON.stringify({ name: 'Salvo', amount: '10' })
    );
  });

  it('restaura formulário do PaymentModal ao recarregar após saída para segundo plano e limpa após salvar', async () => {
    const user = userEvent.setup();
    const onCreatePayment = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    const firstMount = render(
      <PaymentModal
        open={true}
        onClose={onClose}
        balances={sampleBalances}
        onCreatePayment={onCreatePayment}
      />
    );

    const amountInput = screen.getByPlaceholderText('Ex.: 100,00');
    const notesInput = screen.getByPlaceholderText('Ex.: Abatimento parcial via Pix');
    await user.clear(amountInput);
    await user.type(amountInput, '75,00');
    await user.type(notesInput, 'Parcela 1');

    triggerVisibilityChange('hidden');
    expect(window.sessionStorage.getItem('contacerta:form:payment')).not.toBeNull();

    firstMount.unmount();
    setDocumentVisibilityState('visible');

    render(
      <PaymentModal
        open={true}
        onClose={onClose}
        balances={sampleBalances}
        onCreatePayment={onCreatePayment}
      />
    );

    expect(screen.getByPlaceholderText('Ex.: 100,00')).toHaveValue('75,00');
    expect(screen.getByPlaceholderText('Ex.: Abatimento parcial via Pix')).toHaveValue('Parcela 1');
    expect(window.sessionStorage.getItem('contacerta:form:payment')).toBeNull();

    await user.click(screen.getByRole('button', { name: /Confirmar Recebimento/i }));
    await waitFor(() => {
      expect(onCreatePayment).toHaveBeenCalledWith(
        expect.objectContaining({
          customerId: 'cust_1',
          amountCents: 7500,
          notes: 'Parcela 1',
        })
      );
    });
    expect(window.sessionStorage.getItem('contacerta:form:payment')).toBeNull();
  });

  it('restaura observações e cliente preenchidos no SaleModal após recarregamento em segundo plano', async () => {
    const user = userEvent.setup();
    const onCreateSale = vi.fn().mockResolvedValue('sale_1');

    const firstMount = render(
      <SaleModal
        open={true}
        onClose={vi.fn()}
        balances={sampleBalances}
        products={sampleProducts}
        onCreateSale={onCreateSale}
      />
    );

    const customerInput = screen.getByLabelText('Buscar cliente');
    await user.type(customerInput, 'Maria');
    await user.click(screen.getByRole('button', { name: /Maria Oliveira/i }));

    const notesInput = screen.getByPlaceholderText(/Retirado pelo portador/i);
    await user.type(notesInput, 'Entregar no portão');

    triggerVisibilityChange('hidden');
    expect(window.sessionStorage.getItem('contacerta:form:sale:new')).not.toBeNull();

    firstMount.unmount();
    setDocumentVisibilityState('visible');

    render(
      <SaleModal
        open={true}
        onClose={vi.fn()}
        balances={sampleBalances}
        products={sampleProducts}
        onCreateSale={onCreateSale}
      />
    );

    expect(screen.getByLabelText('Buscar cliente')).toHaveValue('Maria Oliveira');
    expect(screen.getByPlaceholderText(/Retirado pelo portador/i)).toHaveValue('Entregar no portão');
    expect(window.sessionStorage.getItem('contacerta:form:sale:new')).toBeNull();
  });

  it('reabre modal de cadastro de cliente com os campos preenchidos em CustomersPage após hide + remount', async () => {
    const user = userEvent.setup();

    const firstMount = render(
      <CustomersPage
        loading={false}
        canEdit={true}
        balances={sampleBalances}
        onCreateCustomer={vi.fn()}
        onUpdateCustomer={vi.fn()}
        onDeleteCustomer={vi.fn()}
        onOpenReport={vi.fn()}
        onRecordPayment={vi.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: /Cadastrar Cliente/i }));
    await user.type(screen.getByPlaceholderText('Ex.: Mariana Oliveira Souza'), 'Padaria Central');
    await user.type(screen.getByPlaceholderText('(11) 99999-0000'), '11988887777');

    triggerVisibilityChange('hidden');
    expect(window.sessionStorage.getItem('contacerta:form:customer:customers')).not.toBeNull();

    firstMount.unmount();
    setDocumentVisibilityState('visible');

    render(
      <CustomersPage
        loading={false}
        canEdit={true}
        balances={sampleBalances}
        onCreateCustomer={vi.fn()}
        onUpdateCustomer={vi.fn()}
        onDeleteCustomer={vi.fn()}
        onOpenReport={vi.fn()}
        onRecordPayment={vi.fn()}
      />
    );

    expect(screen.getByPlaceholderText('Ex.: Mariana Oliveira Souza')).toHaveValue('Padaria Central');
    expect(screen.getByPlaceholderText('(11) 99999-0000')).toHaveValue('11988887777');
    expect(window.sessionStorage.getItem('contacerta:form:customer:customers')).toBeNull();
  });
});
