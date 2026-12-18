import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { InlineIngredientFormState } from '@/src/types/kitExtraIngredients';

vi.mock('@/src/components/UnitSelectWithCreate', () => ({
  UnitSelectWithCreate: ({
    value,
    onChange,
    ariaLabel,
  }: {
    value: string;
    onChange: (val: string) => void;
    ariaLabel?: string;
  }) => (
    <select aria-label={ariaLabel} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="un">un</option>
      <option value="kg">kg</option>
    </select>
  ),
}));

import { KitInlineIngredientForm } from './KitInlineIngredientForm';

describe('KitInlineIngredientForm', () => {
  it('exibe erro, permite cancelar e aciona salvamento do ingrediente inline', async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    const onSave = vi.fn(async () => {});
    const setForm = vi.fn();

    const form: InlineIngredientFormState = {
      name: 'Caixa Kraft',
      unit: 'un',
      packageQuantityText: '1',
      packagePriceText: '4,50',
      notes: '',
      recordedDate: '2026-03-10',
    };

    render(
      <KitInlineIngredientForm
        form={form}
        setForm={setForm}
        measureUnitOptions={[
          { value: 'un', label: 'Unidade (un)', shortLabel: 'un' },
          { value: 'kg', label: 'Quilograma (kg)', shortLabel: 'kg' },
        ]}
        error="Preencha o nome"
        saving={false}
        onCancel={onCancel}
        onSave={onSave}
      />
    );

    expect(screen.getByText('Preencha o nome')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Salvar e adicionar ao kit' }));
    expect(onSave).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
