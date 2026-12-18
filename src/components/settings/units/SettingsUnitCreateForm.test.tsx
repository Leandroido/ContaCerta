import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SettingsUnitCreateForm } from '@/src/components/settings/units/SettingsUnitCreateForm';

describe('SettingsUnitCreateForm', () => {
  it('exibe prévia de equivalência e envia formulário de criação', async () => {
    const user = userEvent.setup();
    const onCreateUnitSubmit = vi.fn(async (e: React.FormEvent) => { e.preventDefault(); });

    render(
      <SettingsUnitCreateForm
        newUnitCode="CX"
        setNewUnitCode={vi.fn()}
        newUnitLabel="Caixa"
        setNewUnitLabel={vi.fn()}
        newUnitConvQty="12"
        setNewUnitConvQty={vi.fn()}
        newUnitConvBase="un"
        setNewUnitConvBase={vi.fn()}
        createConversionOptions={[{ value: 'un', label: 'Unidade (un)' }]}
        savingUnit={false}
        onCreateUnitSubmit={onCreateUnitSubmit}
      />
    );

    expect(screen.getByText('1 cx =')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Adicionar Unidade' }));
    expect(onCreateUnitSubmit).toHaveBeenCalledTimes(1);
  });
});
