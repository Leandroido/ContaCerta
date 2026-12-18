import type { Dispatch, SetStateAction } from 'react';
import { Plus } from 'lucide-react';
import { PurchaseInlineIngredientForm } from '@/src/components/ingredientPurchase/PurchaseInlineIngredientForm';
import { PurchaseItemRow } from '@/src/components/ingredientPurchase/PurchaseItemRow';
import type { PurchaseDraftRow } from '@/src/hooks/useIngredientPurchaseForm';
import type { CustomUnit, CustomUnitInput, Ingredient, MeasureUnit, RecipeItem, UnitOption } from '@/src/types/ledger';

interface PurchaseItemsSectionProps {
  rows: PurchaseDraftRow[];
  setRows: Dispatch<SetStateAction<PurchaseDraftRow[]>>;
  ingredients: Ingredient[];
  ingredientsById: Map<string, Ingredient>;
  selectedIds: Set<string>;
  customUnits: CustomUnit[];
  recipeItems: RecipeItem[];
  measureUnitOptions: UnitOption[];
  showNewIng: boolean;
  setShowNewIng: Dispatch<SetStateAction<boolean>>;
  newIngName: string;
  setNewIngName: (v: string) => void;
  newIngQtyText: string;
  setNewIngQtyText: (v: string) => void;
  newIngUnit: MeasureUnit;
  setNewIngUnit: (v: MeasureUnit) => void;
  newIngPriceText: string;
  setNewIngPriceText: (v: string) => void;
  newIngError: string | null;
  setNewIngError: (v: string | null) => void;
  savingNewIng: boolean;
  onCreateCustomUnit?: (input: CustomUnitInput) => Promise<CustomUnit>;
  onAddRow: () => void;
  onRemoveRow: (key: string) => void;
  onChangeIngredient: (key: string, ingredientId: string) => void;
  onSaveInlineIngredient: () => Promise<void>;
}

/**
 * Seção de itens da compra com botão de adição, cadastro rápido inline e lista editável.
 */
export function PurchaseItemsSection(props: PurchaseItemsSectionProps) {
  const { rows, setRows, ingredients, ingredientsById, selectedIds, customUnits, recipeItems } = props;

  const handleUpdateRow = (key: string, patch: Partial<PurchaseDraftRow>) => {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  };

  return (
    <div className="border-t border-slate-200 pt-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold text-slate-900">Itens comprados ({rows.length})</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              props.setNewIngError(null);
              props.setShowNewIng((v) => !v);
            }}
            className="min-h-[38px] px-3 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap"
          >
            {props.showNewIng ? 'Fechar novo ingr.' : '+ Novo ingrediente'}
          </button>
          <button
            type="button"
            disabled={ingredients.length === 0}
            onClick={props.onAddRow}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-40 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Adicionar item
          </button>
        </div>
      </div>

      {props.showNewIng && (
        <PurchaseInlineIngredientForm
          name={props.newIngName} setName={props.setNewIngName}
          qtyText={props.newIngQtyText} setQtyText={props.setNewIngQtyText}
          unit={props.newIngUnit} setUnit={props.setNewIngUnit}
          priceText={props.newIngPriceText} setPriceText={props.setNewIngPriceText}
          error={props.newIngError} saving={props.savingNewIng}
          measureUnitOptions={props.measureUnitOptions} onCreateCustomUnit={props.onCreateCustomUnit}
          onCancel={() => props.setShowNewIng(false)} onSave={props.onSaveInlineIngredient}
        />
      )}

      {rows.length === 0 ? (
        <div className="py-8 px-4 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg">
          {ingredients.length === 0
            ? 'Cadastre o primeiro ingrediente acima para incluí-lo nesta compra.'
            : 'Clique em "Adicionar item" para incluir ingredientes nesta compra.'}
        </div>
      ) : (
        <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
          {rows.map((row) => (
            <PurchaseItemRow
              key={row.key}
              row={row}
              ingredient={ingredientsById.get(row.ingredientId)}
              ingredients={ingredients}
              selectedIds={selectedIds}
              customUnits={customUnits}
              recipeItems={recipeItems}
              onChangeIngredient={props.onChangeIngredient}
              onUpdateRow={handleUpdateRow}
              onRemoveRow={props.onRemoveRow}
            />
          ))}
        </div>
      )}
    </div>
  );
}
