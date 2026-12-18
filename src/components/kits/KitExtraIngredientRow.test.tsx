import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { KitExtraIngredientRow } from './KitExtraIngredientRow';
import type { Ingredient } from '@/src/types/ledger';

const ingredients: Ingredient[] = [
  {
    id: 'ing-1',
    ownerId: 'ws-1',
    name: 'Fita de Cetim',
    unit: 'm',
    packageQuantity: 10,
    packagePriceCents: 2000,
    notes: '',
    createdAtMs: 1,
    updatedAtMs: 1,
  },
];

describe('KitExtraIngredientRow', () => {
  it('calcula o custo da linha e permite remover o ingrediente', async () => {
    const user = userEvent.setup();
    const onRemove = vi.fn();

    render(
      <KitExtraIngredientRow
        row={{ key: 'row-1', ingredientId: 'ing-1', quantityText: '2', unit: 'm' }}
        ingredients={ingredients}
        ingredient={ingredients[0]}
        customUnits={[]}
        onChangeIngredient={vi.fn()}
        onChangeQuantity={vi.fn()}
        onChangeUnit={vi.fn()}
        onRemove={onRemove}
      />
    );

    expect(screen.getByText(/R\$\s*4,00/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /remover fita de cetim/i }));
    expect(onRemove).toHaveBeenCalledWith('row-1');
  });
});
