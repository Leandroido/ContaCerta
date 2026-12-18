import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ProductsGridTab } from '@/src/components/products/ProductsGridTab';
import type { Product } from '@/src/types/ledger';

const product: Product = {
  id: 'p1', ownerId: 'u1', name: 'Café Especial', sku: 'CF-01', category: 'Bebidas',
  unit: 'pct', unitPriceCents: 3000, costPriceCents: 1800, active: true, showInSales: true,
  createdAtMs: 1, updatedAtMs: 1,
};

describe('ProductsGridTab', () => {
  it('renderiza card com margem, filtros e fluxo de confirmação de exclusão', async () => {
    const user = userEvent.setup();
    const setConfirmDeleteId = vi.fn();
    const setStatusFilter = vi.fn();

    render(
      <ProductsGridTab
        loading={false}
        canEdit
        totalProductsCount={1}
        filteredProducts={[product]}
        search=""
        setSearch={vi.fn()}
        categoryFilter="all"
        setCategoryFilter={vi.fn()}
        categoryOptions={['Bebidas']}
        statusFilter="all"
        setStatusFilter={setStatusFilter}
        actionError={null}
        setActionError={vi.fn()}
        confirmDeleteId={null}
        setConfirmDeleteId={setConfirmDeleteId}
        recipeItemsByProductId={new Map()}
        kitItemsByKitId={new Map()}
        productsById={new Map([[product.id, product]])}
        ingredientsById={new Map()}
        onOpenCreateProduct={vi.fn()}
        onOpenDuplicateProduct={vi.fn()}
        onOpenEditProduct={vi.fn()}
        onToggleActive={vi.fn(async () => undefined)}
        onToggleShowInSales={vi.fn(async () => undefined)}
        onDeleteProduct={vi.fn(async () => undefined)}
      />
    );

    expect(screen.getByText('Café Especial')).toBeInTheDocument();
    expect(screen.getByText(/40,0%/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Ativos' }));
    expect(setStatusFilter).toHaveBeenCalledWith('active');

    await user.click(screen.getByRole('button', { name: 'Excluir Café Especial' }));
    expect(setConfirmDeleteId).toHaveBeenCalledWith('p1');
  });
});
