import React, { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { IngredientFormModal } from '@/src/components/IngredientFormModal';
import type { IngredientFormState } from '@/src/hooks/useProductsCatalog';
import type { Ingredient } from '@/src/types/ledger';

vi.mock('@/src/components/UnitSelectWithCreate', () => ({
  UnitSelectWithCreate: ({ value, onChange }: { value: string; onChange: (val: string) => void }) => (
    <select aria-label="Unidade do ingrediente" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="g">g</option>
      <option value="kg">kg</option>
    </select>
  ),
}));

const INITIAL_FORM: IngredientFormState = {
  name: '',
  unit: 'g',
  packageQuantityText: '395',
  packagePriceText: '6,90',
  recordedDate: '2026-12-01',
  notes: '',
};

function IngredientModalHarness({
  open = true,
  editingIngredient = null,
  ingFormError = null,
  ingSubmitting = false,
  onClose = vi.fn(),
  onSubmit = vi.fn(async (e: React.FormEvent) => {
    e.preventDefault();
  }),
  onFormSnapshot,
}: {
  open?: boolean;
  editingIngredient?: Ingredient | null;
  ingFormError?: string | null;
  ingSubmitting?: boolean;
  onClose?: () => void;
  onSubmit?: (e: React.FormEvent) => Promise<void>;
  onFormSnapshot?: (form: IngredientFormState, forceLogHistory: boolean) => void;
}) {
  const [ingForm, setIngForm] = useState<IngredientFormState>(INITIAL_FORM);
  const [forceLogHistory, setForceLogHistory] = useState(false);

  return (
    <IngredientFormModal
      open={open}
      onClose={onClose}
      editingIngredient={editingIngredient}
      ingForm={ingForm}
      setIngForm={(updater) => {
        setIngForm((prev) => {
          const next = typeof updater === 'function' ? updater(prev) : updater;
          onFormSnapshot?.(next, forceLogHistory);
          return next;
        });
      }}
      forceLogHistory={forceLogHistory}
      setForceLogHistory={(checked) => {
        setForceLogHistory(checked);
        onFormSnapshot?.(ingForm, checked);
      }}
      ingSubmitting={ingSubmitting}
      ingFormError={ingFormError}
      measureUnitOptions={[
        { value: 'g', label: 'Gramas (g)' },
        { value: 'kg', label: 'Quilo (kg)' },
      ]}
      ingPreviewQty={395}
      ingPreviewPrice={690}
      onSubmit={onSubmit}
    />
  );
}

describe('IngredientFormModal', () => {
  it('não renderiza quando fechado', () => {
    render(<IngredientModalHarness open={false} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('preenche campos de novo ingrediente, envia formulário e exibe erro quando houver', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn(async (e: React.FormEvent) => {
      e.preventDefault();
    });
    const onFormSnapshot = vi.fn();

    render(
      <IngredientModalHarness
        ingFormError="Informe um preço válido."
        onSubmit={onSubmit}
        onFormSnapshot={onFormSnapshot}
      />
    );

    expect(screen.getByRole('heading', { name: 'Novo Ingrediente' })).toBeInTheDocument();
    expect(screen.getByText('Informe um preço válido.')).toBeInTheDocument();

    await user.type(screen.getByPlaceholderText('Ex.: Leite Condensado 395g'), 'Leite Condensado');
    fireEvent.change(screen.getByDisplayValue('2026-12-01'), { target: { value: '2026-12-10' } });
    await user.type(screen.getByPlaceholderText('Ex.: Atacado Centro'), 'Mercado Central');
    await user.click(screen.getByRole('button', { name: 'Salvar Ingrediente' }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    const lastForm = onFormSnapshot.mock.calls.at(-1)?.[0] as IngredientFormState;
    expect(lastForm.name).toBe('Leite Condensado');
    expect(lastForm.recordedDate).toBe('2026-12-10');
    expect(lastForm.notes).toBe('Mercado Central');
  });

  it('no modo edição permite marcar registro forçado no histórico e respeita estado salvando', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onFormSnapshot = vi.fn();
    const ingredient: Ingredient = {
      id: 'ing_1',
      ownerId: 'uid_1',
      name: 'Farinha',
      unit: 'kg',
      packageQuantity: 1,
      packagePriceCents: 650,
      notes: '',
      createdAtMs: 100,
      updatedAtMs: 100,
    };

    const { rerender } = render(
      <IngredientModalHarness
        editingIngredient={ingredient}
        onClose={onClose}
        onFormSnapshot={onFormSnapshot}
      />
    );

    expect(screen.getByRole('heading', { name: 'Editar Ingrediente / Atualizar Preço' })).toBeInTheDocument();
    await user.click(screen.getByLabelText(/Registrar cotação no histórico/));
    expect(onFormSnapshot).toHaveBeenCalledWith(expect.any(Object), true);

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onClose).toHaveBeenCalledTimes(1);

    rerender(<IngredientModalHarness editingIngredient={ingredient} ingSubmitting={true} onClose={onClose} />);
    expect(screen.getByRole('button', { name: 'Salvando...' })).toBeDisabled();
  });
});
