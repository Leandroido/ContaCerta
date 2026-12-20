import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type React from 'react';
import { useCustomerForm } from '@/src/hooks/useCustomerForm';
import type { Customer } from '@/src/types/ledger';

const existingCustomer: Customer = {
  id: 'c1',
  ownerId: 'u1',
  name: 'Maria',
  phone: '11999990000',
  document: '123',
  address: 'Rua A',
  notes: 'VIP',
  creditLimitCents: 10000,
  createdAtMs: 1,
  updatedAtMs: 1,
};

describe('useCustomerForm', () => {
  it('cria e edita cliente com validação e callback onSaved', async () => {
    const onCreateCustomer = vi.fn(async () => 'c-new');
    const onUpdateCustomer = vi.fn(async () => {});
    const onSaved = vi.fn();

    const { result } = renderHook(() =>
      useCustomerForm({
        persistKey: 'test:customer-form',
        onCreateCustomer,
        onUpdateCustomer,
        onSaved,
      })
    );

    act(() => result.current.openCreateModal('  João  '));
    expect(result.current.modalOpen).toBe(true);
    expect(result.current.form.name).toBe('João');

    act(() => result.current.setForm((f) => ({ ...f, creditLimitText: 'invalido' })));
    await act(async () => {
      await result.current.handleSubmit({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    });
    expect(result.current.formError).toBeTruthy();
    expect(onCreateCustomer).not.toHaveBeenCalled();

    act(() => result.current.setForm((f) => ({ ...f, creditLimitText: '50,00' })));
    await act(async () => {
      await result.current.handleSubmit({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    });
    expect(onCreateCustomer).toHaveBeenCalledWith(expect.objectContaining({ name: 'João', creditLimitCents: 5000 }));
    expect(result.current.modalOpen).toBe(false);
    expect(onSaved).toHaveBeenCalledWith('João');

    act(() => result.current.openEditModal(existingCustomer));
    await act(async () => {
      await result.current.handleSubmit({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    });
    expect(onUpdateCustomer).toHaveBeenCalledWith('c1', expect.objectContaining({ name: 'Maria' }));

    act(() => result.current.closeModal());
    expect(result.current.modalOpen).toBe(false);
  });

  it('trata falhas ao salvar e restaura estado salvo do modal em sessionStorage', async () => {
    const onCreateCustomer = vi
      .fn()
      .mockRejectedValueOnce(new Error('Erro no banco'))
      .mockRejectedValueOnce('erro-string');

    window.sessionStorage.setItem(
      'test:customer-restore',
      JSON.stringify({
        modalOpen: true,
        editingCustomer: existingCustomer,
        form: {
          name: 'Maria Editada',
          phone: '',
          document: '',
          address: '',
          notes: '',
          creditLimitText: '10,00',
        },
      })
    );

    const { result } = renderHook(() =>
      useCustomerForm({
        persistKey: 'test:customer-restore',
        onCreateCustomer,
      })
    );

    expect(result.current.modalOpen).toBe(true);
    expect(result.current.editingCustomer?.id).toBe('c1');
    expect(result.current.form.name).toBe('Maria Editada');

    await act(async () => {
      await result.current.handleSubmit({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    });
    expect(result.current.formError).toBe('Erro no banco');
    expect(result.current.submitting).toBe(false);

    await act(async () => {
      await result.current.handleSubmit({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    });
    expect(result.current.formError).toBe('Erro ao salvar cliente.');

    window.sessionStorage.setItem('test:customer-empty', JSON.stringify(null));
    const emptyHook = renderHook(() =>
      useCustomerForm({ persistKey: 'test:customer-empty', onCreateCustomer })
    );
    expect(emptyHook.result.current.modalOpen).toBe(false);

    window.sessionStorage.setItem('test:customer-no-edit', JSON.stringify({ modalOpen: true }));
    const noEditHook = renderHook(() =>
      useCustomerForm({ persistKey: 'test:customer-no-edit', onCreateCustomer })
    );
    expect(noEditHook.result.current.modalOpen).toBe(true);
    expect(noEditHook.result.current.editingCustomer).toBeNull();
  });
});
