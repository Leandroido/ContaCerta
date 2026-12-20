import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CustomerFormModal } from '@/src/components/CustomerFormModal';
import { useCustomerForm } from '@/src/hooks/useCustomerForm';
import type { Customer, CustomerInput } from '@/src/types/ledger';

function CustomerModalHarness({
  onCreateCustomer = vi.fn(async () => 'cust_new'),
  onUpdateCustomer = vi.fn(async () => undefined),
  onSaved = vi.fn(),
  customerToEdit,
}: {
  onCreateCustomer?: (input: CustomerInput) => Promise<string>;
  onUpdateCustomer?: (customerId: string, input: CustomerInput) => Promise<void>;
  onSaved?: (savedName: string) => void;
  customerToEdit?: Customer;
}) {
  const modal = useCustomerForm({
    persistKey: 'test:customer-form',
    onCreateCustomer,
    onUpdateCustomer,
    onSaved,
  });

  return (
    <div>
      <button type="button" onClick={() => modal.openCreateModal()}>
        Abrir Novo
      </button>
      {customerToEdit && (
        <button type="button" onClick={() => modal.openEditModal(customerToEdit)}>
          Abrir Edição
        </button>
      )}
      <CustomerFormModal
        open={modal.modalOpen}
        editingCustomer={modal.editingCustomer}
        form={modal.form}
        setForm={modal.setForm}
        submitting={modal.submitting}
        formError={modal.formError}
        onClose={modal.closeModal}
        onSubmit={modal.handleSubmit}
      />
    </div>
  );
}

describe('CustomerFormModal + useCustomerForm', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('validates invalid credit limit and submits a new customer payload', async () => {
    const user = userEvent.setup();
    const onCreateCustomer = vi.fn(async () => 'cust_1');
    const onSaved = vi.fn();

    render(<CustomerModalHarness onCreateCustomer={onCreateCustomer} onSaved={onSaved} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Abrir Novo' }));
    expect(screen.getByRole('heading', { name: 'Novo Cliente' })).toBeInTheDocument();

    await user.type(screen.getByPlaceholderText('Ex.: Mariana Oliveira Souza'), 'Ana Paula');
    await user.type(screen.getByPlaceholderText('(11) 99999-0000'), '11988887777');
    await user.type(screen.getByPlaceholderText('000.000.000-00'), '111.222.333-44');
    await user.type(screen.getByPlaceholderText('Rua, número, bairro'), 'Av. Central, 42');
    await user.type(screen.getByPlaceholderText('Dia preferido de acerto, combinados, referências...'), 'Pagar dia 5');
    await user.type(screen.getByPlaceholderText('Deixe vazio para sem limite'), 'abc');
    await user.click(screen.getByRole('button', { name: 'Salvar Cliente' }));

    expect(await screen.findByText(/Informe um limite de crédito válido/)).toBeInTheDocument();
    expect(onCreateCustomer).not.toHaveBeenCalled();

    const limitInput = screen.getByPlaceholderText('Deixe vazio para sem limite');
    await user.clear(limitInput);
    await user.type(limitInput, '500,00');
    await user.click(screen.getByRole('button', { name: 'Salvar Cliente' }));

    await waitFor(() =>
      expect(onCreateCustomer).toHaveBeenCalledWith({
        name: 'Ana Paula',
        phone: '11988887777',
        document: '111.222.333-44',
        address: 'Av. Central, 42',
        creditLimitCents: 50000,
        notes: 'Pagar dia 5',
      })
    );
    expect(onSaved).toHaveBeenCalledWith('Ana Paula');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('opens editing mode prefilled, displays API errors and supports closing', async () => {
    const user = userEvent.setup();
    const onUpdateCustomer = vi.fn().mockRejectedValueOnce(new Error('Falha ao atualizar cliente.'));
    const customer: Customer = {
      id: 'cust_edit',
      ownerId: 'uid_1',
      name: 'Carlos Silva',
      phone: '11999998888',
      document: '123.456.789-00',
      address: 'Rua A, 10',
      creditLimitCents: 12500,
      notes: 'Cliente VIP',
      createdAtMs: 100,
      updatedAtMs: 100,
    };

    render(<CustomerModalHarness onUpdateCustomer={onUpdateCustomer} customerToEdit={customer} />);
    await user.click(screen.getByRole('button', { name: 'Abrir Edição' }));

    expect(screen.getByRole('heading', { name: 'Editar Cliente' })).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Ex.: Mariana Oliveira Souza')).toHaveValue('Carlos Silva');
    expect(screen.getByPlaceholderText('Deixe vazio para sem limite')).toHaveValue('125,00');

    await user.click(screen.getByRole('button', { name: 'Salvar Alterações' }));
    expect(await screen.findByText('Falha ao atualizar cliente.')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
