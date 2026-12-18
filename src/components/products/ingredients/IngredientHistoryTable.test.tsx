import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IngredientHistoryTable } from './IngredientHistoryTable';
import type { IngredientPriceHistoryEntry } from '@/src/types/ledger';

const entries: IngredientPriceHistoryEntry[] = [
  {
    id: 'h-2',
    ownerId: 'ws-1',
    ingredientId: 'ing-1',
    ingredientNameSnapshot: 'Açúcar',
    unit: 'kg',
    packageQuantity: 1,
    packagePriceCents: 600,
    recordedDate: '2026-03-10',
    notes: 'Fornecedor B',
    createdAtMs: 2000,
  },
  {
    id: 'h-1',
    ownerId: 'ws-1',
    ingredientId: 'ing-1',
    ingredientNameSnapshot: 'Açúcar',
    unit: 'kg',
    packageQuantity: 1,
    packagePriceCents: 500,
    recordedDate: '2026-03-01',
    notes: '',
    createdAtMs: 1000,
  },
];

describe('IngredientHistoryTable', () => {
  it('renderiza cotações com variação percentual e notifica seleção da linha', async () => {
    const user = userEvent.setup();
    const onSelectEntry = vi.fn();

    render(
      <IngredientHistoryTable
        entries={entries}
        customUnits={[]}
        selectedEntryId="h-2"
        onSelectEntry={onSelectEntry}
      />
    );

    expect(screen.getByText('+20,0%')).toBeInTheDocument();
    expect(screen.getByText('Fornecedor B')).toBeInTheDocument();

    await user.click(screen.getByText('Fornecedor B'));
    expect(onSelectEntry).toHaveBeenCalledWith('h-2');
  });
});
