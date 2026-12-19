import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Product } from '@/src/types/ledger';
import { KitSelectedComponentRow } from './KitSelectedComponentRow';

const componentProduct: Product = {
  id: 'p-1',
  ownerId: 'ws-1',
  sku: 'TR01',
  name: 'Trufa',
  category: 'Doces',
  unit: 'un',
  unitPriceCents: 500,
  costPriceCents: 200,
  active: true,
  showInSales: true,
  createdAtMs: 1,
  updatedAtMs: 1,
};

describe('KitSelectedComponentRow', () => {
  it('calcula subtotal de custo em centavos e dispara edição de quantidade e remoção', async () => {
    const user = userEvent.setup();
    const onQuantityChange = vi.fn();
    const onRemove = vi.fn();

    render(
      <KitSelectedComponentRow
        row={{ key: 'r-1', componentProductId: 'p-1', quantityText: '3' }}
        componentProduct={componentProduct}
        onQuantityChange={onQuantityChange}
        onRemove={onRemove}
      />
    );

    expect(screen.getByText('R$ 6,00')).toBeInTheDocument();

    const input = screen.getByRole('textbox');
    await user.type(input, '5');
    expect(onQuantityChange).toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Remover Trufa do kit' }));
    expect(onRemove).toHaveBeenCalledWith('r-1');
  });
});
