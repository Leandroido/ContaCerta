import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ProductsPageHeader } from '@/src/components/products/ProductsPageHeader';

describe('ProductsPageHeader', () => {
  it('exibe ações de produtos e troca para aba de ingredientes', async () => {
    const user = userEvent.setup();
    const onChangeViewTab = vi.fn();
    const onOpenCreateProduct = vi.fn();
    const onOpenCreateKit = vi.fn();

    render(
      <ProductsPageHeader
        canEdit={true}
        viewTab="products"
        onChangeViewTab={onChangeViewTab}
        productsCount={4}
        ingredientsCount={7}
        onOpenPurchaseModal={vi.fn()}
        onOpenCreateIngredient={vi.fn()}
        onOpenCreateKit={onOpenCreateKit}
        onOpenCreateProduct={onOpenCreateProduct}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Cadastrar Kit' }));
    await user.click(screen.getByRole('button', { name: 'Cadastrar Produto' }));
    await user.click(screen.getByRole('button', { name: 'Ingredientes (7)' }));

    expect(onOpenCreateKit).toHaveBeenCalledTimes(1);
    expect(onOpenCreateProduct).toHaveBeenCalledTimes(1);
    expect(onChangeViewTab).toHaveBeenCalledWith('ingredients');
  });
});
