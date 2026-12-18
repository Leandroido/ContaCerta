import React from 'react';
import { Trash2 } from 'lucide-react';
import type { KitIngredientDraftRow } from '@/src/hooks/useKitModalForm';
import type { CustomUnit, Ingredient, MeasureUnit } from '@/src/types/ledger';
import {
  computeIngredientLineCost,
  formatBRL,
  getCompatibleUnits,
  parsePositiveQuantity,
} from '@/src/utils/ledger';

interface KitExtraIngredientRowProps {
  row: KitIngredientDraftRow;
  ingredients: Ingredient[];
  ingredient: Ingredient | undefined;
  customUnits: CustomUnit[];
  onChangeIngredient: (key: string, nextIngredientId: string) => void;
  onChangeQuantity: (key: string, quantityText: string) => void;
  onChangeUnit: (key: string, unit: MeasureUnit) => void;
  onRemove: (key: string) => void;
}

function formatQtyText(qty: number): string {
  return String(qty).replace('.', ',');
}

/**
 * Linha editável de ingrediente adicional em um kit, com conversão de unidade e custo calculado.
 */
export function KitExtraIngredientRow({
  row,
  ingredients,
  ingredient,
  customUnits,
  onChangeIngredient,
  onChangeQuantity,
  onChangeUnit,
  onRemove,
}: KitExtraIngredientRowProps) {
  const compatibleUnits = ingredient ? getCompatibleUnits(ingredient.unit, customUnits) : [row.unit];
  const qty = parsePositiveQuantity(row.quantityText) ?? 0;
  const lineCost = ingredient ? computeIngredientLineCost(qty, row.unit, ingredient, customUnits) : null;

  return (
    <div className="p-3 grid grid-cols-12 gap-2 items-end">
      <div className="col-span-12 sm:col-span-5">
        <label className="block text-[11px] text-slate-500 mb-1">Ingrediente</label>
        <select
          value={row.ingredientId}
          onChange={(e) => onChangeIngredient(row.key, e.target.value)}
          className="w-full px-2.5 py-2 sm:py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
        >
          {ingredients.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name} ({formatBRL(item.packagePriceCents)} / {formatQtyText(item.packageQuantity)}{' '}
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
          onChange={(e) => onChangeQuantity(row.key, e.target.value)}
          className="w-full px-2.5 py-2 sm:py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
        />
      </div>

      <div className="col-span-4 sm:col-span-2">
        <label className="block text-[11px] text-slate-500 mb-1">Medida</label>
        <select
          value={row.unit}
          onChange={(e) => onChangeUnit(row.key, e.target.value as MeasureUnit)}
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
          onClick={() => onRemove(row.key)}
          aria-label={`Remover ${ingredient?.name ?? 'ingrediente'} do kit`}
          className="min-h-[40px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-red-700 rounded-lg"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
