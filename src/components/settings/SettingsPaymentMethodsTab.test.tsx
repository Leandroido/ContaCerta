import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { SettingsPaymentMethodsTab } from '@/src/components/settings/SettingsPaymentMethodsTab';
import { useSettingsPaymentMethods } from '@/src/hooks/catalogs/useSettingsPaymentMethods';
import type { Payment, WorkspacePaymentMethod, WorkspacePaymentMethodInput } from '@/src/types/ledger';

const basePayment: Payment = {
  id: 'pay_1',
  ownerId: 'uid_1',
  customerId: 'c_1',
  amountCents: 1000,
  paymentDate: '2026-04-10',
  method: 'pix',
  notes: '',
  createdAtMs: 10,
};

function PaymentMethodsHarness({
  initialMethods,
  payments = [],
  onCreate,
  onUpdate,
  onDelete,
}: {
  initialMethods: WorkspacePaymentMethod[];
  payments?: Payment[];
  onCreate?: (input: WorkspacePaymentMethodInput) => Promise<WorkspacePaymentMethod>;
  onUpdate?: (id: string, input: WorkspacePaymentMethodInput) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}) {
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const pm = useSettingsPaymentMethods({
    setCatalogFeedback: setFeedback,
    onCreatePaymentMethod: onCreate,
    onUpdatePaymentMethod: onUpdate,
    onDeletePaymentMethod: onDelete,
  });

  return (
    <div>
      {feedback && <p role="status">{feedback.text}</p>}
      <SettingsPaymentMethodsTab
        canEditCatalogs
        canCreatePaymentMethod
        paymentMethods={initialMethods}
        payments={payments}
        newPmLabel={pm.newPmLabel}
        setNewPmLabel={pm.setNewPmLabel}
        newPmCode={pm.newPmCode}
        setNewPmCode={pm.setNewPmCode}
        newPmActive={pm.newPmActive}
        setNewPmActive={pm.setNewPmActive}
        savingPm={pm.savingPm}
        editingPmId={pm.editingPmId}
        setEditingPmId={pm.setEditingPmId}
        editPmLabel={pm.editPmLabel}
        setEditPmLabel={pm.setEditPmLabel}
        editPmCode={pm.editPmCode}
        setEditPmCode={pm.setEditPmCode}
        editPmActive={pm.editPmActive}
        setEditPmActive={pm.setEditPmActive}
        confirmDeletePmId={pm.confirmDeletePmId}
        setConfirmDeletePmId={pm.setConfirmDeletePmId}
        onCreatePmSubmit={pm.handleCreatePmSubmit}
        onSavePmEdit={pm.handleSavePmEdit}
        onDeletePmConfirm={pm.handleDeletePmConfirm}
        setCatalogFeedback={setFeedback}
      />
    </div>
  );
}

describe('SettingsPaymentMethodsTab + useSettingsPaymentMethods', () => {
  it('renders empty state and creates a new payment method auto-normalizing code', async () => {
    const user = userEvent.setup();
    const onCreate = vi.fn(async (input: WorkspacePaymentMethodInput) => ({
      id: 'pm_new',
      ownerId: 'uid_1',
      ...input,
      active: input.active ?? true,
      createdAtMs: 1,
      updatedAtMs: 1,
    }));

    render(<PaymentMethodsHarness initialMethods={[]} onCreate={onCreate} />);
    expect(screen.getByText(/Nenhuma forma de pagamento salva no banco ainda/)).toBeInTheDocument();

    await user.type(screen.getByPlaceholderText('Nome exibido (ex.: Cartão de Débito)'), 'Vale Alimentação');
    await user.click(screen.getByRole('button', { name: 'Adicionar' }));

    await waitFor(() =>
      expect(onCreate).toHaveBeenCalledWith({
        label: 'Vale Alimentação',
        code: 'vale_alimentacao',
        active: true,
      })
    );
    expect(await screen.findByRole('status')).toHaveTextContent('Forma de pagamento "Vale Alimentação" salva no banco.');
  });

  it('edits an existing payment method, locks code when historical payments exist and handles delete/errors', async () => {
    const user = userEvent.setup();
    const pix: WorkspacePaymentMethod = {
      id: 'pm_pix',
      ownerId: 'uid_1',
      code: 'pix',
      label: 'Pix',
      active: true,
      createdAtMs: 1,
      updatedAtMs: 1,
    };
    const onUpdate = vi.fn().mockRejectedValueOnce(new Error('Falha ao atualizar.')).mockResolvedValueOnce(undefined);
    const onDelete = vi.fn(async () => undefined);

    render(
      <PaymentMethodsHarness
        initialMethods={[pix]}
        payments={[basePayment]}
        onUpdate={onUpdate}
        onDelete={onDelete}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Editar forma de pagamento Pix' }));
    expect(screen.getByTitle('Código bloqueado porque há pagamentos históricos vinculados')).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Falha ao atualizar.');

    await user.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Forma de pagamento atualizada.');

    await user.click(screen.getByRole('button', { name: 'Excluir forma de pagamento Pix' }));
    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    await waitFor(() => expect(onDelete).toHaveBeenCalledWith('pm_pix'));
    expect(await screen.findByRole('status')).toHaveTextContent('Forma de pagamento excluída do banco.');
  });
});
