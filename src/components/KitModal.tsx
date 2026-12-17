import React from 'react';
import { Layers, Package, Plus, Search, Trash2, X } from 'lucide-react';
import { CategorySelectWithCreate } from '@/src/components/CategorySelectWithCreate';
import { UnitSelectWithCreate } from '@/src/components/UnitSelectWithCreate';
import { useKitModalForm } from '@/src/hooks/useKitModalForm';
import {
  BLUEPRINT_LIMITS,
  centsToInputString,
  computeIngredientLineCost,
  formatBRL,
  getCompatibleUnits,
  parsePositiveQuantity,
  wouldCreateKitCycle,
} from '@/src/utils/ledger';
import type {
  CustomUnit,
  CustomUnitInput,
  Ingredient,
  IngredientInput,
  KitItem,
  KitItemInput,
  KitPricingMode,
  MeasureUnit,
  Product,
  ProductCategory,
  ProductCategoryInput,
  RecipeItem,
  RecipeItemInput,
} from '@/src/types/ledger';

export interface ConvertKitToProductDraft {
  kit: Product;
  name: string;
  sku: string;
  category: string;
  unit: string;
  priceText: string;
  active: boolean;
  showInSales: boolean;
  ingredientItems: Array<{
    ingredientId: string;
    quantityText: string;
    unit: MeasureUnit;
  }>;
}

interface KitModalProps {
  open: boolean;
  onClose: () => void;
  products: Product[];
  categories?: ProductCategory[];
  customUnits: CustomUnit[];
  ingredients: Ingredient[];
  recipeItems: RecipeItem[];
  kitItems: KitItem[];
  editingKit: Product | null;
  duplicateFromKit?: Product | null;
  onCreateCategory?: (input: ProductCategoryInput) => Promise<ProductCategory>;
  onCreateCustomUnit?: (input: CustomUnitInput) => Promise<CustomUnit>;
  onCreateIngredient?: (input: IngredientInput) => Promise<string>;
  onConvertToProduct?: (draft: ConvertKitToProductDraft) => void;
  onSaveKit: (opts: {
    productId?: string;
    name: string;
    sku: string;
    category: string;
    unit: string;
    unitPriceCents: number;
    active: boolean;
    showInSales: boolean;
    pricingMode: KitPricingMode;
    items: KitItemInput[];
    ingredientItems?: RecipeItemInput[];
  }) => Promise<string>;
}

function formatQtyText(qty: number): string {
  return String(qty).replace('.', ',');
}

/**
 * Modal de criação e edição de kits de produtos e ingredientes extras.
 */
export function KitModal(props: KitModalProps) {
  if (!props.open) return null;
  return <KitModalContent {...props} />;
}

function KitModalContent(props: KitModalProps) {
  const {
    products,
    customUnits,
    ingredients,
    kitItems,
    editingKit,
    onCreateCategory,
    onCreateCustomUnit,
    onCreateIngredient,
    onConvertToProduct,
  } = props;

  const {
    isConvertingProduct,
    isDuplicatingKit,
    name,
    setName,
    sku,
    setSku,
    category,
    setCategory,
    unit,
    setUnit,
    priceText,
    setPriceText,
    active,
    setActive,
    showInSales,
    setShowInSales,
    pricingMode,
    setPricingMode,
    rows,
    setRows,
    ingredientRows,
    setIngredientRows,
    showInlineIngForm,
    setShowInlineIngForm,
    inlineIngForm,
    setInlineIngForm,
    inlineIngError,
    setInlineIngError,
    savingInlineIng,
    productQuery,
    setProductQuery,
    submitting,
    formError,
    unitOptions,
    measureUnitOptions,
    categoryOptions,
    productsById,
    ingredientsById,
    selectedProductIds,
    availableProducts,
    liveSummary,
    parsedSellingPriceCents,
    liveProfitCents,
    addComponentProduct,
    removeRow,
    addIngredientRow,
    removeIngredientRow,
    handleChangeKitIngredient,
    handleSaveInlineIngredient,
    handleSubmit,
    handleClose,
  } = useKitModalForm(props);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/50">
      <div className="bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl w-full max-w-2xl p-5 sm:p-6 space-y-5 max-h-[92dvh] overflow-y-auto pb-safe">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
              <Layers className="w-5 h-5 text-slate-700" />
              {isConvertingProduct
                ? 'Converter Produto em Kit'
                : editingKit
                  ? 'Editar Kit de Produtos'
                  : isDuplicatingKit
                    ? 'Duplicar Kit de Produtos'
                    : 'Novo Kit de Produtos'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isConvertingProduct
                ? 'Selecione os produtos ou kits que formarão este kit e mantenha ou ajuste eventuais ingredientes adicionais.'
                : 'Agrupe produtos ou outros kits, adicione ingredientes extras opcionais e calcule o custo somando ou pela média.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Fechar janela"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {formError && (
          <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">{formError}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-7">
                <label className="block text-sm font-medium text-slate-700 mb-1">Nome do kit *</label>
                <input
                  type="text"
                  required
                  maxLength={BLUEPRINT_LIMITS.PRODUCT_NAME_MAX}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex.: Kit Café Especial + Azeite"
                  className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
              <div className="sm:col-span-5">
                <label className="block text-sm font-medium text-slate-700 mb-1">Preço de venda (R$) *</label>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={priceText}
                  onChange={(e) => setPriceText(e.target.value)}
                  placeholder="Ex.: 89,90 ou 0,00"
                  className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Código / SKU</label>
                <input
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.PRODUCT_SKU_MAX}
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  placeholder="Ex.: KIT-01"
                  className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Categoria *</label>
                <CategorySelectWithCreate
                  value={category}
                  onChange={setCategory}
                  categories={categoryOptions}
                  onCreateCategory={onCreateCategory}
                  placeholder="Kits"
                  ariaLabel="Categoria do kit"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Unidade *</label>
                <UnitSelectWithCreate
                  value={unit}
                  onChange={setUnit}
                  options={unitOptions}
                  onCreateUnit={onCreateCustomUnit}
                  ariaLabel="Unidade do kit"
                />
              </div>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Produtos e kits agrupados *</h3>
                <p className="text-xs text-slate-500">
                  Selecione produtos individuais ou outros kits para compor este kit (kits em cascata).
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-600">
                {rows.length} {rows.length === 1 ? 'item selecionado' : 'itens selecionados'}
              </span>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={productQuery}
                onChange={(e) => setProductQuery(e.target.value)}
                placeholder="Buscar produto ou kit para adicionar..."
                className="w-full min-h-[42px] sm:min-h-0 pl-9 pr-3 py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            {availableProducts.length === 0 ? (
              <div className="p-3 text-xs text-slate-500 border border-dashed border-slate-300 rounded-lg text-center">
                {products.filter((p) => !editingKit || p.id !== editingKit.id).length === 0
                  ? 'Cadastre outros produtos antes de criar um kit.'
                  : 'Nenhum produto ou kit encontrado para essa busca.'}
              </div>
            ) : (
              <div className="max-h-44 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100">
                {availableProducts.map((p) => {
                  const alreadyAdded = selectedProductIds.has(p.id);
                  const wouldCycle =
                    Boolean(editingKit && p.isKit && wouldCreateKitCycle(editingKit.id, p.id, kitItems));
                  const disabled = alreadyAdded || wouldCycle;

                  return (
                    <div
                      key={p.id}
                      className="px-3 py-2 flex items-center justify-between gap-3 text-sm bg-white hover:bg-slate-50"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900 truncate">
                          {p.isKit ? `[Kit] ${p.name}` : p.name}
                        </p>
                        <p className="text-xs text-slate-500 truncate font-mono tabular-nums">
                          {[
                            p.category,
                            p.unit,
                            p.costPriceCents !== undefined ? `Custo ${formatBRL(p.costPriceCents)}` : 'Sem custo',
                            !p.active ? 'Inativo' : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-xs font-mono tabular-nums font-medium text-slate-700">
                          {formatBRL(p.unitPriceCents)}
                        </span>
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() => addComponentProduct(p.id)}
                          className={`min-h-[36px] px-2.5 inline-flex items-center gap-1 text-xs font-medium rounded-lg whitespace-nowrap transition-colors ${
                            disabled
                              ? 'bg-slate-100 text-slate-400 cursor-default'
                              : 'bg-slate-900 text-white hover:bg-slate-800'
                          }`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                          {alreadyAdded ? 'No kit' : wouldCycle ? 'Ciclo' : 'Adicionar'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {rows.length > 0 && (
              <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
                {rows.map((row) => {
                  const comp = productsById.get(row.componentProductId);
                  const qty = parsePositiveQuantity(row.quantityText) ?? 0;
                  const subtotalCostCents =
                    comp && comp.costPriceCents !== undefined ? Math.round(qty * comp.costPriceCents) : null;

                  return (
                    <div key={row.key} className="p-3 grid grid-cols-12 gap-2.5 items-center">
                      <div className="col-span-12 sm:col-span-5 min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {comp?.isKit ? `[Kit] ${comp.name}` : comp?.name ?? 'Produto não encontrado'}
                        </p>
                        <p className="text-xs text-slate-500 font-mono tabular-nums">
                          {comp
                            ? comp.costPriceCents !== undefined
                              ? `Custo ${formatBRL(comp.costPriceCents)} / ${comp.unit}`
                              : `Sem custo (${comp.unit})`
                            : 'Indisponível'}
                          {comp ? ` · Venda ${formatBRL(comp.unitPriceCents)}` : ''}
                        </p>
                      </div>

                      <div className="col-span-5 sm:col-span-3">
                        <label className="block text-[11px] text-slate-500 mb-1">
                          Qtd. ({comp?.unit ?? 'un'})
                        </label>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={row.quantityText}
                          onChange={(e) =>
                            setRows((prev) =>
                              prev.map((r) => (r.key === row.key ? { ...r, quantityText: e.target.value } : r))
                            )
                          }
                          className="w-full px-2.5 py-2 sm:py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                        />
                      </div>

                      <div className="col-span-5 sm:col-span-3 text-right">
                        <span className="block text-[11px] text-slate-500 mb-1">Subtotal custo</span>
                        <span className="text-sm font-mono tabular-nums font-medium text-slate-900">
                          {subtotalCostCents !== null ? formatBRL(subtotalCostCents) : '—'}
                        </span>
                      </div>

                      <div className="col-span-2 sm:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => removeRow(row.key)}
                          aria-label={`Remover ${comp?.name ?? 'produto'} do kit`}
                          className="min-h-[44px] min-w-[40px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center text-slate-400 hover:text-red-700 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="border-t border-slate-200 pt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Ingredientes adicionais do kit (opcional)</h3>
                <p className="text-xs text-slate-500">
                  Embalagens, laços ou insumos extras adicionados ao kit têm seu custo somado ao custo dos produtos.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {onCreateIngredient && (
                  <button
                    type="button"
                    onClick={() => {
                      setInlineIngError(null);
                      setShowInlineIngForm((v) => !v);
                    }}
                    className="min-h-[38px] inline-flex items-center gap-1 px-2.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Novo ingrediente
                  </button>
                )}
                <button
                  type="button"
                  disabled={ingredients.length === 0}
                  onClick={() => addIngredientRow()}
                  className="min-h-[38px] inline-flex items-center gap-1 px-2.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-40 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Adicionar ingrediente
                </button>
              </div>
            </div>

            {showInlineIngForm && onCreateIngredient && (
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
                      placeholder="Ex.: Caixa de Presente"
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
                      placeholder="Ex.: 4,50"
                      className="w-full px-2.5 py-2 sm:py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={savingInlineIng}
                    onClick={() => void handleSaveInlineIngredient()}
                    className="min-h-[40px] sm:min-h-0 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-60"
                  >
                    {savingInlineIng ? 'Salvando...' : 'Salvar e adicionar ao kit'}
                  </button>
                </div>
              </div>
            )}

            {ingredientRows.length === 0 ? (
              <p className="text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg px-3 py-2.5">
                {ingredients.length === 0
                  ? 'Nenhum ingrediente cadastrado. Use "+ Novo ingrediente" se precisar somar embalagens ou insumos ao kit.'
                  : 'Nenhum ingrediente adicional vinculado a este kit.'}
              </p>
            ) : (
              <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
                {ingredientRows.map((row) => {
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
                          onChange={(e) => handleChangeKitIngredient(row.key, e.target.value)}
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
                          onChange={(e) =>
                            setIngredientRows((prev) =>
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
                            setIngredientRows((prev) =>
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
                          onClick={() => removeIngredientRow(row.key)}
                          aria-label={`Remover ${ing?.name ?? 'ingrediente'} do kit`}
                          className="min-h-[40px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-red-700 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="border-t border-slate-200 pt-4 space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Regra de cálculo do custo do kit *</h3>
              <p className="text-xs text-slate-500">
                A soma ou média define o custo dos produtos agrupados, somado aos eventuais ingredientes adicionais. O preço de venda acima é independente.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPricingMode('sum')}
                className={`text-left p-3.5 rounded-xl border transition-colors ${
                  pricingMode === 'sum'
                    ? 'border-slate-900 bg-slate-50 ring-1 ring-slate-900'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900">Somar custos</span>
                  <span className="text-sm font-mono tabular-nums font-bold text-slate-900">
                    {liveSummary.sumCostCents !== undefined ? formatBRL(liveSummary.sumCostCents) : '—'}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-1">
                  Soma os custos dos produtos agrupados{ingredientRows.length > 0 ? ' + ingredientes extras' : ''}.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setPricingMode('average')}
                className={`text-left p-3.5 rounded-xl border transition-colors ${
                  pricingMode === 'average'
                    ? 'border-slate-900 bg-slate-50 ring-1 ring-slate-900'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900">Média dos custos</span>
                  <span className="text-sm font-mono tabular-nums font-bold text-slate-900">
                    {liveSummary.averageCostCents !== undefined ? formatBRL(liveSummary.averageCostCents) : '—'}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-1">
                  Média proporcional dos produtos agrupados (calculada sobre a quantidade de cada item)
                  {ingredientRows.length > 0 ? ' + ingredientes extras.' : '.'}
                </p>
              </button>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <span className="block text-slate-500">Custo produtos</span>
                <span className="text-sm font-mono tabular-nums font-semibold text-slate-900">
                  {liveSummary.productsCostCents !== undefined ? formatBRL(liveSummary.productsCostCents) : '—'}
                </span>
              </div>
              <div>
                <span className="block text-slate-500">Custo ingredientes</span>
                <span className="text-sm font-mono tabular-nums font-semibold text-slate-900">
                  {formatBRL(liveSummary.ingredientsCostCents)}
                </span>
              </div>
              <div>
                <span className="block text-slate-500">Custo total do kit</span>
                <span className="text-sm font-mono tabular-nums font-bold text-slate-900">
                  {liveSummary.costPriceCents !== undefined ? formatBRL(liveSummary.costPriceCents) : 'Sem custo completo'}
                </span>
              </div>
              <div>
                <span className="block text-slate-500">Preço de venda</span>
                <span className="text-sm font-mono tabular-nums font-bold text-slate-900">
                  {parsedSellingPriceCents !== null ? formatBRL(parsedSellingPriceCents) : '—'}
                </span>
              </div>
              <div>
                <span className="block text-slate-500">Lucro estimado</span>
                {liveProfitCents !== null ? (
                  <span
                    className={`text-sm font-mono tabular-nums font-bold ${
                      liveProfitCents < 0 ? 'text-red-700' : 'text-emerald-700'
                    }`}
                  >
                    {formatBRL(liveProfitCents)}
                  </span>
                ) : (
                  <span className="text-sm font-mono text-slate-400">—</span>
                )}
              </div>
              <div>
                <span className="block text-slate-500">Ref. venda (soma)</span>
                <span className="text-sm font-mono tabular-nums font-medium text-slate-700">
                  {formatBRL(liveSummary.sumPriceCents)}
                </span>
                {rows.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPriceText(centsToInputString(liveSummary.sumPriceCents))}
                    className="block text-[11px] font-medium text-slate-700 underline underline-offset-2 hover:text-slate-900 mt-0.5"
                  >
                    Copiar para venda
                  </button>
                )}
              </div>
            </div>

            {parsedSellingPriceCents !== null &&
              liveSummary.costPriceCents !== undefined &&
              parsedSellingPriceCents < liveSummary.costPriceCents && (
                <p className="text-xs font-medium text-red-700">
                  Atenção: o preço de venda ({formatBRL(parsedSellingPriceCents)}) está abaixo do custo calculado ({formatBRL(liveSummary.costPriceCents)}).
                </p>
              )}
          </div>

          <div className="space-y-1">
            <label className="min-h-[40px] flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
              />
              Kit ativo no catálogo
            </label>
            <label className="min-h-[40px] flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={showInSales}
                onChange={(e) => setShowInSales(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
              />
              Exibir no campo produto em Nova Venda
            </label>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 pt-2">
            <div>
              {editingKit && editingKit.isKit && onConvertToProduct && (
                <button
                  type="button"
                  onClick={() =>
                    onConvertToProduct({
                      kit: editingKit,
                      name: name.trim() || editingKit.name,
                      sku: sku.trim(),
                      category: category.trim() || editingKit.category || 'Geral',
                      unit: unit || editingKit.unit || 'un',
                      priceText,
                      active,
                      showInSales,
                      ingredientItems: ingredientRows
                        .filter((r) => Boolean(r.ingredientId))
                        .map((r) => ({
                          ingredientId: r.ingredientId,
                          quantityText: r.quantityText,
                          unit: r.unit,
                        })),
                    })
                  }
                  className="w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Package className="w-3.5 h-3.5" />
                  Converter em Produto
                </button>
              )}
            </div>

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-3">
              <button
                type="button"
                onClick={handleClose}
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
                  : isConvertingProduct
                    ? 'Converter e Salvar Kit'
                    : editingKit
                      ? 'Salvar Alterações do Kit'
                      : 'Salvar Kit'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
