import React, { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { IngredientHistoryModal } from '@/src/components/IngredientHistoryModal';
import type { Ingredient, IngredientPriceHistoryEntry } from '@/src/types/ledger';

const sampleIng: Ingredient = {
  id: 'ing_1',
  ownerId: 'uid_1',
  name: 'Leite Condensado',
  unit: 'g',
  packageQuantity: 395,
  packagePriceCents: 690,
  notes: 'Nestlé',
  createdAtMs: 1,
  updatedAtMs: 1,
};

const sampleEntries: IngredientPriceHistoryEntry[] = [
  {
    id: 'entry_1',
    ownerId: 'uid_1',
    ingredientId: 'ing_1',
    ingredientNameSnapshot: 'Leite Condensado',
    unit: 'g',
    packageQuantity: 395,
    packagePriceCents: 690,
    recordedDate: '2026-03-01',
    notes: 'Mercado A',
    createdAtMs: 1,
  },
];

function HistoryModalHarness({
  historyIngredient = sampleIng as Ingredient | null,
  historyEntries = sampleEntries,
  loading = false,
  canEdit = true,
  onClose = vi.fn(),
}: {
  historyIngredient?: Ingredient | null;
  historyEntries?: IngredientPriceHistoryEntry[];
  loading?: boolean;
  canEdit?: boolean;
  onClose?: () => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [price, setPrice] = useState('6,90');
  const [qty, setQty] = useState('395');
  const [date, setDate] = useState('2026-03-10');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  return (
    <IngredientHistoryModal
      historyIngredient={historyIngredient}
      historyEntries={historyEntries}
      customUnits={[]}
      loadingPriceHistory={loading}
      canEdit={canEdit}
      selectedHistoryEntryId={selectedId}
      setSelectedHistoryEntryId={setSelectedId}
      quickHistoryFormOpen={formOpen}
      setQuickHistoryFormOpen={setFormOpen}
      quickHistoryPriceText={price}
      setQuickHistoryPriceText={setPrice}
      quickHistoryQtyText={qty}
      setQuickHistoryQtyText={setQty}
      quickHistoryDate={date}
      setQuickHistoryDate={setDate}
      quickHistoryNotes={notes}
      setQuickHistoryNotes={setNotes}
      quickHistoryError={error}
      setQuickHistoryError={setError}
      savingQuickHistory={false}
      onClose={onClose}
      onSaveQuickHistory={vi.fn(async (e: React.FormEvent) => {
        e.preventDefault();
      })}
    />
  );
}

describe('IngredientHistoryModal', () => {
  it('retorna null quando nenhum ingrediente é selecionado', () => {
    render(<HistoryModalHarness historyIngredient={null} />);
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });

  it('exibe título, dados de preço e fecha via botão ou tecla Escape', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<HistoryModalHarness onClose={onClose} />);

    expect(
      screen.getByRole('heading', { name: /Histórico de Preços — Leite Condensado/i })
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Fechar janela' }));
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('exibe mensagem quando não há cotações e permite abrir formulário rápido', async () => {
    const user = userEvent.setup();
    render(<HistoryModalHarness historyEntries={[]} />);

    expect(screen.getByText('Nenhum registro histórico encontrado para este ingrediente.')).toBeInTheDocument();

    const quickBtn = screen.getByRole('button', { name: /Registrar Nova Cotação/i });
    await user.click(quickBtn);
    expect(screen.getByText('Salvar Cotação')).toBeInTheDocument();
  });
});
