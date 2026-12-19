import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Product } from '@/src/types/ledger';
import { KitAvailableComponentRow } from './KitAvailableComponentRow';

const product: Product = {
  id: 'p-1',
  ownerId: 'ws-1',
  sku: 'TR01',
  name: 'Trufa Tradicional',
  category: 'Doces',
  unit: 'un',
  unitPriceCents: 500,
  costPriceCents: 200,
  active: true,
  showInSales: true,
  createdAtMs: 1,
  updatedAtMs: 1,
};

describe('KitAvailableComponentRow', () => {
  it('aciona onAdd quando disponível e bloqueia quando já adicionado ou em ciclo', async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn();

    const { rerender } = render(
      <KitAvailableComponentRow
        product={product}
        alreadyAdded={false}
        wouldCycle={false}
        onAdd={onAdd}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Adicionar' }));
    expect(onAdd).toHaveBeenCalledWith('p-1');

    rerender(
      <KitAvailableComponentRow
        product={{ ...product, isKit: true }}
        alreadyAdded={false}
        wouldCycle={true}
        onAdd={onAdd}
      />
    );
    expect(screen.getByText('[Kit] Trufa Tradicional')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ciclo' })).toBeDisabled();
  });
});
