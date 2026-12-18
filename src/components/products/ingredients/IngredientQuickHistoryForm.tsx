import React from 'react';
import { Plus } from 'lucide-react';
import { BLUEPRINT_LIMITS } from '@/src/utils/ledger';

interface IngredientQuickHistoryFormProps {
  unit: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  priceText: string;
  onPriceTextChange: (value: string) => void;
  qtyText: string;
  onQtyTextChange: (value: string) => void;
  date: string;
  onDateChange: (value: string) => void;
  notes: string;
  onNotesChange: (value: string) => void;
  error: string | null;
  onClearError: () => void;
  saving: boolean;
  onSubmit: (e: React.FormEvent) => Promise<void>;
}

/**
 * Botão de abertura e formulário rápido de registro de nova cotação/preço de ingrediente.
 */
export function IngredientQuickHistoryForm({
  unit,
  open,
  onOpenChange,
  priceText,
  onPriceTextChange,
  qtyText,
  onQtyTextChange,
  date,
  onDateChange,
  notes,
  onNotesChange,
  error,
  onClearError,
  saving,
  onSubmit,
}: IngredientQuickHistoryFormProps) {
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => {
          onOpenChange(true);
          onClearError();
        }}
        className="min-h-[40px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
      >
        <Plus className="w-3.5 h-3.5" />
        Registrar Nova Cotação / Preço
      </button>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-3"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-900">Registrar atualização de preço</span>
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          className="text-xs text-slate-500 hover:text-slate-900"
        >
          Cancelar
        </button>
      </div>
      {error && (
        <div className="p-2 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">
          {error}
        </div>
      )}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div>
          <label className="block text-[11px] text-slate-600 mb-1">Qtd. ({unit})</label>
          <input
            type="text"
            inputMode="decimal"
            value={qtyText}
            onChange={(e) => onQtyTextChange(e.target.value)}
            className="w-full px-2.5 py-2 sm:py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-[11px] text-slate-600 mb-1">Novo valor (R$)</label>
          <input
            type="text"
            inputMode="decimal"
            value={priceText}
            onChange={(e) => onPriceTextChange(e.target.value)}
            className="w-full px-2.5 py-2 sm:py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-[11px] text-slate-600 mb-1">Data</label>
          <input
            type="date"
            value={date}
            onChange={(e) => onDateChange(e.target.value)}
            className="w-full px-2.5 py-2 sm:py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-[11px] text-slate-600 mb-1">Observação</label>
          <input
            type="text"
            maxLength={BLUEPRINT_LIMITS.INGREDIENT_NOTES_MAX}
            value={notes}
            onChange={(e) => onNotesChange(e.target.value)}
            placeholder="Fornecedor / nota"
            className="w-full px-2.5 py-2 sm:py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
          />
        </div>
      </div>
      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="min-h-[40px] sm:min-h-0 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-60"
        >
          {saving ? 'Salvando...' : 'Salvar Cotação'}
        </button>
      </div>
    </form>
  );
}
