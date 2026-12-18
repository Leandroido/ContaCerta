import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IngredientsMobileList } from '@/src/components/products/ingredients/IngredientsMobileList';
import type { Ingredient } from '@/src/types/ledger';

describe('IngredientsMobileList', () => {
  it('exibe ingrediente e dispara histórico e edição', async () => {
    const user = userEvent.setup();
    const onOpenHistoryModal = vi.fn();
    const onOpenEditIngredient = vi.fn();
    const ing: Ingredient = {
      id: 'i1', ownerId: 'u1', name: 'Farinha', unit: 'kg', packageQuantity: 1,
      packagePriceCents: 1000, notes: 'especial', createdAtMs: 1, updatedAtMs: 1,
    };

    render(
      <IngredientsMobileList
        canEdit={true} filteredIngredients={[ing]} confirmDeleteIngId={null}
        setConfirmDeleteIngId={vi.fn()} recipeCountByIngredientId={new Map([['i1', new Set(['p1'])]])}
        historyByIngredientId={new Map()} onOpenEditIngredient={onOpenEditIngredient}
        onOpenHistoryModal={onOpenHistoryModal} onDeleteIngredient={vi.fn(async () => undefined)}
      />
    );

    expect(screen.getByText('Farinha')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Histórico (0)' }));
    expect(onOpenHistoryModal).toHaveBeenCalledWith(ing);
    await user.click(screen.getByRole('button', { name: 'Editar' }));
    expect(onOpenEditIngredient).toHaveBeenCalledWith(ing);
  });
});
