import { Trash2 } from 'lucide-react';
import type { PurchaseDraftRow } from '@/src/hooks/useIngredientPurchaseForm';
import {
  formatSignedPercentBR,
  formatUnitCostCentsBRL,
  getAllowedUnitsForIngredientPurchase,
} from '@/src/utils/ingredientAnalytics';
import { formatBRL, formatIngredientNormalizedCost } from '@/src/utils/ledger';
import { computePurchaseRowCostPreview } from '@/src/utils/purchaseRowPreview';
import type { CustomUnit, Ingredient, MeasureUnit, RecipeItem } from '@/src/types/ledger';

interface PurchaseItemRowProps {
  row: PurchaseDraftRow;
  ingredient: Ingredient | undefined;
  ingredients: Ingredient[];
  selectedIds: Set<string>;
  customUnits: CustomUnit[];
  recipeItems: RecipeItem[];
  onChangeIngredient: (key: string, ingredientId: string) => void;
  onUpdateRow: (key: string, patch: Partial<PurchaseDraftRow>) => void;
  onRemoveRow: (key: string) => void;
}

function formatQtyText(qty: number): string {
  return String(qty).replace('.', ',');
}

/**
 * Linha de item comprado com seleção de ingrediente, quantidade, unidade, valor pago e prévia de variação.
 */
export function PurchaseItemRow({
  row, ingredient, ingredients, selectedIds, customUnits, recipeItems,
  onChangeIngredient, onUpdateRow, onRemoveRow,
}: PurchaseItemRowProps) {
  const allowedUnits = ingredient
    ? getAllowedUnitsForIngredientPurchase(ingredient, recipeItems, customUnits)
    : [row.unit];
  const { newNormalizedCostCents, deltaPct } = computePurchaseRowCostPreview(
    ingredient, row.quantityText, row.priceText, row.unit, customUnits
  );

  return (
    <div className="p-3 space-y-2">
      <div className="grid grid-cols-12 gap-2 items-end">
        <div className="col-span-12 sm:col-span-5">
          <label className="block text-[11px] text-slate-500 mb-1">Ingrediente *</label>
          <select
            value={row.ingredientId}
            onChange={(e) => onChangeIngredient(row.key, e.target.value)}
            className="w-full px-2.5 py-2 sm:py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          >
            {ingredients.map((item) => {
              const usedInOtherRow = item.id !== row.ingredientId && selectedIds.has(item.id);
              return (
                <option key={item.id} value={item.id} disabled={usedInOtherRow}>
                  {item.name} ({formatBRL(item.packagePriceCents)} / {formatQtyText(item.packageQuantity)} {item.unit})
                  {usedInOtherRow ? ' — já incluído' : ''}
                </option>
              );
            })}
          </select>
        </div>

        <div className="col-span-4 sm:col-span-2">
          <label className="block text-[11px] text-slate-500 mb-1">Qtd. *</label>
          <input
            type="text"
            inputMode="decimal"
            value={row.quantityText}
            onChange={(e) => onUpdateRow(row.key, { quantityText: e.target.value })}
            placeholder="1"
            className="w-full px-2.5 py-2 sm:py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>

        <div className="col-span-4 sm:col-span-2">
          <label className="block text-[11px] text-slate-500 mb-1">Medida *</label>
          <select
            value={row.unit}
            onChange={(e) => onUpdateRow(row.key, { unit: e.target.value as MeasureUnit })}
            className="w-full px-2 py-2 sm:py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          >
            {allowedUnits.map((u) => (
              <option key={u} value={u}>{u}</option>
            ))}
          </select>
        </div>

        <div className="col-span-3 sm:col-span-2">
          <label className="block text-[11px] text-slate-500 mb-1">Valor pago (R$) *</label>
          <input
            type="text"
            inputMode="decimal"
            value={row.priceText}
            onChange={(e) => onUpdateRow(row.key, { priceText: e.target.value })}
            placeholder="0,00"
            className="w-full px-2.5 py-2 sm:py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>

        <div className="col-span-1 flex justify-end">
          <button
            type="button"
            onClick={() => onRemoveRow(row.key)}
            aria-label="Remover item da compra"
            className="min-h-[40px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-red-700 rounded-lg"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {ingredient && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
          <span>
            Anterior:{' '}
            <span className="font-mono tabular-nums text-slate-700">
              {formatIngredientNormalizedCost(ingredient.packagePriceCents, ingredient.packageQuantity, ingredient.unit)}
            </span>
          </span>
          {newNormalizedCostCents !== null && (
            <span className="flex items-center gap-2">
              <span>
                Novo custo:{' '}
                <strong className="font-mono tabular-nums text-slate-900">
                  {formatUnitCostCentsBRL(newNormalizedCostCents, ingredient.unit)}
                </strong>
              </span>
              {deltaPct !== null && (
                <span className={`font-mono tabular-nums font-semibold ${deltaPct > 0.05 ? 'text-red-700' : deltaPct < -0.05 ? 'text-emerald-700' : 'text-slate-600'}`}>
                  ({formatSignedPercentBR(deltaPct)})
                </span>
              )}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
