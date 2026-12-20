import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { IngredientPurchaseModal } from '@/src/components/IngredientPurchaseModal';
import type { Ingredient } from '@/src/types/ledger';

const ingredients: Ingredient[] = [
  {
    id: 'ing-1',
    ownerId: 'u1',
    name: 'Açúcar',
    unit: 'kg',
    packageQuantity: 1,
    packagePriceCents: 500,
    notes: '',
    createdAtMs: 1,
    updatedAtMs: 1,
  },
];

describe('IngredientPurchaseModal', () => {
  it('permite abrir cadastro rápido inline de ingrediente e exibir item inicial da compra', async () => {
    const user = userEvent.setup();
    render(
      <IngredientPurchaseModal
        open
        onClose={vi.fn()}
        ingredients={ingredients}
        customUnits={[]}
        recipeItems={[]}
        onCreateIngredient={vi.fn(async () => 'ing-2')}
        onRegisterPurchase={vi.fn(async () => ({
          updatedIngredientsCount: 1,
          affectedProductsCount: 0,
          totalSpentCents: 500,
        }))}
        onPurchaseCompleted={vi.fn()}
      />
    );

    expect(screen.getByText('Registrar Entrada de Compra')).toBeInTheDocument();
    expect(screen.getByText('Itens comprados (1)')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '+ Novo ingrediente' }));
    expect(screen.getByText('Cadastrar ingrediente que ainda não está na lista')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cadastrar e incluir na compra' })).toBeInTheDocument();
  });

  it('submete compra com dados válidos e fecha modal', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onRegisterPurchase = vi.fn(async () => ({
      updatedIngredientsCount: 1,
      affectedProductsCount: 1,
      totalSpentCents: 500,
    }));
    const onPurchaseCompleted = vi.fn();

    render(
      <IngredientPurchaseModal
        open
        onClose={onClose}
        ingredients={ingredients}
        customUnits={[]}
        recipeItems={[]}
        onCreateIngredient={vi.fn(async () => 'ing-2')}
        onRegisterPurchase={onRegisterPurchase}
        onPurchaseCompleted={onPurchaseCompleted}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Registrar Compra e Atualizar Preços' }));
    expect(onRegisterPurchase).toHaveBeenCalledTimes(1);
    expect(onPurchaseCompleted).toHaveBeenCalledWith(
      expect.stringContaining('Compra registrada')
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('permite fechar modal ao clicar em Cancelar', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <IngredientPurchaseModal
        open
        onClose={onClose}
        ingredients={ingredients}
        customUnits={[]}
        recipeItems={[]}
        onCreateIngredient={vi.fn(async () => 'ing-2')}
        onRegisterPurchase={vi.fn()}
        onPurchaseCompleted={vi.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
