import React from 'react';
import { CheckCircle2, Layers, Pencil, Plus, Scale, Trash2, X } from 'lucide-react';
import { CategorySelectWithCreate } from '@/src/components/CategorySelectWithCreate';
import { UnitSelectWithCreate } from '@/src/components/UnitSelectWithCreate';
import {
  formatProductQtyText,
  type IngredientFormState,
  type ProductFormState,
  type RecipeDraftRow,
} from '@/src/hooks/useProductsCatalog';
import {
  BLUEPRINT_LIMITS,
  computeIngredientLineCost,
  formatBRL,
  getCompatibleUnits,
  parsePositiveQuantity,
} from '@/src/utils/ledger';
import type {
  CustomUnit,
  CustomUnitInput,
  Ingredient,
  MeasureUnit,
  Product,
  ProductCategory,
  ProductCategoryInput,
  RecipeCostSummary,
  UnitOption,
} from '@/src/types/ledger';

interface ProductFormModalProps {
  open: boolean;
  onClose: () => void;
  editingProduct: Product | null;
  duplicatingProduct: boolean;
  convertingFromKit: boolean;
  canEdit: boolean;
  form: ProductFormState;
  setForm: React.Dispatch<React.SetStateAction<ProductFormState>>;
  recipeRows: RecipeDraftRow[];
  setRecipeRows: React.Dispatch<React.SetStateAction<RecipeDraftRow[]>>;
  submitting: boolean;
  formError: string | null;
  recipeActionError: string | null;
  setRecipeActionError: (error: string | null) => void;
  showInlineIngForm: boolean;
  setShowInlineIngForm: React.Dispatch<React.SetStateAction<boolean>>;
  inlineIngForm: IngredientFormState;
  setInlineIngForm: React.Dispatch<React.SetStateAction<IngredientFormState>>;
  inlineIngError: string | null;
  setInlineIngError: (error: string | null) => void;
  savingInlineIng: boolean;
  ingredients: Ingredient[];
  ingredientsById: Map<string, Ingredient>;
  customUnits: CustomUnit[];
  productUnitOptions: UnitOption[];
  measureUnitOptions: UnitOption[];
  categoryOptions: string[];
  liveRecipeSummary: RecipeCostSummary | null;
  sellingPriceCentsDraft: number | null;
  effectiveDraftCostCents: number | undefined;
  onCreateCategory?: (input: ProductCategoryInput) => Promise<ProductCategory>;
  onCreateCustomUnit?: (input: CustomUnitInput) => Promise<CustomUnit>;
  onAddRecipeRow: () => void;
  onRemoveRecipeRow: (key: string) => void;
  onChangeRecipeIngredient: (key: string, nextIngredientId: string) => void;
  onConcludeRecipe: () => void;
  onSaveInlineIngredient: () => Promise<void>;
  onConvertToKit: (product: Product) => void;
  onSubmit: (e: React.FormEvent) => Promise<void>;
}

/**
 * Modal de cadastro e edição de produtos e ficha técnica (receita).
 */
export function ProductFormModal({
  open,
  onClose,
  editingProduct,
  duplicatingProduct,
  convertingFromKit,
  canEdit,
  form,
  setForm,
  recipeRows,
  setRecipeRows,
  submitting,
  formError,
  recipeActionError,
  setRecipeActionError,
  showInlineIngForm,
  setShowInlineIngForm,
  inlineIngForm,
  setInlineIngForm,
  inlineIngError,
  setInlineIngError,
  savingInlineIng,
  ingredients,
  ingredientsById,
  customUnits,
  productUnitOptions,
  measureUnitOptions,
  categoryOptions,
  liveRecipeSummary,
  sellingPriceCentsDraft,
  effectiveDraftCostCents,
  onCreateCategory,
  onCreateCustomUnit,
  onAddRecipeRow,
  onRemoveRecipeRow,
  onChangeRecipeIngredient,
  onConcludeRecipe,
  onSaveInlineIngredient,
  onConvertToKit,
  onSubmit,
}: ProductFormModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/50">
      <div className="bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl w-full max-w-2xl p-5 sm:p-6 space-y-5 max-h-[92dvh] overflow-y-auto pb-safe">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            {convertingFromKit
              ? 'Converter Kit em Produto'
              : editingProduct
                ? 'Editar Produto e Receita'
                : duplicatingProduct
                  ? 'Duplicar Produto'
                  : 'Novo Produto'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {convertingFromKit && (
          <div className="p-3 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg">
            Os produtos agrupados deste kit serão removidos ao salvar, mantendo os ingredientes abaixo na receita do produto.
          </div>
        )}

        {formError && (
          <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">{formError}</div>
        )}

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Nome do produto *</label>
            <input
              type="text"
              required
              maxLength={BLUEPRINT_LIMITS.PRODUCT_NAME_MAX}
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Ex.: Bolo de Chocolate 1kg"
              className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Código / SKU</label>
              <input
                type="text"
                maxLength={BLUEPRINT_LIMITS.PRODUCT_SKU_MAX}
                value={form.sku}
                onChange={(e) => setForm((f) => ({ ...f, sku: e.target.value }))}
                placeholder="Ex.: BOL-01"
                className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Categoria *</label>
              <CategorySelectWithCreate
                value={form.category}
                onChange={(nextCategory) => setForm((f) => ({ ...f, category: nextCategory }))}
                categories={categoryOptions}
                onCreateCategory={onCreateCategory}
                placeholder="Ex.: Confeitaria"
                ariaLabel="Categoria do produto"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Unidade de venda *</label>
              <UnitSelectWithCreate
                value={form.unit}
                onChange={(nextUnit) => setForm((f) => ({ ...f, unit: nextUnit }))}
                options={productUnitOptions}
                onCreateUnit={onCreateCustomUnit}
                ariaLabel="Unidade de venda"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Preço de venda (R$) *</label>
              <input
                type="text"
                inputMode="decimal"
                required
                value={form.priceText}
                onChange={(e) => setForm((f) => ({ ...f, priceText: e.target.value }))}
                placeholder="Ex.: 48,00 ou 0,00"
                className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1.5">
                    <Scale className="w-4 h-4 text-slate-600" />
                    Receita e Preço de Custo
                  </span>
                  {recipeRows.length > 0 && form.recipeCompleted && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Concluída
                    </span>
                  )}
                </h3>
                <p className="text-xs text-slate-500">
                  Cadastre ou adicione ingredientes para calcular o custo automaticamente ou informe um custo manual.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setInlineIngError(null);
                    setShowInlineIngForm((v) => !v);
                  }}
                  className="min-h-[38px] px-2.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap"
                >
                  {showInlineIngForm ? 'Fechar novo ingr.' : '+ Novo ingrediente'}
                </button>
                <button
                  type="button"
                  disabled={ingredients.length === 0}
                  onClick={onAddRecipeRow}
                  className="min-h-[38px] inline-flex items-center gap-1 px-2.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-40 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Adicionar na receita
                </button>
              </div>
            </div>

            {recipeActionError && (
              <div className="p-2.5 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">
                {recipeActionError}
              </div>
            )}

            {showInlineIngForm && (
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900">Cadastrar novo ingrediente</span>
                  <button
                    type="button"
                    onClick={() => setShowInlineIngForm(false)}
                    className="text-xs text-slate-500 hover:text-slate-900"
                  >
                    Cancelar
                  </button>
                </div>
                {inlineIngError && (
                  <div className="p-2 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">
                    {inlineIngError}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <div className="sm:col-span-4">
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">Nome *</label>
                    <input
                      type="text"
                      maxLength={BLUEPRINT_LIMITS.INGREDIENT_NAME_MAX}
                      value={inlineIngForm.name}
                      onChange={(e) => setInlineIngForm((f) => ({ ...f, name: e.target.value }))}
                      placeholder="Ex.: Farinha de Trigo"
                      className="w-full px-2.5 py-2 sm:py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">Qtd. Ref. *</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={inlineIngForm.packageQuantityText}
                      onChange={(e) =>
                        setInlineIngForm((f) => ({ ...f, packageQuantityText: e.target.value }))
                      }
                      placeholder="1"
                      className="w-full px-2.5 py-2 sm:py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">Medida *</label>
                    <UnitSelectWithCreate
                      value={inlineIngForm.unit}
                      onChange={(nextUnit) =>
                        setInlineIngForm((f) => ({ ...f, unit: nextUnit as MeasureUnit }))
                      }
                      options={measureUnitOptions}
                      onCreateUnit={onCreateCustomUnit}
                      shortLabel
                      selectClassName="flex-1 min-w-0 px-2 py-2 sm:py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                      ariaLabel="Medida do ingrediente"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">Valor pago (R$) *</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={inlineIngForm.packagePriceText}
                      onChange={(e) =>
                        setInlineIngForm((f) => ({ ...f, packagePriceText: e.target.value }))
                      }
                      placeholder="Ex.: 6,50"
                      className="w-full px-2.5 py-2 sm:py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={savingInlineIng}
                    onClick={() => void onSaveInlineIngredient()}
                    className="min-h-[40px] sm:min-h-0 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-60"
                  >
                    {savingInlineIng ? 'Salvando...' : 'Salvar e adicionar na receita'}
                  </button>
                </div>
              </div>
            )}

            {recipeRows.length > 0 ? (
              form.recipeCompleted ? (
                <div className="bg-emerald-50/60 border border-emerald-200 rounded-lg p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                      <div className="text-xs">
                        <p className="font-semibold text-emerald-900">Receita concluída</p>
                        <p className="text-emerald-800">
                          {recipeRows.length} {recipeRows.length === 1 ? 'ingrediente' : 'ingredientes'} · Rendimento:{' '}
                          <span className="font-mono tabular-nums font-medium">
                            {form.recipeYieldText || '1'} {form.unit}
                          </span>
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setRecipeActionError(null);
                        setForm((f) => ({ ...f, recipeCompleted: false }));
                      }}
                      className="min-h-[38px] inline-flex items-center gap-1.5 px-3 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Reabrir receita
                    </button>
                  </div>

                  <div className="bg-white border border-emerald-200/80 rounded-lg divide-y divide-slate-100">
                    {recipeRows.map((row) => {
                      const ing = ingredientsById.get(row.ingredientId);
                      const qty = parsePositiveQuantity(row.quantityText) ?? 0;
                      const lineCost = ing ? computeIngredientLineCost(qty, row.unit, ing, customUnits) : null;
                      return (
                        <div
                          key={row.key}
                          className="px-3 py-2 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-medium text-slate-900">{ing?.name ?? 'Ingrediente'}</span>
                            <span className="text-slate-500 ml-2 font-mono tabular-nums">
                              {row.quantityText} {row.unit}
                            </span>
                          </div>
                          <span className="font-mono tabular-nums font-medium text-slate-900 shrink-0">
                            {lineCost?.compatible ? formatBRL(lineCost.roundedCents) : '—'}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 pt-1 text-xs">
                    <div>
                      <span className="block text-slate-500">Custo total da receita</span>
                      <span className="text-sm font-bold font-mono tabular-nums text-slate-900">
                        {formatBRL(liveRecipeSummary?.batchCostCents ?? 0)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-500">Custo por {form.unit}</span>
                      <span className="text-sm font-bold font-mono tabular-nums text-slate-900">
                        {formatBRL(liveRecipeSummary?.unitCostCents ?? 0)}
                      </span>
                    </div>
                    {sellingPriceCentsDraft !== null && effectiveDraftCostCents !== undefined && (
                      <div>
                        <span className="block text-slate-500">Lucro por {form.unit}</span>
                        <span
                          className={`text-sm font-bold font-mono tabular-nums ${
                            sellingPriceCentsDraft - effectiveDraftCostCents < 0
                              ? 'text-red-700'
                              : 'text-emerald-700'
                          }`}
                        >
                          {formatBRL(sellingPriceCentsDraft - effectiveDraftCostCents)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
                    {recipeRows.map((row) => {
                      const ing = ingredientsById.get(row.ingredientId);
                      const compatibleUnits = ing ? getCompatibleUnits(ing.unit, customUnits) : [row.unit];
                      const qty = parsePositiveQuantity(row.quantityText) ?? 0;
                      const lineCost = ing ? computeIngredientLineCost(qty, row.unit, ing, customUnits) : null;

                      return (
                        <div key={row.key} className="p-3 grid grid-cols-12 gap-2 items-end">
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
                    })}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 bg-slate-50 border border-slate-200 rounded-lg p-3.5 items-center">
                    <div className="sm:col-span-4">
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Rendimento da receita ({form.unit})
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={form.recipeYieldText}
                        onChange={(e) => setForm((f) => ({ ...f, recipeYieldText: e.target.value }))}
                        placeholder="1"
                        className="w-full px-2.5 py-2 sm:py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                      />
                    </div>

                    <div className="sm:col-span-8 flex flex-wrap items-center justify-between sm:justify-end gap-4 text-xs">
                      <div>
                        <span className="block text-slate-500">Custo total da receita</span>
                        <span className="text-sm font-bold font-mono tabular-nums text-slate-900">
                          {formatBRL(liveRecipeSummary?.batchCostCents ?? 0)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-slate-500">Custo por {form.unit}</span>
                        <span className="text-sm font-bold font-mono tabular-nums text-slate-900">
                          {formatBRL(liveRecipeSummary?.unitCostCents ?? 0)}
                        </span>
                      </div>
                      {sellingPriceCentsDraft !== null && effectiveDraftCostCents !== undefined && (
                        <div>
                          <span className="block text-slate-500">Lucro por {form.unit}</span>
                          <span
                            className={`text-sm font-bold font-mono tabular-nums ${
                              sellingPriceCentsDraft - effectiveDraftCostCents < 0
                                ? 'text-red-700'
                                : 'text-emerald-700'
                            }`}
                          >
                            {formatBRL(sellingPriceCentsDraft - effectiveDraftCostCents)}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-slate-500">
                      Ao finalizar os ingredientes e o rendimento, marque a receita como concluída.
                    </span>
                    <button
                      type="button"
                      onClick={onConcludeRecipe}
                      className="min-h-[40px] sm:min-h-[36px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg whitespace-nowrap"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Concluir receita
                    </button>
                  </div>
                </div>
              )
            ) : (
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <div className="text-xs text-slate-600">
                  Sem receita vinculada. Você pode cadastrar ingredientes acima ou informar o custo unitário manualmente para itens de revenda.
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Custo unitário manual (R$)
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={form.manualCostText}
                    onChange={(e) => setForm((f) => ({ ...f, manualCostText: e.target.value }))}
                    placeholder="Opcional (ex.: 15,00)"
                    className="w-full px-3 py-2 sm:py-1.5 text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="product-recipe-notes" className="block text-xs font-medium text-slate-700">
                  Observação da receita
                </label>
                <span className="text-[11px] font-mono tabular-nums text-slate-400">
                  {form.recipeNotes.length}/{BLUEPRINT_LIMITS.PRODUCT_RECIPE_NOTES_MAX}
                </span>
              </div>
              <textarea
                id="product-recipe-notes"
                rows={2}
                maxLength={BLUEPRINT_LIMITS.PRODUCT_RECIPE_NOTES_MAX}
                value={form.recipeNotes}
                onChange={(e) => setForm((f) => ({ ...f, recipeNotes: e.target.value }))}
                placeholder="Ex.: Modo de preparo, tempo de forno, ponto da massa ou observações de rendimento..."
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 resize-y"
              />
            </div>

            {sellingPriceCentsDraft !== null &&
              effectiveDraftCostCents !== undefined &&
              sellingPriceCentsDraft < effectiveDraftCostCents && (
                <p className="text-xs font-medium text-red-700">
                  Atenção: o preço de venda ({formatBRL(sellingPriceCentsDraft)}) está abaixo do custo unitário calculado ({formatBRL(effectiveDraftCostCents)}).
                </p>
              )}
          </div>

          <div className="space-y-2">
            <label className="min-h-[40px] flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(e) => setForm((f) => ({ ...f, active: e.target.checked }))}
                className="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
              />
              Produto ativo para vendas
            </label>

            <label className="min-h-[40px] flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.showInSales}
                onChange={(e) => setForm((f) => ({ ...f, showInSales: e.target.checked }))}
                className="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
              />
              Exibir no campo produto da página Nova Venda
            </label>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 pt-2">
            <div>
              {editingProduct && !convertingFromKit && canEdit && (
                <button
                  type="button"
                  onClick={() => onConvertToKit(editingProduct)}
                  className="w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Layers className="w-3.5 h-3.5" />
                  Converter em Kit
                </button>
              )}
            </div>

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-3">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] sm:min-h-0 px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[44px] sm:min-h-0 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-60"
              >
                {submitting
                  ? 'Salvando...'
                  : convertingFromKit
                    ? 'Converter e Salvar Produto'
                    : editingProduct
                      ? 'Salvar Alterações'
                      : 'Salvar Produto'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
