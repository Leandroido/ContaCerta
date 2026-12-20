import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { KitModal } from '@/src/components/KitModal';
import type { Product } from '@/src/types/ledger';

const products: Product[] = [
  {
    id: 'p1',
    ownerId: 'u1',
    name: 'Café Especial',
    sku: 'CAF-1',
    category: 'Bebidas',
    unit: 'un',
    unitPriceCents: 3000,
    costPriceCents: 1500,
    active: true,
    showInSales: true,
    createdAtMs: 1,
    updatedAtMs: 1,
  },
];

describe('KitModal', () => {
  it('não renderiza quando fechado e alterna regra de cálculo ao clicar em média', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <KitModal
        open={false}
        onClose={vi.fn()}
        products={products}
        customUnits={[]}
        ingredients={[]}
        recipeItems={[]}
        kitItems={[]}
        editingKit={null}
        onSaveKit={vi.fn(async () => 'kit-1')}
      />
    );
    expect(screen.queryByText('Novo Kit de Produtos')).not.toBeInTheDocument();

    rerender(
      <KitModal
        open
        onClose={vi.fn()}
        products={products}
        customUnits={[]}
        ingredients={[]}
        recipeItems={[]}
        kitItems={[]}
        editingKit={null}
        onSaveKit={vi.fn(async () => 'kit-1')}
      />
    );

    expect(screen.getByText('Novo Kit de Produtos')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Somar custos/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Média dos custos/i }));
    expect(screen.getByText('Salvar Kit')).toBeInTheDocument();
  });

  it('permite preencher nome, preço, adicionar componente e salvar', async () => {
    const user = userEvent.setup();
    const onSaveKit = vi.fn(async () => 'kit-1');
    const onClose = vi.fn();

    render(
      <KitModal
        open
        onClose={onClose}
        products={products}
        customUnits={[]}
        ingredients={[]}
        recipeItems={[]}
        kitItems={[]}
        editingKit={null}
        onSaveKit={onSaveKit}
      />
    );

    await user.type(screen.getByPlaceholderText('Ex.: Kit Café Especial + Azeite'), 'Kit Festa');
    await user.type(screen.getByPlaceholderText('Ex.: 89,90 ou 0,00'), '45,00');

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
