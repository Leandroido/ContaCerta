import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IngredientsDesktopTable } from '@/src/components/products/ingredients/IngredientsDesktopTable';
import type { Ingredient } from '@/src/types/ledger';

describe('IngredientsDesktopTable', () => {
  it('permite confirmar exclusão de ingrediente na tabela', async () => {
    const user = userEvent.setup();
    const onDeleteIngredient = vi.fn(async () => undefined);
    const ing: Ingredient = {
      id: 'i1', ownerId: 'u1', name: 'Açúcar', unit: 'kg', packageQuantity: 1,
      packagePriceCents: 500, notes: '', createdAtMs: 1, updatedAtMs: 1,
    };

    render(
      <IngredientsDesktopTable
        canEdit={true} filteredIngredients={[ing]} confirmDeleteIngId="i1"
        setConfirmDeleteIngId={vi.fn()} recipeCountByIngredientId={new Map()}
        historyByIngredientId={new Map()} onOpenEditIngredient={vi.fn()}
        onOpenHistoryModal={vi.fn()} onDeleteIngredient={onDeleteIngredient}
      />
    );

    expect(screen.getByText('Açúcar')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(onDeleteIngredient).toHaveBeenCalledWith('i1');
  });
});
