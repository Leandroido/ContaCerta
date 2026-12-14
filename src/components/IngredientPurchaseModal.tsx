import React, { useMemo, useState } from 'react';
import { Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { UnitSelectWithCreate } from '@/src/components/UnitSelectWithCreate';
import {
  computeNormalizedUnitCostCents,
  formatSignedPercentBR,
  formatUnitCostCentsBRL,
  getAllowedUnitsForIngredientPurchase,
  validateBulkIngredientPurchase,
  type IngredientPurchaseInput,
} from '@/src/lib/ingredientAnalytics';
import {
  BLUEPRINT_LIMITS,
  centsToInputString,
  formatBRL,
  formatIngredientNormalizedCost,
  getTodayISODate,
  MEASURE_UNITS,
  mergeUnitOptions,
  parseBRLToCents,
  parsePositiveQuantity,
} from '@/src/lib/ledger';
import type {
  CustomUnit,
  CustomUnitInput,
  Ingredient,
  IngredientInput,
  MeasureUnit,
  RecipeItem,
} from '@/src/types/ledger';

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

interface PurchaseDraftRow {
  key: string;
  ingredientId: string;
  quantityText: string;
  unit: MeasureUnit;
  priceText: string;
  notes: string;
}

function formatQtyText(qty: number): string {
  return String(qty).replace('.', ',');
}

function buildInitialRow(ingredient: Ingredient | undefined, index: number): PurchaseDraftRow {
  return {
    key: `buy-${Date.now()}-${index}`,
    ingredientId: ingredient?.id ?? '',
    quantityText: ingredient ? formatQtyText(ingredient.packageQuantity) : '1',
    unit: ingredient?.unit ?? 'kg',
    priceText: ingredient ? centsToInputString(ingredient.packagePriceCents) : '',
    notes: '',
  };
}

export function IngredientPurchaseModal({
  open,
  onClose,
  ingredients,
  customUnits,
  recipeItems,
  onCreateCustomUnit,
  onCreateIngredient,
  onRegisterPurchase,
  onPurchaseCompleted,
}: IngredientPurchaseModalProps) {
  const todayIso = getTodayISODate();
  const [purchaseDate, setPurchaseDate] = useState<string>(todayIso);
  const [supplierOrNotes, setSupplierOrNotes] = useState<string>('');
  const [rows, setRows] = useState<PurchaseDraftRow[]>(() =>
    ingredients.length > 0 ? [buildInitialRow(ingredients[0], 0)] : []
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Inline quick new ingredient creator inside purchase entry
  const [showNewIng, setShowNewIng] = useState<boolean>(ingredients.length === 0);
  const [newIngName, setNewIngName] = useState('');
  const [newIngQtyText, setNewIngQtyText] = useState('1');
  const [newIngUnit, setNewIngUnit] = useState<MeasureUnit>('kg');
  const [newIngPriceText, setNewIngPriceText] = useState('');
  const [newIngError, setNewIngError] = useState<string | null>(null);
  const [savingNewIng, setSavingNewIng] = useState(false);

  const measureUnitOptions = useMemo(
    () => mergeUnitOptions(MEASURE_UNITS, customUnits),
    [customUnits]
  );

  const ingredientsById = useMemo(() => {
    const map = new Map<string, Ingredient>();
    for (const ing of ingredients) {
      map.set(ing.id, ing);
    }
    return map;
  }, [ingredients]);

  const selectedIds = useMemo(() => new Set(rows.map((r) => r.ingredientId).filter(Boolean)), [rows]);

  const liveTotals = useMemo(() => {
    let totalCents = 0;
    const touchedIds = new Set<string>();
    for (const row of rows) {
      if (row.ingredientId) touchedIds.add(row.ingredientId);
      const parsed = parseBRLToCents(row.priceText);
      if (parsed !== null) totalCents += parsed;
    }
    const affectedProducts = new Set<string>();
    for (const r of recipeItems) {
      if (touchedIds.has(r.ingredientId)) affectedProducts.add(r.productId);
    }
    return {
      totalCents,
      itemsCount: rows.length,
      affectedProductsCount: affectedProducts.size,
    };
  }, [rows, recipeItems]);

  if (!open) return null;

  function findNextUnselectedIngredient(): Ingredient | undefined {
    return ingredients.find((ing) => !selectedIds.has(ing.id)) ?? ingredients[0];
  }

  function handleAddRow() {
    const nextIng = findNextUnselectedIngredient();
    setRows((prev) => [...prev, buildInitialRow(nextIng, prev.length)]);
    setError(null);
  }

  function handleRemoveRow(key: string) {
    setRows((prev) => prev.filter((r) => r.key !== key));
  }

  function handleChangeIngredient(key: string, nextIngredientId: string) {
    const ing = ingredientsById.get(nextIngredientId);
    setRows((prev) =>
      prev.map((row) => {
        if (row.key !== key) return row;
        if (!ing) return { ...row, ingredientId: nextIngredientId };
        return {
          ...row,
          ingredientId: ing.id,
          unit: ing.unit,
          quantityText: formatQtyText(ing.packageQuantity),
          priceText: centsToInputString(ing.packagePriceCents),
        };
      })
    );
  }

  async function handleSaveInlineIngredient() {
    setNewIngError(null);
    const qty = parsePositiveQuantity(newIngQtyText);
    if (qty === null) {
      setNewIngError('Informe uma quantidade válida (maior que zero).');
      return;
    }
    const priceCents = parseBRLToCents(newIngPriceText);
    if (priceCents === null) {
      setNewIngError('Informe o valor pago válido (ex.: 18,90).');
      return;
    }

    setSavingNewIng(true);
    try {
      const createdId = await onCreateIngredient({
        name: newIngName,
        unit: newIngUnit,
        packageQuantity: qty,
        packagePriceCents: priceCents,
        notes: supplierOrNotes.trim() ? `Compra — ${supplierOrNotes.trim()}` : '',
        recordedDate: purchaseDate || todayIso,
      });

      setRows((prev) => [
        ...prev,
        {
          key: `buy-${Date.now()}-${prev.length}`,
          ingredientId: createdId,
          quantityText: formatQtyText(qty),
          unit: newIngUnit,
          priceText: centsToInputString(priceCents),
          notes: '',
        },
      ]);

      setNewIngName('');
      setNewIngQtyText('1');
      setNewIngPriceText('');
      setShowNewIng(false);
    } catch (err) {
      setNewIngError(err instanceof Error ? err.message : 'Erro ao cadastrar ingrediente.');
    } finally {
      setSavingNewIng(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (rows.length === 0) {
      setError('Adicione pelo menos um ingrediente na lista da compra.');
      return;
    }

    const parsedItems: IngredientPurchaseInput['items'] = [];
    for (let i = 0; i < rows.length; i += 1) {
      const row = rows[i];
      const ing = ingredientsById.get(row.ingredientId);
      if (!ing) {
        setError(`Item ${i + 1}: selecione um ingrediente.`);
        return;
      }
      const qty = parsePositiveQuantity(row.quantityText);
      if (qty === null) {
        setError(`Informe uma quantidade válida para "${ing.name}".`);
        return;
      }
      const priceCents = parseBRLToCents(row.priceText);
      if (priceCents === null) {
        setError(`Informe o valor pago para "${ing.name}".`);
        return;
      }
      parsedItems.push({
        ingredientId: ing.id,
        packageQuantity: qty,
        unit: row.unit,
        packagePriceCents: priceCents,
        notes: row.notes,
      });
    }

    const payload: IngredientPurchaseInput = {
      purchaseDate: purchaseDate || todayIso,
      supplierOrNotes,
      items: parsedItems,
    };

    const check = validateBulkIngredientPurchase(payload, ingredientsById, recipeItems);
    if (!check.valid) {
      setError(check.errors[0]);
      return;
    }

    setSubmitting(true);
    try {
      const result = await onRegisterPurchase(payload);
      const ingLabel =
        result.updatedIngredientsCount === 1
          ? '1 ingrediente atualizado'
          : `${result.updatedIngredientsCount} ingredientes atualizados`;
      const prodLabel =
        result.affectedProductsCount === 0
          ? ''
          : result.affectedProductsCount === 1
            ? ' e 1 receita recalculada'
            : ` e ${result.affectedProductsCount} receitas recalculadas`;
      onPurchaseCompleted(
        `Compra registrada (${formatBRL(result.totalSpentCents)}): ${ingLabel}${prodLabel}.`
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao registrar entrada de compra.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/50">
      <div className="bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl w-full max-w-3xl p-5 sm:p-6 space-y-5 max-h-[92dvh] overflow-y-auto pb-safe">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-slate-700" />
              Registrar Entrada de Compra
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Lance vários ingredientes de uma vez para atualizar preços, gravar o histórico e recalcular o custo das receitas.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-4">
              <label className="block text-sm font-medium text-slate-700 mb-1">Data da compra *</label>
              <input
                type="date"
                required
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div className="sm:col-span-8">
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Fornecedor / Nota ou observação
              </label>
              <input
                type="text"
                maxLength={BLUEPRINT_LIMITS.INGREDIENT_NOTES_MAX - 20}
                value={supplierOrNotes}
                onChange={(e) => setSupplierOrNotes(e.target.value)}
                placeholder="Ex.: Atacadão Centro · NF 1248"
                className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </div>

          {/* Items Header + Inline Ingredient Creator Toggle */}
          <div className="border-t border-slate-200 pt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-slate-900">
                Itens comprados ({rows.length})
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setNewIngError(null);
                    setShowNewIng((v) => !v);
                  }}
                  className="min-h-[38px] px-3 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap"
                >
                  {showNewIng ? 'Fechar novo ingr.' : '+ Novo ingrediente'}
                </button>
                <button
                  type="button"
                  disabled={ingredients.length === 0}
                  onClick={handleAddRow}
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-40 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Adicionar item
                </button>
              </div>
            </div>

            {showNewIng && (
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900">
                    Cadastrar ingrediente que ainda não está na lista
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowNewIng(false)}
                    className="text-xs text-slate-500 hover:text-slate-900"
                  >
                    Cancelar
                  </button>
                </div>
                {newIngError && (
                  <div className="p-2 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">
                    {newIngError}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <div className="sm:col-span-5">
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">Nome *</label>
                    <input
                      type="text"
                      maxLength={BLUEPRINT_LIMITS.INGREDIENT_NAME_MAX}
                      value={newIngName}
                      onChange={(e) => setNewIngName(e.target.value)}
                      placeholder="Ex.: Chocolate em Pó 50%"
                      className="w-full px-2.5 py-2 sm:py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">Qtd. *</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={newIngQtyText}
                      onChange={(e) => setNewIngQtyText(e.target.value)}
                      className="w-full px-2.5 py-2 sm:py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">Medida *</label>
                    <UnitSelectWithCreate
                      value={newIngUnit}
                      onChange={(val) => setNewIngUnit(val as MeasureUnit)}
                      options={measureUnitOptions}
                      onCreateUnit={onCreateCustomUnit}
                      shortLabel
                      selectClassName="flex-1 min-w-0 px-2 py-2 sm:py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                      ariaLabel="Unidade do novo ingrediente"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">Valor pago (R$) *</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={newIngPriceText}
                      onChange={(e) => setNewIngPriceText(e.target.value)}
                      placeholder="Ex.: 24,90"
                      className="w-full px-2.5 py-2 sm:py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={savingNewIng}
                    onClick={() => void handleSaveInlineIngredient()}
                    className="min-h-[40px] sm:min-h-0 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-60"
                  >
                    {savingNewIng ? 'Cadastrando...' : 'Cadastrar e incluir na compra'}
                  </button>
                </div>
              </div>
            )}

            {rows.length === 0 ? (
              <div className="py-8 px-4 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg">
                {ingredients.length === 0
                  ? 'Cadastre o primeiro ingrediente acima para incluí-lo nesta compra.'
                  : 'Clique em "Adicionar item" para incluir ingredientes nesta compra.'}
              </div>
            ) : (
              <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
                {rows.map((row) => {
                  const ing = ingredientsById.get(row.ingredientId);
                  const allowedUnits = ing ? getAllowedUnitsForIngredientPurchase(ing, recipeItems, customUnits) : [row.unit];
                  const draftQty = parsePositiveQuantity(row.quantityText);
                  const draftPrice = parseBRLToCents(row.priceText);

                  let newNormalizedCostCents: number | null = null;
                  let oldNormalizedCostCents: number | null = null;
                  let deltaPct: number | null = null;

                  if (ing && draftQty !== null && draftPrice !== null) {
                    newNormalizedCostCents = computeNormalizedUnitCostCents(
                      draftPrice,
                      draftQty,
                      row.unit,
                      ing.unit
                    );
                    oldNormalizedCostCents = computeNormalizedUnitCostCents(
                      ing.packagePriceCents,
                      ing.packageQuantity,
                      ing.unit,
                      ing.unit
                    );
                    if (
                      newNormalizedCostCents !== null &&
                      oldNormalizedCostCents !== null &&
                      oldNormalizedCostCents > 0
                    ) {
                      deltaPct = ((newNormalizedCostCents - oldNormalizedCostCents) / oldNormalizedCostCents) * 100;
                    }
                  }

                  return (
                    <div key={row.key} className="p-3 space-y-2">
                      <div className="grid grid-cols-12 gap-2 items-end">
                        <div className="col-span-12 sm:col-span-5">
                          <label className="block text-[11px] text-slate-500 mb-1">Ingrediente *</label>
                          <select
                            value={row.ingredientId}
                            onChange={(e) => handleChangeIngredient(row.key, e.target.value)}
                            className="w-full px-2.5 py-2 sm:py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                          >
                            {ingredients.map((item) => {
                              const usedInOtherRow =
                                item.id !== row.ingredientId && selectedIds.has(item.id);
                              return (
                                <option key={item.id} value={item.id} disabled={usedInOtherRow}>
                                  {item.name} ({formatBRL(item.packagePriceCents)} /{' '}
                                  {formatQtyText(item.packageQuantity)} {item.unit})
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
                            onChange={(e) =>
                              setRows((prev) =>
                                prev.map((r) =>
                                  r.key === row.key ? { ...r, quantityText: e.target.value } : r
                                )
                              )
                            }
                            placeholder="1"
                            className="w-full px-2.5 py-2 sm:py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                          />
                        </div>

                        <div className="col-span-4 sm:col-span-2">
                          <label className="block text-[11px] text-slate-500 mb-1">Medida *</label>
                          <select
                            value={row.unit}
                            onChange={(e) =>
                              setRows((prev) =>
                                prev.map((r) =>
                                  r.key === row.key ? { ...r, unit: e.target.value as MeasureUnit } : r
                                )
                              )
                            }
                            className="w-full px-2 py-2 sm:py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                          >
                            {allowedUnits.map((u) => (
                              <option key={u} value={u}>
                                {u}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="col-span-3 sm:col-span-2">
                          <label className="block text-[11px] text-slate-500 mb-1">Valor pago (R$) *</label>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={row.priceText}
                            onChange={(e) =>
                              setRows((prev) =>
                                prev.map((r) =>
                                  r.key === row.key ? { ...r, priceText: e.target.value } : r
                                )
                              )
                            }
                            placeholder="0,00"
                            className="w-full px-2.5 py-2 sm:py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                          />
                        </div>

                        <div className="col-span-1 flex justify-end">
                          <button
                            type="button"
                            onClick={() => handleRemoveRow(row.key)}
                            aria-label="Remover item da compra"
                            className="min-h-[40px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-red-700 rounded-lg"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {ing && (
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                          <span>
                            Anterior:{' '}
                            <span className="font-mono tabular-nums text-slate-700">
                              {formatIngredientNormalizedCost(
                                ing.packagePriceCents,
                                ing.packageQuantity,
                                ing.unit
                              )}
                            </span>
                          </span>
                          {newNormalizedCostCents !== null && (
                            <span className="flex items-center gap-2">
                              <span>
                                Novo custo:{' '}
                                <strong className="font-mono tabular-nums text-slate-900">
                                  {formatUnitCostCentsBRL(newNormalizedCostCents, ing.unit)}
                                </strong>
                              </span>
                              {deltaPct !== null && (
                                <span
                                  className={`font-mono tabular-nums font-semibold ${
                                    deltaPct > 0.05
                                      ? 'text-red-700'
                                      : deltaPct < -0.05
                                        ? 'text-emerald-700'
                                        : 'text-slate-600'
                                  }`}
                                >
                                  ({formatSignedPercentBR(deltaPct)})
                                </span>
                              )}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Summary Bar */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="text-slate-600">
              <span className="font-semibold text-slate-900">{liveTotals.itemsCount}</span>{' '}
              {liveTotals.itemsCount === 1 ? 'item selecionado' : 'itens selecionados'}
              <span aria-hidden="true"> · </span>
              <span className="font-semibold text-slate-900">{liveTotals.affectedProductsCount}</span>{' '}
              {liveTotals.affectedProductsCount === 1
                ? 'produto com custo recalculado'
                : 'produtos com custo recalculado'}
            </div>
            <div className="font-mono tabular-nums text-sm font-bold text-slate-900">
              Total da compra: {formatBRL(liveTotals.totalCents)}
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] sm:min-h-0 px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting || rows.length === 0}
              className="min-h-[44px] sm:min-h-0 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-60"
            >
              {submitting ? 'Atualizando preços...' : 'Registrar Compra e Atualizar Preços'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
