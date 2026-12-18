/**
 * Linha editável individual de ingrediente dentro da receita do produto.
 */
import type React from 'react';
import { Trash2 } from 'lucide-react';
import {
  formatProductQtyText,
  type RecipeDraftRow,
} from '@/src/hooks/useProductsCatalog';
import type { CustomUnit, Ingredient, MeasureUnit } from '@/src/types/ledger';
import {
  computeIngredientLineCost,
  formatBRL,
  getCompatibleUnits,
  parsePositiveQuantity,
} from '@/src/utils/ledger';

interface ProductRecipeRowItemProps {
  row: RecipeDraftRow;
  ingredients: Ingredient[];
  ingredientsById: Map<string, Ingredient>;
  customUnits: CustomUnit[];
  setRecipeRows: React.Dispatch<React.SetStateAction<RecipeDraftRow[]>>;
  onChangeRecipeIngredient: (key: string, nextIngredientId: string) => void;
  onRemoveRecipeRow: (key: string) => void;
}

/**
 * Renderiza seleção de ingrediente, quantidade, medida, custo calculado e remoção da linha.
 */
export function ProductRecipeRowItem({
  row,
  ingredients,
  ingredientsById,
  customUnits,
  setRecipeRows,
  onChangeRecipeIngredient,
  onRemoveRecipeRow,
}: ProductRecipeRowItemProps) {
  const ing = ingredientsById.get(row.ingredientId);
  const compatibleUnits = ing ? getCompatibleUnits(ing.unit, customUnits) : [row.unit];
  const qty = parsePositiveQuantity(row.quantityText) ?? 0;
  const lineCost = ing ? computeIngredientLineCost(qty, row.unit, ing, customUnits) : null;

  return (
    <div className="p-3 grid grid-cols-12 gap-2 items-end">
      <div className="col-span-12 sm:col-span-5">
        <label className="block text-[11px] text-slate-500 mb-1">Ingrediente</label>
        <select
          value={row.ingredientId}
          onChange={(e) => onChangeRecipeIngredient(row.key, e.target.value)}
          className="w-full px-2.5 py-2 sm:py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
        >
          {ingredients.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name} ({formatBRL(item.packagePriceCents)} / {formatProductQtyText(item.packageQuantity)}{' '}
              {item.unit})
            </option>
          ))}
        </select>
      </div>

      <div className="col-span-4 sm:col-span-2">
        <label className="block text-[11px] text-slate-500 mb-1">Qtd.</label>
        <input
          type="text"
          inputMode="decimal"
          value={row.quantityText}
          onChange={(e) =>
            setRecipeRows((prev) =>
              prev.map((r) => (r.key === row.key ? { ...r, quantityText: e.target.value } : r))
            )
          }
          className="w-full px-2.5 py-2 sm:py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
        />
      </div>

      <div className="col-span-4 sm:col-span-2">
        <label className="block text-[11px] text-slate-500 mb-1">Medida</label>
        <select
          value={row.unit}
          onChange={(e) =>
            setRecipeRows((prev) =>
              prev.map((r) =>
                r.key === row.key ? { ...r, unit: e.target.value as MeasureUnit } : r
              )
            )
          }
          className="w-full px-2 py-2 sm:py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
        >
          {compatibleUnits.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </select>
      </div>

      <div className="col-span-3 sm:col-span-2 text-right">
        <span className="block text-[11px] text-slate-500 mb-1">Custo linha</span>
        <span className="inline-block py-2 sm:py-1.5 text-xs font-mono tabular-nums font-medium text-slate-900">
          {lineCost?.compatible ? formatBRL(lineCost.roundedCents) : 'Incomp.'}
        </span>
      </div>

      <div className="col-span-1 flex justify-end">
        <button
          type="button"
          onClick={() => onRemoveRecipeRow(row.key)}
          aria-label="Remover ingrediente da receita"
          className="min-h-[40px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-red-700 rounded-lg"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
