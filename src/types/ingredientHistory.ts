import React from 'react';
import type { CustomUnit, Ingredient, IngredientPriceHistoryEntry } from '@/src/types/ledger';

/** Propriedades do modal de histórico de preços de ingrediente. */
export interface IngredientHistoryModalProps {
  historyIngredient: Ingredient | null;
  historyEntries: IngredientPriceHistoryEntry[];
  customUnits: CustomUnit[];
  loadingPriceHistory: boolean;
  canEdit: boolean;
  selectedHistoryEntryId: string | null;
  setSelectedHistoryEntryId: (id: string | null) => void;
  quickHistoryFormOpen: boolean;
  setQuickHistoryFormOpen: (open: boolean) => void;
  quickHistoryPriceText: string;
  setQuickHistoryPriceText: (value: string) => void;
  quickHistoryQtyText: string;
  setQuickHistoryQtyText: (value: string) => void;
  quickHistoryDate: string;
  setQuickHistoryDate: (value: string) => void;
  quickHistoryNotes: string;
  setQuickHistoryNotes: (value: string) => void;
  quickHistoryError: string | null;
  setQuickHistoryError: (err: string | null) => void;
  savingQuickHistory: boolean;
  onClose: () => void;
  onSaveQuickHistory: (e: React.FormEvent) => Promise<void>;
}
