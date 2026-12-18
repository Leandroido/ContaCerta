import { ShoppingBag } from 'lucide-react';
import { FormModalShell } from '@/src/components/FormModalShell';
import { PurchaseItemsSection } from '@/src/components/ingredientPurchase/PurchaseItemsSection';
import { useIngredientPurchaseForm } from '@/src/hooks/useIngredientPurchaseForm';
import type { IngredientPurchaseInput } from '@/src/utils/ingredientAnalytics';
import { BLUEPRINT_LIMITS, formatBRL } from '@/src/utils/ledger';
import type { CustomUnit, CustomUnitInput, Ingredient, IngredientInput, RecipeItem } from '@/src/types/ledger';

interface IngredientPurchaseModalProps {
  open: boolean;
  onClose: () => void;
  ingredients: Ingredient[];
  customUnits: CustomUnit[];
  recipeItems: RecipeItem[];
  onCreateCustomUnit?: (input: CustomUnitInput) => Promise<CustomUnit>;
  onCreateIngredient: (input: IngredientInput) => Promise<string>;
  onRegisterPurchase: (input: IngredientPurchaseInput) => Promise<{
    updatedIngredientsCount: number;
    affectedProductsCount: number;
    totalSpentCents: number;
  }>;
  onPurchaseCompleted: (summaryMessage: string) => void;
}

/** Modal para registrar compra múltipla de ingredientes, atualizar custos e gravar histórico. */
export function IngredientPurchaseModal(props: IngredientPurchaseModalProps) {
  if (!props.open) return null;
  return <IngredientPurchaseModalContent {...props} />;
}

function IngredientPurchaseModalContent({
  onClose, ingredients, customUnits, recipeItems, onCreateCustomUnit,
  onCreateIngredient, onRegisterPurchase, onPurchaseCompleted,
}: IngredientPurchaseModalProps) {
  const form = useIngredientPurchaseForm({
    ingredients, customUnits, recipeItems, onClose,
    onCreateIngredient, onRegisterPurchase, onPurchaseCompleted,
  });

  const { itemsCount, affectedProductsCount, totalCents } = form.liveTotals;

  return (
    <FormModalShell
      title={
        <span className="flex items-center gap-2">
          <ShoppingBag className="w-5 h-5 text-slate-700 shrink-0" />
          <span>Registrar Entrada de Compra</span>
        </span>
      }
      subtitle="Lance vários ingredientes de uma vez para atualizar preços, gravar o histórico e recalcular o custo das receitas."
      maxWidthClassName="max-w-3xl"
      onCancel={form.handleClose}
      cancelDisabled={form.submitting || form.savingNewIng}
    >
      {form.error && (
        <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">{form.error}</div>
      )}

      <form onSubmit={form.handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-4">
            <label className="block text-sm font-medium text-slate-700 mb-1">Data da compra *</label>
            <input
              type="date"
              required
              value={form.purchaseDate}
              onChange={(e) => form.setPurchaseDate(e.target.value)}
              className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
          <div className="sm:col-span-8">
            <label className="block text-sm font-medium text-slate-700 mb-1">Fornecedor / Nota ou observação</label>
            <input
              type="text"
              maxLength={BLUEPRINT_LIMITS.INGREDIENT_NOTES_MAX - 20}
              value={form.supplierOrNotes}
              onChange={(e) => form.setSupplierOrNotes(e.target.value)}
              placeholder="Ex.: Atacadão Centro · NF 1248"
              className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
        </div>

        <PurchaseItemsSection
          rows={form.rows} setRows={form.setRows} ingredients={ingredients}
          ingredientsById={form.ingredientsById} selectedIds={form.selectedIds}
          customUnits={customUnits} recipeItems={recipeItems}
          measureUnitOptions={form.measureUnitOptions}
          showNewIng={form.showNewIng} setShowNewIng={form.setShowNewIng}
          newIngName={form.newIngName} setNewIngName={form.setNewIngName}
          newIngQtyText={form.newIngQtyText} setNewIngQtyText={form.setNewIngQtyText}
          newIngUnit={form.newIngUnit} setNewIngUnit={form.setNewIngUnit}
          newIngPriceText={form.newIngPriceText} setNewIngPriceText={form.setNewIngPriceText}
          newIngError={form.newIngError} setNewIngError={form.setNewIngError}
          savingNewIng={form.savingNewIng} onCreateCustomUnit={onCreateCustomUnit}
          onAddRow={form.handleAddRow} onRemoveRow={form.handleRemoveRow}
          onChangeIngredient={form.handleChangeIngredient}
          onSaveInlineIngredient={form.handleSaveInlineIngredient}
        />

        <div className="bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="text-slate-600">
            <span className="font-semibold text-slate-900">{itemsCount}</span>{' '}
            {itemsCount === 1 ? 'item selecionado' : 'itens selecionados'}
            <span aria-hidden="true"> · </span>
            <span className="font-semibold text-slate-900">{affectedProductsCount}</span>{' '}
            {affectedProductsCount === 1 ? 'produto com custo recalculado' : 'produtos com custo recalculado'}
          </div>
          <div className="font-mono tabular-nums text-sm font-bold text-slate-900">
            Total da compra: {formatBRL(totalCents)}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-3 pt-1">
          <button
            type="submit"
            disabled={form.submitting || form.rows.length === 0}
            className="min-h-[44px] sm:min-h-0 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-60"
          >
            {form.submitting ? 'Atualizando preços...' : 'Registrar Compra e Atualizar Preços'}
          </button>
        </div>
      </form>
    </FormModalShell>
  );
}
