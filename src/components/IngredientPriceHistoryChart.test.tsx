import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IngredientPriceHistoryChart } from '@/src/components/IngredientPriceHistoryChart';
import type { IngredientPriceHistoryEntry } from '@/src/types/ledger';

const ENTRIES: IngredientPriceHistoryEntry[] = [
  {
    id: 'e1',
    ownerId: 'u1',
    ingredientId: 'ing-1',
    ingredientNameSnapshot: 'Farinha',
    packageQuantity: 1,
    unit: 'kg',
    packagePriceCents: 1000,
    recordedDate: '2026-01-10',
    notes: 'Atacadão',
    createdAtMs: 1,
  },
  {
    id: 'e2',
    ownerId: 'u1',
    ingredientId: 'ing-1',
    ingredientNameSnapshot: 'Farinha',
    packageQuantity: 1,
    unit: 'kg',
    packagePriceCents: 1200,
    recordedDate: '2026-02-10',
    notes: 'Mercado Central',
    createdAtMs: 2,
  },
];

describe('IngredientPriceHistoryChart', () => {
  it('exibe estado vazio quando não há compras no período', () => {
    const onSelectEntry = vi.fn();
    render(
      <IngredientPriceHistoryChart
        entries={[]}
        targetUnit="kg"
        selectedEntryId={null}
        onSelectEntry={onSelectEntry}
      />
    );
    expect(screen.getByText(/nenhuma compra encontrada/i)).toBeInTheDocument();
  });

  it('renderiza KPIs, SVG, rodapé ativo e alterna filtro personalizado', async () => {
    const user = userEvent.setup();
    const onSelectEntry = vi.fn();
    render(
      <IngredientPriceHistoryChart
        entries={ENTRIES}
        targetUnit="kg"
        selectedEntryId="e2"
        onSelectEntry={onSelectEntry}
      />
    );

    expect(screen.getByRole('img', { name: /evolução de preço por kg/i })).toBeInTheDocument();
    expect(screen.getByText(/Mercado Central/)).toBeInTheDocument();
    expect(screen.getByText(/vs compra anterior/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Personalizado' }));
    expect(screen.getByText('Data inicial')).toBeInTheDocument();
    expect(screen.getByText('Data final')).toBeInTheDocument();
  });
});
