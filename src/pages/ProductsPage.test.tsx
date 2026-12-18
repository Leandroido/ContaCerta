import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('@/src/components/products/ProductsGridTab', () => ({
  ProductsGridTab: () => <div>GRID_PRODUTOS</div>,
}));
vi.mock('@/src/components/products/IngredientsListTab', () => ({
  IngredientsListTab: () => <div>LISTA_INGREDIENTES</div>,
}));
vi.mock('@/src/components/products/ProductsPageModals', () => ({
  ProductsPageModals: () => <div>MODAIS_PRODUTOS</div>,
}));

import { ProductsPage } from '@/src/pages/ProductsPage';

describe('ProductsPage', () => {
  it('compõe cabeçalho, aba de produtos e modais', () => {
    render(
      <ProductsPage
        loading={false}
        canEdit={true}
        products={[]}
        customUnits={[]}
        ingredients={[]}
        ingredientPriceHistory={[]}
        recipeItems={[]}
        kitItems={[]}
        onSaveProductWithRecipe={vi.fn(async () => 'p1')}
        onSaveProductWithKit={vi.fn(async () => 'k1')}
        onToggleActive={vi.fn(async () => undefined)}
        onToggleShowInSales={vi.fn(async () => undefined)}
        onDeleteProduct={vi.fn(async () => undefined)}
        onCreateIngredient={vi.fn(async () => 'i1')}
        onUpdateIngredient={vi.fn(async () => undefined)}
        onDeleteIngredient={vi.fn(async () => undefined)}
        onRegisterIngredientsPurchase={vi.fn(async () => ({
          updatedIngredientsCount: 0, affectedProductsCount: 0, totalSpentCents: 0,
        }))}
      />
    );

    expect(screen.getByText('Produtos, Receitas e Custos')).toBeInTheDocument();
    expect(screen.getByText('GRID_PRODUTOS')).toBeInTheDocument();
    expect(screen.getByText('MODAIS_PRODUTOS')).toBeInTheDocument();
  });
});
