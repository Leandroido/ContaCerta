import React, { useMemo, useRef, useState } from 'react';
import { CheckCircle2, Copy, History, Layers, Pencil, Plus, Scale, Search, ShoppingBag, Trash2, X } from 'lucide-react';
import { CategorySelectWithCreate } from '@/src/components/CategorySelectWithCreate';
import { IngredientPriceHistoryChart } from '@/src/components/IngredientPriceHistoryChart';
import { IngredientPurchaseModal } from '@/src/components/IngredientPurchaseModal';
import { KitModal, type ConvertKitToProductDraft } from '@/src/components/KitModal';
import { UnitSelectWithCreate } from '@/src/components/UnitSelectWithCreate';
import type { IngredientPurchaseInput } from '@/src/lib/ingredientAnalytics';
import {
  BLUEPRINT_LIMITS,
  buildDuplicateProductName,
  centsToInputString,
  collectProductCategories,
  computeIngredientLineCost,
  computeRecipeCostSummary,
  convertQuantityBetweenUnits,
  formatBRL,
  formatDateBR,
  formatIngredientNormalizedCost,
  getCompatibleUnits,
  getTodayISODate,
  KIT_PRICING_MODE_LABELS,
  MEASURE_UNITS,
  mergeUnitOptions,
  parseBRLToCents,
  parsePositiveQuantity,
  PRODUCT_UNITS,
  validateRecipeLines,
} from '@/src/lib/ledger';
import type {
  CustomUnit,
  CustomUnitInput,
  Ingredient,
  IngredientInput,
  IngredientPriceHistoryEntry,
  KitItem,
  KitItemInput,
  KitPricingMode,
  MeasureUnit,
  Product,
  ProductCategory,
  ProductCategoryInput,
  ProductInput,
  RecipeItem,
  RecipeItemInput,
} from '@/src/types/ledger';

interface ProductsViewProps {
  loading: boolean;
  canEdit: boolean;
  products: Product[];
  categories?: ProductCategory[];
  customUnits: CustomUnit[];
  ingredients: Ingredient[];
  ingredientPriceHistory: IngredientPriceHistoryEntry[];
  recipeItems: RecipeItem[];
  kitItems: KitItem[];
  onSaveProductWithRecipe: (opts: {
    productId?: string;
    product: ProductInput;
    recipeItems: RecipeItemInput[];
    recipeYield: number;
    recipeNotes?: string;
    recipeCompleted?: boolean;
  }) => Promise<string>;
  onSaveProductWithKit: (opts: {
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
  onToggleActive: (product: Product) => Promise<void>;
  onToggleShowInSales: (product: Product) => Promise<void>;
  onDeleteProduct: (productId: string) => Promise<void>;
  onCreateCategory?: (input: ProductCategoryInput) => Promise<ProductCategory>;
  onCreateCustomUnit?: (input: CustomUnitInput) => Promise<CustomUnit>;
  onCreateIngredient: (input: IngredientInput) => Promise<string>;
  onUpdateIngredient: (
    ingredientId: string,
    input: IngredientInput,
    options?: { forceLogHistory?: boolean }
  ) => Promise<void>;
  onDeleteIngredient: (ingredientId: string) => Promise<void>;
  onRegisterIngredientsPurchase: (input: IngredientPurchaseInput) => Promise<{
    updatedIngredientsCount: number;
    affectedProductsCount: number;
    totalSpentCents: number;
  }>;
}

interface RecipeDraftRow {
  key: string;
  ingredientId: string;
  quantityText: string;
  unit: MeasureUnit;
}

const EMPTY_PRODUCT_FORM = {
  name: '',
  sku: '',
  category: 'Geral',
  unit: 'un',
  priceText: '',
  manualCostText: '',
  recipeYieldText: '1',
  recipeNotes: '',
  recipeCompleted: false,
  active: true,
  showInSales: true,
};

function createEmptyIngredientForm(todayIso: string) {
  return {
    name: '',
    unit: 'kg' as MeasureUnit,
    packageQuantityText: '1',
    packagePriceText: '',
    recordedDate: todayIso,
    notes: '',
  };
}

function formatQtyText(qty: number): string {
  return String(qty).replace('.', ',');
}

/**
 * Tela de gestão do catálogo de Produtos, Kits, Receitas (Fichas Técnicas) e Ingredientes.
 * Oferece busca, filtro por categoria, duplicação de produtos/kits, conversão entre produto e kit,
 * histórico de preços de insumos e entrada de compras múltiplas.
 */
export function ProductsView({
  loading,
  canEdit,
  products,
  categories = [],
  customUnits,
  ingredients,
  ingredientPriceHistory,
  recipeItems,
  kitItems,
  onSaveProductWithRecipe,
  onSaveProductWithKit,
  onToggleActive,
  onToggleShowInSales,
  onDeleteProduct,
  onCreateCategory,
  onCreateCustomUnit,
  onCreateIngredient,
  onUpdateIngredient,
  onDeleteIngredient,
  onRegisterIngredientsPurchase,
}: ProductsViewProps) {
  const todayIso = getTodayISODate();
  const [viewTab, setViewTab] = useState<'products' | 'ingredients'>('products');

  // Product list filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  // Product modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [duplicatingProduct, setDuplicatingProduct] = useState(false);
  const [convertingFromKit, setConvertingFromKit] = useState(false);
  const [kitModalOpen, setKitModalOpen] = useState(false);
  const [editingKit, setEditingKit] = useState<Product | null>(null);
  const [duplicatingKit, setDuplicatingKit] = useState<Product | null>(null);
  const [form, setForm] = useState(EMPTY_PRODUCT_FORM);
  const [recipeRows, setRecipeRows] = useState<RecipeDraftRow[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const isSubmittingProductRef = useRef(false);
  const [recipeActionError, setRecipeActionError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Inline quick ingredient creation inside Product modal
  const [showInlineIngForm, setShowInlineIngForm] = useState(false);
  const [inlineIngForm, setInlineIngForm] = useState(() => createEmptyIngredientForm(todayIso));
  const [inlineIngError, setInlineIngError] = useState<string | null>(null);
  const [savingInlineIng, setSavingInlineIng] = useState(false);

  // Ingredients tab state
  const [ingSearch, setIngSearch] = useState('');
  const [ingModalOpen, setIngModalOpen] = useState(false);
  const [editingIngredient, setEditingIngredient] = useState<Ingredient | null>(null);
  const [ingForm, setIngForm] = useState(() => createEmptyIngredientForm(todayIso));
  const [forceLogHistory, setForceLogHistory] = useState(false);
  const [ingSubmitting, setIngSubmitting] = useState(false);
  const [ingFormError, setIngFormError] = useState<string | null>(null);
  const [confirmDeleteIngId, setConfirmDeleteIngId] = useState<string | null>(null);
  const [ingActionError, setIngActionError] = useState<string | null>(null);
  const [purchaseModalOpen, setPurchaseModalOpen] = useState(false);
  const [purchaseSuccessMessage, setPurchaseSuccessMessage] = useState<string | null>(null);

  // Price history modal state
  const [historyIngredientId, setHistoryIngredientId] = useState<string | null>(null);
  const [selectedHistoryEntryId, setSelectedHistoryEntryId] = useState<string | null>(null);
  const [quickHistoryFormOpen, setQuickHistoryFormOpen] = useState(false);
  const [quickHistoryPriceText, setQuickHistoryPriceText] = useState('');
  const [quickHistoryQtyText, setQuickHistoryQtyText] = useState('');
  const [quickHistoryDate, setQuickHistoryDate] = useState(todayIso);
  const [quickHistoryNotes, setQuickHistoryNotes] = useState('');
  const [quickHistoryError, setQuickHistoryError] = useState<string | null>(null);
  const [savingQuickHistory, setSavingQuickHistory] = useState(false);

  const ingredientsById = useMemo(() => {
    const map = new Map<string, Ingredient>();
    for (const ing of ingredients) {
      map.set(ing.id, ing);
    }
    return map;
  }, [ingredients]);

  const recipeItemsByProductId = useMemo(() => {
    const map = new Map<string, RecipeItem[]>();
    for (const r of recipeItems) {
      const list = map.get(r.productId) ?? [];
      list.push(r);
      map.set(r.productId, list);
    }
    return map;
  }, [recipeItems]);

  const kitItemsByKitId = useMemo(() => {
    const map = new Map<string, KitItem[]>();
    for (const k of kitItems) {
      const list = map.get(k.kitProductId) ?? [];
      list.push(k);
      map.set(k.kitProductId, list);
    }
    return map;
  }, [kitItems]);

  const productsById = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of products) {
      map.set(p.id, p);
    }
    return map;
  }, [products]);

  const recipeCountByIngredientId = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const r of recipeItems) {
      const set = map.get(r.ingredientId) ?? new Set<string>();
      set.add(r.productId);
      map.set(r.ingredientId, set);
    }
    return map;
  }, [recipeItems]);

  const historyByIngredientId = useMemo(() => {
    const map = new Map<string, IngredientPriceHistoryEntry[]>();
    for (const h of ingredientPriceHistory) {
      const list = map.get(h.ingredientId) ?? [];
      list.push(h);
      map.set(h.ingredientId, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => b.recordedDate.localeCompare(a.recordedDate) || b.createdAtMs - a.createdAtMs);
    }
    return map;
  }, [ingredientPriceHistory]);

  const productUnitOptions = useMemo(() => mergeUnitOptions(PRODUCT_UNITS, customUnits), [customUnits]);
  const measureUnitOptions = useMemo(() => mergeUnitOptions(MEASURE_UNITS, customUnits), [customUnits]);

  const categoryOptions = useMemo(
    () => collectProductCategories(products, categories),
    [products, categories]
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (statusFilter === 'active' && !p.active) return false;
      if (statusFilter === 'inactive' && p.active) return false;
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (q) {
        const matchName = p.name.toLowerCase().includes(q);
        const matchSku = p.sku.toLowerCase().includes(q);
        const matchCategory = p.category.toLowerCase().includes(q);
        if (!matchName && !matchSku && !matchCategory) return false;
      }
      return true;
    });
  }, [products, search, statusFilter, categoryFilter]);

  const filteredIngredients = useMemo(() => {
    const q = ingSearch.trim().toLowerCase();
    if (!q) return ingredients;
    return ingredients.filter(
      (ing) => ing.name.toLowerCase().includes(q) || ing.notes.toLowerCase().includes(q)
    );
  }, [ingredients, ingSearch]);

  // Live cost preview inside Product Modal
  const parsedDraftRecipeLines = useMemo(() => {
    return recipeRows.map((row) => ({
      key: row.key,
      ingredientId: row.ingredientId,
      quantity: parsePositiveQuantity(row.quantityText) ?? 0,
      unit: row.unit,
    }));
  }, [recipeRows]);

  const parsedYield = parsePositiveQuantity(form.recipeYieldText) ?? 1;

  const liveRecipeSummary = useMemo(() => {
    if (recipeRows.length === 0) return null;
    return computeRecipeCostSummary(parsedDraftRecipeLines, ingredientsById, parsedYield);
  }, [recipeRows.length, parsedDraftRecipeLines, ingredientsById, parsedYield]);

  const sellingPriceCentsDraft = parseBRLToCents(form.priceText);
  const manualCostCentsDraft = form.manualCostText.trim() ? parseBRLToCents(form.manualCostText) : undefined;
  const effectiveDraftCostCents =
    recipeRows.length > 0
      ? liveRecipeSummary?.unitCostCents
      : manualCostCentsDraft !== null
        ? manualCostCentsDraft
        : undefined;

  function openCreateProductModal() {
    setEditingProduct(null);
    setDuplicatingProduct(false);
    setConvertingFromKit(false);
    setForm(EMPTY_PRODUCT_FORM);
    setRecipeRows([]);
    setShowInlineIngForm(false);
    setInlineIngError(null);
    setRecipeActionError(null);
    setFormError(null);
    setModalOpen(true);
  }

  function openCreateKitModal() {
    setActionError(null);
    setEditingKit(null);
    setDuplicatingKit(null);
    setKitModalOpen(true);
  }

  function openEditProductModal(product: Product) {
    if (product.isKit) {
      setActionError(null);
      setEditingKit(product);
      setDuplicatingKit(null);
      setKitModalOpen(true);
      return;
    }
    const existingRecipe = recipeItemsByProductId.get(product.id) ?? [];
    setEditingProduct(product);
    setDuplicatingProduct(false);
    setConvertingFromKit(false);
    setForm({
      name: product.name,
      sku: product.sku,
      category: product.category,
      unit: product.unit,
      priceText: centsToInputString(product.unitPriceCents),
      manualCostText:
        existingRecipe.length === 0 && product.costPriceCents !== undefined
          ? centsToInputString(product.costPriceCents)
          : '',
      recipeYieldText: product.recipeYield ? formatQtyText(product.recipeYield) : '1',
      recipeNotes: product.recipeNotes ?? '',
      recipeCompleted: Boolean(product.recipeCompleted && existingRecipe.length > 0),
      active: product.active,
      showInSales: product.showInSales !== false,
    });
    setRecipeRows(
      existingRecipe.map((r, idx) => ({
        key: `rec-${r.id}-${idx}`,
        ingredientId: r.ingredientId,
        quantityText: formatQtyText(r.quantity),
        unit: r.unit,
      }))
    );
    setShowInlineIngForm(false);
    setInlineIngError(null);
    setRecipeActionError(null);
    setFormError(null);
    setModalOpen(true);
  }

  function openDuplicateProductModal(product: Product) {
    setActionError(null);
    if (product.isKit) {
      setEditingKit(null);
      setDuplicatingKit(product);
      setKitModalOpen(true);
      return;
    }
    const existingRecipe = recipeItemsByProductId.get(product.id) ?? [];
    setEditingProduct(null);
    setDuplicatingProduct(true);
    setConvertingFromKit(false);
    setForm({
      name: buildDuplicateProductName(
        product.name,
        products.map((p) => p.name)
      ),
      sku: product.sku,
      category: product.category,
      unit: product.unit,
      priceText: centsToInputString(product.unitPriceCents),
      manualCostText:
        existingRecipe.length === 0 && product.costPriceCents !== undefined
          ? centsToInputString(product.costPriceCents)
          : '',
      recipeYieldText: product.recipeYield ? formatQtyText(product.recipeYield) : '1',
      recipeNotes: product.recipeNotes ?? '',
      recipeCompleted: Boolean(product.recipeCompleted && existingRecipe.length > 0),
      active: product.active,
      showInSales: product.showInSales !== false,
    });
    setRecipeRows(
      existingRecipe.map((r, idx) => ({
        key: `dup-rec-${r.id}-${idx}-${Date.now()}`,
        ingredientId: r.ingredientId,
        quantityText: formatQtyText(r.quantity),
        unit: r.unit,
      }))
    );
    setShowInlineIngForm(false);
    setInlineIngError(null);
    setRecipeActionError(null);
    setFormError(null);
    setModalOpen(true);
  }

  function handleStartConvertKitToProduct(draft: ConvertKitToProductDraft) {
    setKitModalOpen(false);
    setEditingKit(null);
    setDuplicatingKit(null);
    setEditingProduct(draft.kit);
    setDuplicatingProduct(false);
    setConvertingFromKit(true);
    setForm({
      name: draft.name,
      sku: draft.sku,
      category: draft.category,
      unit: draft.unit || 'un',
      priceText: draft.priceText,
      manualCostText: '',
      recipeYieldText: '1',
      recipeNotes: '',
      recipeCompleted: false,
      active: draft.active,
      showInSales: draft.showInSales,
    });
    setRecipeRows(
      draft.ingredientItems.map((item, idx) => ({
        key: `conv-rec-${idx}-${Date.now()}`,
        ingredientId: item.ingredientId,
        quantityText: item.quantityText,
        unit: item.unit,
      }))
    );
    setShowInlineIngForm(false);
    setInlineIngError(null);
    setRecipeActionError(null);
    setFormError(null);
    setModalOpen(true);
  }

  function addRecipeRow(ingredientOverride?: Ingredient) {
    const targetIng = ingredientOverride ?? ingredients[0];
    if (!targetIng) return;
    setRecipeActionError(null);
    setForm((f) => (f.recipeCompleted ? { ...f, recipeCompleted: false } : f));
    setRecipeRows((prev) => [
      ...prev,
      {
        key: `rec-${Date.now()}-${prev.length}`,
        ingredientId: targetIng.id,
        quantityText: '1',
        unit: targetIng.unit,
      },
    ]);
  }

  function removeRecipeRow(key: string) {
    setRecipeActionError(null);
    setRecipeRows((prev) => {
      const next = prev.filter((r) => r.key !== key);
      if (next.length === 0) {
        setForm((f) => (f.recipeCompleted ? { ...f, recipeCompleted: false } : f));
      }
      return next;
    });
  }

  function handleChangeRecipeIngredient(key: string, nextIngredientId: string) {
    const ing = ingredientsById.get(nextIngredientId);
    setRecipeActionError(null);
    setRecipeRows((prev) =>
      prev.map((row) => {
        if (row.key !== key) return row;
        if (!ing) return { ...row, ingredientId: nextIngredientId };
        const compatible = getCompatibleUnits(ing.unit);
        const nextUnit = compatible.includes(row.unit) ? row.unit : ing.unit;
        return { ...row, ingredientId: nextIngredientId, unit: nextUnit };
      })
    );
  }

  function handleConcludeRecipe() {
    setRecipeActionError(null);
    if (recipeRows.length === 0) {
      setRecipeActionError('Adicione pelo menos um ingrediente antes de concluir a receita.');
      return;
    }
    const yieldQty = parsePositiveQuantity(form.recipeYieldText);
    if (yieldQty === null) {
      setRecipeActionError('Informe um rendimento da receita válido (maior que zero) antes de concluir.');
      return;
    }
    const lines: RecipeItemInput[] = [];
    for (const row of recipeRows) {
      if (!row.ingredientId) {
        setRecipeActionError('Selecione um ingrediente em todas as linhas antes de concluir a receita.');
        return;
      }
      const qty = parsePositiveQuantity(row.quantityText);
      if (qty === null) {
        const ing = ingredientsById.get(row.ingredientId);
        setRecipeActionError(`Informe uma quantidade válida para "${ing?.name ?? 'ingrediente'}" antes de concluir.`);
        return;
      }
      lines.push({
        ingredientId: row.ingredientId,
        quantity: qty,
        unit: row.unit,
      });
    }

    const validation = validateRecipeLines(lines, ingredientsById, yieldQty);
    if (!validation.valid) {
      setRecipeActionError(validation.errors[0]);
      return;
    }
    if (liveRecipeSummary?.hasIncompatibleUnits) {
      setRecipeActionError('Corrija as unidades incompatíveis antes de concluir a receita.');
      return;
    }

    setForm((f) => ({ ...f, recipeCompleted: true }));
  }

  async function handleSaveInlineIngredient() {
    setInlineIngError(null);
    const qty = parsePositiveQuantity(inlineIngForm.packageQuantityText);
    if (qty === null) {
      setInlineIngError('Informe uma quantidade de embalagem válida (maior que zero).');
      return;
    }
    const priceCents = parseBRLToCents(inlineIngForm.packagePriceText);
    if (priceCents === null) {
      setInlineIngError('Informe um preço válido (ex.: 18,90).');
      return;
    }

    setSavingInlineIng(true);
    try {
      const createdId = await onCreateIngredient({
        name: inlineIngForm.name,
        unit: inlineIngForm.unit,
        packageQuantity: qty,
        packagePriceCents: priceCents,
        notes: inlineIngForm.notes,
        recordedDate: inlineIngForm.recordedDate || todayIso,
      });

      setRecipeActionError(null);
      setForm((f) => (f.recipeCompleted ? { ...f, recipeCompleted: false } : f));
      setRecipeRows((prev) => [
        ...prev,
        {
          key: `rec-${Date.now()}-${prev.length}`,
          ingredientId: createdId,
          quantityText: '1',
          unit: inlineIngForm.unit,
        },
      ]);
      setInlineIngForm(createEmptyIngredientForm(todayIso));
      setShowInlineIngForm(false);
    } catch (err) {
      setInlineIngError(err instanceof Error ? err.message : 'Erro ao cadastrar ingrediente.');
    } finally {
      setSavingInlineIng(false);
    }
  }

  async function handleProductSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmittingProductRef.current || submitting) return;
    setFormError(null);

    const parsedCents = parseBRLToCents(form.priceText);
    if (parsedCents === null) {
      setFormError('Informe um preço de venda válido (ex.: 29,90).');
      return;
    }

    let manualCostCents: number | undefined;
    if (recipeRows.length === 0 && form.manualCostText.trim()) {
      const parsedManual = parseBRLToCents(form.manualCostText);
      if (parsedManual === null) {
        setFormError('Informe um custo unitário manual válido (ex.: 12,50) ou deixe em branco.');
        return;
      }
      manualCostCents = parsedManual;
    }

    const yieldQty = recipeRows.length > 0 ? parsePositiveQuantity(form.recipeYieldText) : 1;
    if (yieldQty === null) {
      setFormError('Informe um rendimento da receita válido (maior que zero).');
      return;
    }

    const recipePayload: RecipeItemInput[] = [];
    for (const row of recipeRows) {
      if (!row.ingredientId) {
        setFormError('Selecione um ingrediente em todas as linhas da receita.');
        return;
      }
      const qty = parsePositiveQuantity(row.quantityText);
      if (qty === null) {
        const ing = ingredientsById.get(row.ingredientId);
        setFormError(`Informe uma quantidade válida para "${ing?.name ?? 'ingrediente'}".`);
        return;
      }
      recipePayload.push({
        ingredientId: row.ingredientId,
        quantity: qty,
        unit: row.unit,
      });
    }

    const trimmedRecipeNotes = form.recipeNotes.trim();
    const isRecipeCompleted = recipePayload.length > 0 ? form.recipeCompleted : false;

    const productPayload: ProductInput = {
      name: form.name,
      sku: form.sku,
      category: form.category || 'Geral',
      unit: form.unit || 'un',
      unitPriceCents: parsedCents,
      active: form.active,
      showInSales: form.showInSales,
      costPriceCents: recipePayload.length === 0 ? manualCostCents : undefined,
      recipeNotes: trimmedRecipeNotes || undefined,
      recipeCompleted: recipePayload.length > 0 ? isRecipeCompleted : undefined,
    };

    isSubmittingProductRef.current = true;
    setSubmitting(true);
    try {
      await onSaveProductWithRecipe({
        productId: editingProduct?.id,
        product: productPayload,
        recipeItems: recipePayload,
        recipeYield: yieldQty,
        recipeNotes: trimmedRecipeNotes || undefined,
        recipeCompleted: recipePayload.length > 0 ? isRecipeCompleted : undefined,
      });
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao salvar produto.');
    } finally {
      isSubmittingProductRef.current = false;
      setSubmitting(false);
    }
  }

  async function handleDeleteProduct(productId: string) {
    setActionError(null);
    try {
      await onDeleteProduct(productId);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erro ao excluir produto.');
    } finally {
      setConfirmDeleteId(null);
    }
  }

  async function handleToggleActive(product: Product) {
    setActionError(null);
    try {
      await onToggleActive(product);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erro ao atualizar status do produto.');
    }
  }

  async function handleToggleShowInSales(product: Product) {
    setActionError(null);
    try {
      await onToggleShowInSales(product);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erro ao atualizar exibição em Nova Venda.');
    }
  }

  // Ingredient CRUD handlers
  function openCreateIngredientModal() {
    setEditingIngredient(null);
    setIngForm(createEmptyIngredientForm(todayIso));
    setForceLogHistory(false);
    setIngFormError(null);
    setIngModalOpen(true);
  }

  function openEditIngredientModal(ing: Ingredient) {
    setEditingIngredient(ing);
    setIngForm({
      name: ing.name,
      unit: ing.unit,
      packageQuantityText: formatQtyText(ing.packageQuantity),
      packagePriceText: centsToInputString(ing.packagePriceCents),
      recordedDate: todayIso,
      notes: ing.notes,
    });
    setForceLogHistory(false);
    setIngFormError(null);
    setIngModalOpen(true);
  }

  async function handleIngredientSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIngFormError(null);

    const qty = parsePositiveQuantity(ingForm.packageQuantityText);
    if (qty === null) {
      setIngFormError('Informe uma quantidade de referência válida (maior que zero).');
      return;
    }
    const priceCents = parseBRLToCents(ingForm.packagePriceText);
    if (priceCents === null) {
      setIngFormError('Informe um preço válido (ex.: 24,50).');
      return;
    }

    const payload: IngredientInput = {
      name: ingForm.name,
      unit: ingForm.unit,
      packageQuantity: qty,
      packagePriceCents: priceCents,
      notes: ingForm.notes,
      recordedDate: ingForm.recordedDate || todayIso,
    };

    setIngSubmitting(true);
    try {
      if (editingIngredient) {
        await onUpdateIngredient(editingIngredient.id, payload, { forceLogHistory });
      } else {
        await onCreateIngredient(payload);
      }
      setIngModalOpen(false);
    } catch (err) {
      setIngFormError(err instanceof Error ? err.message : 'Erro ao salvar ingrediente.');
    } finally {
      setIngSubmitting(false);
    }
  }

  async function handleDeleteIngredient(ingredientId: string) {
    setIngActionError(null);
    try {
      await onDeleteIngredient(ingredientId);
    } catch (err) {
      setIngActionError(err instanceof Error ? err.message : 'Erro ao excluir ingrediente.');
    } finally {
      setConfirmDeleteIngId(null);
    }
  }

  function openHistoryModal(ing: Ingredient) {
    setHistoryIngredientId(ing.id);
    setSelectedHistoryEntryId(null);
    setQuickHistoryFormOpen(false);
    setQuickHistoryPriceText(centsToInputString(ing.packagePriceCents));
    setQuickHistoryQtyText(formatQtyText(ing.packageQuantity));
    setQuickHistoryDate(todayIso);
    setQuickHistoryNotes('');
    setQuickHistoryError(null);
  }

  async function handleSaveQuickHistory(e: React.FormEvent) {
    e.preventDefault();
    if (!historyIngredient) return;
    setQuickHistoryError(null);

    const qty = parsePositiveQuantity(quickHistoryQtyText);
    if (qty === null) {
      setQuickHistoryError('Informe uma quantidade válida (maior que zero).');
      return;
    }
    const priceCents = parseBRLToCents(quickHistoryPriceText);
    if (priceCents === null) {
      setQuickHistoryError('Informe um valor válido (ex.: 22,00).');
      return;
    }

    setSavingQuickHistory(true);
    try {
      await onUpdateIngredient(
        historyIngredient.id,
        {
          name: historyIngredient.name,
          unit: historyIngredient.unit,
          packageQuantity: qty,
          packagePriceCents: priceCents,
          notes: quickHistoryNotes.trim() || historyIngredient.notes,
          recordedDate: quickHistoryDate || todayIso,
        },
        { forceLogHistory: true }
      );
      setQuickHistoryFormOpen(false);
      setQuickHistoryNotes('');
    } catch (err) {
      setQuickHistoryError(err instanceof Error ? err.message : 'Erro ao registrar preço.');
    } finally {
      setSavingQuickHistory(false);
    }
  }

  const historyIngredient = historyIngredientId ? ingredientsById.get(historyIngredientId) ?? null : null;
  const historyEntries = historyIngredientId ? historyByIngredientId.get(historyIngredientId) ?? [] : [];

  const ingPreviewQty = parsePositiveQuantity(ingForm.packageQuantityText);
  const ingPreviewPrice = parseBRLToCents(ingForm.packagePriceText);

  return (
    <div className="flex flex-col gap-6">
      <div
        className={
          canEdit
            ? 'sticky top-0 z-30 -mx-4 px-4 sm:-mx-8 sm:px-8 -mt-2 pt-2 pb-3 bg-slate-50/95 backdrop-blur-sm border-b border-slate-200/80 flex flex-col md:flex-row md:items-end justify-between gap-3 md:gap-4'
            : 'hidden md:flex md:items-end justify-between gap-4'
        }
      >
        <div className="hidden md:block">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Produtos, Receitas e Custos</h1>
          <p className="text-sm text-slate-600 mt-1">
            Gerencie preços de venda, receitas por ingrediente e histórico de preços para cálculo automático do custo.
          </p>
        </div>

        {canEdit && (
          <div className="grid grid-cols-2 sm:flex sm:flex-row items-center gap-2 shrink-0">
            {viewTab === 'ingredients' ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setPurchaseSuccessMessage(null);
                    setPurchaseModalOpen(true);
                  }}
                  className="w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 text-xs sm:text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors text-center leading-tight sm:whitespace-nowrap shrink-0"
                >
                  <ShoppingBag className="w-4 h-4 shrink-0" />
                  <span>Registrar Compra</span>
                </button>
                <button
                  type="button"
                  onClick={openCreateIngredientModal}
                  className="w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 text-xs sm:text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors text-center leading-tight sm:whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>Cadastrar Ingrediente</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={openCreateKitModal}
                  className="w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 text-xs sm:text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors text-center leading-tight sm:whitespace-nowrap shrink-0"
                >
                  <Layers className="w-4 h-4 shrink-0" />
                  <span>Cadastrar Kit</span>
                </button>
                <button
                  type="button"
                  onClick={openCreateProductModal}
                  className="w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 text-xs sm:text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors text-center leading-tight sm:whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>Cadastrar Produto</span>
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Sub-section Switcher */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start w-full sm:w-auto">
        <button
          type="button"
          onClick={() => setViewTab('products')}
          className={`flex-1 sm:flex-none min-h-[40px] sm:min-h-0 px-4 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
            viewTab === 'products' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Produtos ({products.length})
        </button>
        <button
          type="button"
          onClick={() => setViewTab('ingredients')}
          className={`flex-1 sm:flex-none min-h-[40px] sm:min-h-0 px-4 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
            viewTab === 'ingredients' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Ingredientes ({ingredients.length})
        </button>
      </div>

      {viewTab === 'products' ? (
        <>
          {actionError && (
            <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between gap-2">
              <span>{actionError}</span>
              <button
                type="button"
                onClick={() => setActionError(null)}
                aria-label="Fechar aviso"
                className="text-red-700 hover:text-red-900 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Filters & Search */}
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por nome, código ou categoria..."
                className="w-full min-h-[44px] sm:min-h-0 pl-9 pr-3 py-2 text-base sm:text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filtrar por categoria"
                className="flex-1 sm:flex-none min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-900"
              >
                <option value="all">Todas as categorias</option>
                {categoryOptions.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <div className="flex-1 sm:flex-none flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(
                  [
                    { id: 'all', label: 'Todos' },
                    { id: 'active', label: 'Ativos' },
                    { id: 'inactive', label: 'Inativos' },
                  ] as const
                ).map((tabItem) => (
                  <button
                    key={tabItem.id}
                    type="button"
                    onClick={() => setStatusFilter(tabItem.id)}
                    className={`flex-1 sm:flex-none min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      statusFilter === tabItem.id
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tabItem.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Products Responsive Grid */}
          {loading ? (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-14 px-4 flex items-center justify-between gap-4 animate-pulse">
                  <div className="h-4 w-48 bg-slate-100 rounded" />
                  <div className="h-4 w-24 bg-slate-100 rounded" />
                  <div className="h-4 w-20 bg-slate-100 rounded" />
                </div>
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl py-14 px-6 text-center space-y-3">
              <p className="text-base font-medium text-slate-900">
                {products.length === 0 ? 'Nenhum produto cadastrado' : 'Nenhum produto encontrado com esses filtros'}
              </p>
              <p className="text-sm text-slate-500 max-w-md mx-auto">
                {products.length === 0
                  ? 'Cadastre seus produtos com unidade, preço de venda e receita para acompanhar o custo e o lucro.'
                  : 'Tente limpar a busca ou alterar o filtro de status ou categoria.'}
              </p>
              {products.length === 0 && canEdit && (
                <button
                  type="button"
                  onClick={openCreateProductModal}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Cadastrar Primeiro Produto
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredProducts.map((product) => {
                const productRecipes = recipeItemsByProductId.get(product.id) ?? [];
                const productKitLines = kitItemsByKitId.get(product.id) ?? [];
                const kitSummaryLabel = product.isKit
                  ? KIT_PRICING_MODE_LABELS[product.kitPricingMode ?? 'sum']
                  : null;
                const kitComponentsList = product.isKit
                  ? productKitLines.map((line) => {
                      const comp = productsById.get(line.componentProductId);
                      const compName = comp?.name ?? line.componentProductNameSnapshot;
                      const compUnit = comp?.unit ?? line.componentUnitSnapshot;
                      return `${formatQtyText(line.quantity)} ${compUnit} ${compName}`;
                    })
                  : [];
                const recipeIngredientsList = productRecipes.map((line) => {
                  const ing = ingredientsById.get(line.ingredientId);
                  const ingName = ing?.name ?? line.ingredientNameSnapshot;
                  return `${formatQtyText(line.quantity)} ${line.unit} ${ingName}`;
                });
                const hasCost = product.costPriceCents !== undefined;
                const unitProfitCents = hasCost ? product.unitPriceCents - product.costPriceCents! : null;
                const marginPct =
                  unitProfitCents !== null && product.unitPriceCents > 0
                    ? Math.round((unitProfitCents / product.unitPriceCents) * 1000) / 10
                    : null;

                return (
                  <article
                    key={product.id}
                    className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors min-w-0"
                  >
                    <div className="space-y-3 min-w-0">
                      {/* Header: Name, Metadata & Selling Price */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1 space-y-1">
                          <h3 className="font-semibold text-base text-slate-900 break-words leading-snug">
                            {product.name}
                          </h3>
                          <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            {product.sku && (
                              <span className="font-mono text-slate-700">Código: {product.sku}</span>
                            )}
                            <span>Categoria: {product.category}</span>
                            <span>Unidade: {product.unit}</span>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-base sm:text-lg font-mono tabular-nums font-bold text-slate-900">
                            {formatBRL(product.unitPriceCents)}
                          </span>
                          <span className="block text-[11px] text-slate-500">por {product.unit}</span>
                        </div>
                      </div>

                      {/* Financial Strip: Cost, Price, Profit & Margin */}
                      <div className="grid grid-cols-3 gap-2 p-2.5 bg-slate-50 border border-slate-100 rounded-lg text-xs">
                        <div className="min-w-0">
                          <span className="block text-[11px] text-slate-500">Custo Unit.</span>
                          <span className="font-mono tabular-nums font-semibold text-slate-900 break-words">
                            {hasCost ? formatBRL(product.costPriceCents!) : '—'}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <span className="block text-[11px] text-slate-500">Preço Venda</span>
                          <span className="font-mono tabular-nums font-semibold text-slate-900 break-words">
                            {formatBRL(product.unitPriceCents)}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <span className="block text-[11px] text-slate-500">Lucro Unit.</span>
                          {unitProfitCents !== null ? (
                            <span
                              className={`font-mono tabular-nums font-semibold break-words ${
                                unitProfitCents < 0
                                  ? 'text-red-700'
                                  : unitProfitCents > 0
                                    ? 'text-emerald-700'
                                    : 'text-slate-700'
                              }`}
                            >
                              {formatBRL(unitProfitCents)}
                              {marginPct !== null ? ` (${marginPct.toFixed(1).replace('.', ',')}%)` : ''}
                            </span>
                          ) : (
                            <span className="font-mono text-slate-400">—</span>
                          )}
                        </div>
                      </div>

                      {/* Full Recipe / Kit Composition / Cost Origin & Notes */}
                      <div className="space-y-1.5 text-xs text-slate-600 min-w-0">
                        {product.isKit ? (
                          <>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-slate-700">
                              <span className="inline-flex items-center gap-1 font-medium text-slate-900">
                                <Layers className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                                Kit · {productKitLines.length}{' '}
                                {productKitLines.length === 1 ? 'produto' : 'produtos'}
                                {recipeIngredientsList.length > 0 && (
                                  <>
                                    {' · '}
                                    {recipeIngredientsList.length}{' '}
                                    {recipeIngredientsList.length === 1 ? 'ingrediente' : 'ingredientes'}
                                  </>
                                )}
                              </span>
                              {kitSummaryLabel && <span>· {kitSummaryLabel}</span>}
                            </div>
                            {kitComponentsList.length > 0 && (
                              <p className="text-xs text-slate-600 leading-relaxed break-words">
                                <span className="font-medium text-slate-700">Itens do kit:</span>{' '}
                                {kitComponentsList.join(' · ')}
                              </p>
                            )}
                            {recipeIngredientsList.length > 0 && (
                              <p className="text-xs text-slate-600 leading-relaxed break-words">
                                <span className="font-medium text-slate-700">Ingredientes adicionados:</span>{' '}
                                {recipeIngredientsList.join(' · ')}
                              </p>
                            )}
                          </>
                        ) : productRecipes.length > 0 ? (
                          <>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              {product.recipeCompleted ? (
                                <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                  Receita concluída
                                </span>
                              ) : (
                                <span className="font-medium text-slate-700">Receita em rascunho</span>
                              )}
                              <span>
                                · {productRecipes.length}{' '}
                                {productRecipes.length === 1 ? 'ingrediente' : 'ingredientes'}
                              </span>
                              <span>
                                · Rendimento: {formatQtyText(product.recipeYield ?? 1)} {product.unit}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 leading-relaxed break-words">
                              <span className="font-medium text-slate-700">Ingredientes:</span>{' '}
                              {recipeIngredientsList.join(' · ')}
                            </p>
                          </>
                        ) : hasCost ? (
                          <p className="text-xs text-slate-500">Custo unitário informado manualmente</p>
                        ) : (
                          <p className="text-xs text-slate-400">Sem receita ou custo vinculado</p>
                        )}

                        {!product.isKit && product.recipeNotes && (
                          <p className="text-xs text-slate-600 leading-relaxed break-words whitespace-pre-line bg-slate-50/70 border border-slate-100 rounded-md px-2.5 py-1.5">
                            <span className="font-medium text-slate-700">Obs. da receita:</span>{' '}
                            {product.recipeNotes}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Card Footer: Visibility & Status + Actions */}
                    <div className="pt-3 border-t border-slate-100 space-y-2.5">
                      {confirmDeleteId === product.id ? (
                        <div className="flex items-center justify-end gap-2">
                          <span className="text-xs text-slate-600 mr-auto">Excluir este produto?</span>
                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(product.id)}
                            className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-lg"
                          >
                            Confirmar Exclusão
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            {canEdit ? (
                              <button
                                type="button"
                                onClick={() => void handleToggleActive(product)}
                                className={`min-h-[36px] px-2.5 py-1 text-xs font-medium bg-slate-100 hover:bg-slate-200 rounded-md transition-colors ${
                                  product.active ? 'text-emerald-700' : 'text-slate-500'
                                }`}
                              >
                                {product.active ? 'Ativo' : 'Inativo'}
                              </button>
                            ) : (
                              <span
                                className={`text-xs font-medium ${
                                  product.active ? 'text-emerald-700' : 'text-slate-400'
                                }`}
                              >
                                {product.active ? 'Ativo' : 'Inativo'}
                              </span>
                            )}

                            {canEdit ? (
                              <button
                                type="button"
                                onClick={() => void handleToggleShowInSales(product)}
                                className={`min-h-[36px] text-xs font-medium underline-offset-2 hover:underline ${
                                  product.showInSales !== false
                                    ? 'text-slate-600 hover:text-slate-900'
                                    : 'text-amber-700'
                                }`}
                              >
                                {product.showInSales !== false ? 'Exibir em Nova Venda' : 'Oculto em Nova Venda'}
                              </button>
                            ) : (
                              <span
                                className={`text-xs ${
                                  product.showInSales !== false ? 'text-slate-500' : 'text-amber-700 font-medium'
                                }`}
                              >
                                {product.showInSales !== false ? 'Em Nova Venda' : 'Oculto em Nova Venda'}
                              </span>
                            )}
                          </div>

                          {canEdit && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openDuplicateProductModal(product)}
                                aria-label={`Duplicar ${product.name}`}
                                title="Duplicar produto"
                                className="min-h-[38px] px-2.5 py-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
                              >
                                <Copy className="w-3.5 h-3.5" />
                                Duplicar
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditProductModal(product)}
                                aria-label={`Editar ${product.name}`}
                                title="Editar produto"
                                className="min-h-[38px] px-2.5 py-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                Editar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(product.id)}
                                aria-label={`Excluir ${product.name}`}
                                title="Excluir produto"
                                className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center text-slate-500 hover:text-red-700 bg-white border border-slate-200 hover:border-red-200 hover:bg-red-50 rounded-lg transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      ) : (
        /* Ingredients & Price History Tab */
        <>
          {purchaseSuccessMessage && (
            <div className="p-3 text-sm text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center justify-between gap-2">
              <span>{purchaseSuccessMessage}</span>
              <button
                type="button"
                onClick={() => setPurchaseSuccessMessage(null)}
                aria-label="Fechar confirmação"
                className="text-emerald-700 hover:text-emerald-900 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {ingActionError && (
            <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between gap-2">
              <span>{ingActionError}</span>
              <button
                type="button"
                onClick={() => setIngActionError(null)}
                aria-label="Fechar aviso"
                className="text-red-700 hover:text-red-900 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={ingSearch}
                onChange={(e) => setIngSearch(e.target.value)}
                placeholder="Buscar ingrediente por nome ou observação..."
                className="w-full min-h-[44px] sm:min-h-0 pl-9 pr-3 py-2 text-base sm:text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            <p className="text-xs text-slate-500">
              Ao atualizar o preço de um ingrediente, o histórico é salvo e as receitas vinculadas recalculam o custo automaticamente.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {loading ? (
              <div className="divide-y divide-slate-100">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-12 px-4 flex items-center justify-between gap-4 animate-pulse">
                    <div className="h-4 w-48 bg-slate-100 rounded" />
                    <div className="h-4 w-28 bg-slate-100 rounded" />
                  </div>
                ))}
              </div>
            ) : filteredIngredients.length === 0 ? (
              <div className="py-14 px-6 text-center space-y-3">
                <p className="text-base font-medium text-slate-900">
                  {ingredients.length === 0 ? 'Nenhum ingrediente cadastrado' : 'Nenhum ingrediente encontrado'}
                </p>
                <p className="text-sm text-slate-500 max-w-md mx-auto">
                  {ingredients.length === 0
                    ? 'Cadastre seus insumos com medida de embalagem e preço pago para montar receitas e calcular o custo real dos produtos.'
                    : 'Tente limpar a busca para visualizar todos os ingredientes.'}
                </p>
                {ingredients.length === 0 && canEdit && (
                  <button
                    type="button"
                    onClick={openCreateIngredientModal}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    Cadastrar Primeiro Ingrediente
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* Mobile Ingredients Cards */}
                <div className="md:hidden divide-y divide-slate-100">
                  {filteredIngredients.map((ing) => {
                    const usedCount = recipeCountByIngredientId.get(ing.id)?.size ?? 0;
                    const histCount = historyByIngredientId.get(ing.id)?.length ?? 0;
                    return (
                      <div key={ing.id} className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 truncate">{ing.name}</p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              Ref.: {formatQtyText(ing.packageQuantity)} {ing.unit} · {usedCount}{' '}
                              {usedCount === 1 ? 'receita' : 'receitas'}
                            </p>
                            {ing.notes && <p className="text-xs text-slate-500 mt-0.5">{ing.notes}</p>}
                          </div>
                          <div className="text-right shrink-0">
                            <span className="text-base font-mono tabular-nums font-semibold text-slate-900">
                              {formatBRL(ing.packagePriceCents)}
                            </span>
                            <span className="block text-[11px] font-mono tabular-nums text-slate-500">
                              {formatIngredientNormalizedCost(ing.packagePriceCents, ing.packageQuantity, ing.unit)}
                            </span>
                          </div>
                        </div>

                        {confirmDeleteIngId === ing.id ? (
                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => void handleDeleteIngredient(ing.id)}
                              className="flex-1 min-h-[44px] px-3 py-2 text-xs font-medium text-white bg-red-700 rounded-lg"
                            >
                              Confirmar Exclusão
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteIngId(null)}
                              className="min-h-[44px] px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => openHistoryModal(ing)}
                              className="min-h-[44px] px-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
                            >
                              <History className="w-3.5 h-3.5" />
                              Histórico ({histCount})
                            </button>

                            {canEdit && (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => openEditIngredientModal(ing)}
                                  className="min-h-[44px] px-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                  Editar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteIngId(ing.id)}
                                  aria-label={`Excluir ${ing.name}`}
                                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-600 bg-white border border-slate-200 rounded-lg"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Ingredients Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                        <th className="py-2.5 px-4">Ingrediente</th>
                        <th className="py-2.5 px-4 text-right">Medida Ref.</th>
                        <th className="py-2.5 px-4 text-right">Preço Ref.</th>
                        <th className="py-2.5 px-4 text-right">Custo Unit.</th>
                        <th className="py-2.5 px-4">Receitas</th>
                        <th className="py-2.5 px-4 text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {filteredIngredients.map((ing) => {
                        const usedCount = recipeCountByIngredientId.get(ing.id)?.size ?? 0;
                        const histCount = historyByIngredientId.get(ing.id)?.length ?? 0;
                        return (
                          <tr key={ing.id} className="hover:bg-slate-50 transition-colors">
                            <td className="py-2.5 px-4">
                              <div className="font-medium text-slate-900">{ing.name}</div>
                              {ing.notes && <div className="text-xs text-slate-500 truncate max-w-xs">{ing.notes}</div>}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                              {formatQtyText(ing.packageQuantity)} {ing.unit}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                              {formatBRL(ing.packagePriceCents)}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                              {formatIngredientNormalizedCost(ing.packagePriceCents, ing.packageQuantity, ing.unit)}
                            </td>
                            <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                              {usedCount} {usedCount === 1 ? 'produto' : 'produtos'}
                            </td>
                            <td className="py-2.5 px-4 text-right whitespace-nowrap">
                              {confirmDeleteIngId === ing.id ? (
                                <div className="inline-flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteIngredient(ing.id)}
                                    className="text-xs font-medium text-red-700 hover:underline"
                                  >
                                    Confirmar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteIngId(null)}
                                    className="text-xs text-slate-500 hover:text-slate-800"
                                  >
                                    Cancelar
                                  </button>
                                </div>
                              ) : (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => openHistoryModal(ing)}
                                    title="Ver histórico de preços"
                                    className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                                  >
                                    <History className="w-3.5 h-3.5" />
                                    {histCount}
                                  </button>
                                  {canEdit && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => openEditIngredientModal(ing)}
                                        aria-label={`Editar ${ing.name}`}
                                        className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
                                      >
                                        <Pencil className="w-4 h-4" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteIngId(ing.id)}
                                        aria-label={`Excluir ${ing.name}`}
                                        className="p-1.5 text-slate-500 hover:text-red-700 rounded-md hover:bg-red-50"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </button>
                                    </>
                                  )}
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </>
      )}

      {/* Product + Recipe Create / Edit Modal */}
      {modalOpen && (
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
                onClick={() => setModalOpen(false)}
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

            <form onSubmit={handleProductSubmit} className="space-y-4">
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

              {/* Recipe & Cost Section */}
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
                      onClick={() => addRecipeRow()}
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

                {/* Inline Ingredient Creator inside Product Modal */}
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
                        onClick={() => void handleSaveInlineIngredient()}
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
                          const lineCost = ing ? computeIngredientLineCost(qty, row.unit, ing) : null;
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
                          const compatibleUnits = ing ? getCompatibleUnits(ing.unit) : [row.unit];
                          const qty = parsePositiveQuantity(row.quantityText) ?? 0;
                          const lineCost = ing ? computeIngredientLineCost(qty, row.unit, ing) : null;

                          return (
                            <div key={row.key} className="p-3 grid grid-cols-12 gap-2 items-end">
                              <div className="col-span-12 sm:col-span-5">
                                <label className="block text-[11px] text-slate-500 mb-1">Ingrediente</label>
                                <select
                                  value={row.ingredientId}
                                  onChange={(e) => handleChangeRecipeIngredient(row.key, e.target.value)}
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
                                  onClick={() => removeRecipeRow(row.key)}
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
                          onClick={handleConcludeRecipe}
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
                      onClick={() => {
                        setModalOpen(false);
                        setEditingKit(editingProduct);
                        setDuplicatingKit(null);
                        setKitModalOpen(true);
                      }}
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
                    onClick={() => setModalOpen(false)}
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
      )}

      {/* Ingredient Create / Edit Modal */}
      {ingModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/50">
          <div className="bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl w-full max-w-lg p-5 sm:p-6 space-y-5 max-h-[92dvh] overflow-y-auto pb-safe">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">
                {editingIngredient ? 'Editar Ingrediente / Atualizar Preço' : 'Novo Ingrediente'}
              </h2>
              <button
                type="button"
                onClick={() => setIngModalOpen(false)}
                aria-label="Fechar janela"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {ingFormError && (
              <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">{ingFormError}</div>
            )}

            <form onSubmit={handleIngredientSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Nome do ingrediente *</label>
                <input
                  type="text"
                  required
                  maxLength={BLUEPRINT_LIMITS.INGREDIENT_NAME_MAX}
                  value={ingForm.name}
                  onChange={(e) => setIngForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Ex.: Leite Condensado 395g"
                  className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-3">
                  <label className="block text-sm font-medium text-slate-700 mb-1">Qtd. ref. *</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    value={ingForm.packageQuantityText}
                    onChange={(e) => setIngForm((f) => ({ ...f, packageQuantityText: e.target.value }))}
                    placeholder="Ex.: 1 ou 395"
                    className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
                <div className="sm:col-span-5">
                  <label className="block text-sm font-medium text-slate-700 mb-1">Unidade *</label>
                  <UnitSelectWithCreate
                    value={ingForm.unit}
                    onChange={(nextUnit) => setIngForm((f) => ({ ...f, unit: nextUnit as MeasureUnit }))}
                    options={measureUnitOptions}
                    onCreateUnit={onCreateCustomUnit}
                    ariaLabel="Unidade do ingrediente"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="block text-sm font-medium text-slate-700 mb-1">Valor pago (R$) *</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    value={ingForm.packagePriceText}
                    onChange={(e) => setIngForm((f) => ({ ...f, packagePriceText: e.target.value }))}
                    placeholder="Ex.: 6,90"
                    className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
              </div>

              {ingPreviewQty !== null && ingPreviewPrice !== null && (
                <p className="text-xs text-slate-600 font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                  Custo equivalente:{' '}
                  <strong className="text-slate-900">
                    {formatIngredientNormalizedCost(ingPreviewPrice, ingPreviewQty, ingForm.unit)}
                  </strong>
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Data de referência</label>
                  <input
                    type="date"
                    value={ingForm.recordedDate}
                    onChange={(e) => setIngForm((f) => ({ ...f, recordedDate: e.target.value }))}
                    className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Observação / Fornecedor</label>
                  <input
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.INGREDIENT_NOTES_MAX}
                    value={ingForm.notes}
                    onChange={(e) => setIngForm((f) => ({ ...f, notes: e.target.value }))}
                    placeholder="Ex.: Atacado Centro"
                    className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
              </div>

              {editingIngredient && (
                <div className="space-y-2">
                  <p className="text-xs text-slate-500">
                    Alterar o valor ou medida registra automaticamente o novo preço no histórico e recalcula o custo dos produtos vinculados (sem alterar lucros de vendas anteriores).
                  </p>
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={forceLogHistory}
                      onChange={(e) => setForceLogHistory(e.target.checked)}
                      className="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                    />
                    Registrar cotação no histórico mesmo se o valor não mudar
                  </label>
                </div>
              )}

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIngModalOpen(false)}
                  className="min-h-[44px] sm:min-h-0 px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={ingSubmitting}
                  className="min-h-[44px] sm:min-h-0 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-60"
                >
                  {ingSubmitting ? 'Salvando...' : editingIngredient ? 'Salvar Alterações' : 'Salvar Ingrediente'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Price History Modal */}
      {historyIngredient && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/50">
          <div className="bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl w-full max-w-3xl p-5 sm:p-6 space-y-4 max-h-[92dvh] overflow-y-auto pb-safe">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Histórico de Preços — {historyIngredient.name}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                  Atual: {formatBRL(historyIngredient.packagePriceCents)} / {formatQtyText(historyIngredient.packageQuantity)}{' '}
                  {historyIngredient.unit} (
                  {formatIngredientNormalizedCost(
                    historyIngredient.packagePriceCents,
                    historyIngredient.packageQuantity,
                    historyIngredient.unit
                  )}
                  )
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryIngredientId(null)}
                aria-label="Fechar janela"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {canEdit && (
              <div>
                {!quickHistoryFormOpen ? (
                  <button
                    type="button"
                    onClick={() => {
                      setQuickHistoryFormOpen(true);
                      setQuickHistoryError(null);
                    }}
                    className="min-h-[40px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Registrar Nova Cotação / Preço
                  </button>
                ) : (
                  <form
                    onSubmit={handleSaveQuickHistory}
                    className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-900">Registrar atualização de preço</span>
                      <button
                        type="button"
                        onClick={() => setQuickHistoryFormOpen(false)}
                        className="text-xs text-slate-500 hover:text-slate-900"
                      >
                        Cancelar
                      </button>
                    </div>
                    {quickHistoryError && (
                      <div className="p-2 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">
                        {quickHistoryError}
                      </div>
                    )}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <div>
                        <label className="block text-[11px] text-slate-600 mb-1">
                          Qtd. ({historyIngredient.unit})
                        </label>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={quickHistoryQtyText}
                          onChange={(e) => setQuickHistoryQtyText(e.target.value)}
                          className="w-full px-2.5 py-2 sm:py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-600 mb-1">Novo valor (R$)</label>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={quickHistoryPriceText}
                          onChange={(e) => setQuickHistoryPriceText(e.target.value)}
                          className="w-full px-2.5 py-2 sm:py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-600 mb-1">Data</label>
                        <input
                          type="date"
                          value={quickHistoryDate}
                          onChange={(e) => setQuickHistoryDate(e.target.value)}
                          className="w-full px-2.5 py-2 sm:py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-600 mb-1">Observação</label>
                        <input
                          type="text"
                          maxLength={BLUEPRINT_LIMITS.INGREDIENT_NOTES_MAX}
                          value={quickHistoryNotes}
                          onChange={(e) => setQuickHistoryNotes(e.target.value)}
                          placeholder="Fornecedor / nota"
                          className="w-full px-2.5 py-2 sm:py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={savingQuickHistory}
                        className="min-h-[40px] sm:min-h-0 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-60"
                      >
                        {savingQuickHistory ? 'Salvando...' : 'Salvar Cotação'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {historyEntries.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center border border-dashed border-slate-200 rounded-lg">
                Nenhum registro histórico encontrado para este ingrediente.
              </p>
            ) : (
              <>
                <IngredientPriceHistoryChart
                  entries={historyEntries}
                  targetUnit={historyIngredient.unit}
                  selectedEntryId={selectedHistoryEntryId}
                  onSelectEntry={setSelectedHistoryEntryId}
                />

                <div className="border border-slate-200 rounded-lg overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/70 font-medium text-slate-500">
                        <th className="py-2 px-3">Data</th>
                        <th className="py-2 px-3 text-right">Medida</th>
                        <th className="py-2 px-3 text-right">Valor</th>
                        <th className="py-2 px-3 text-right">Custo Unit.</th>
                        <th className="py-2 px-3 text-right">Variação</th>
                        <th className="py-2 px-3">Observação</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {historyEntries.map((entry, idx) => {
                        const prev = historyEntries[idx + 1];
                        let deltaPct: number | null = null;
                        if (prev && entry.packageQuantity > 0 && prev.packageQuantity > 0) {
                          const prevQtyInEntryUnit = convertQuantityBetweenUnits(
                            prev.packageQuantity,
                            prev.unit,
                            entry.unit
                          );
                          if (prevQtyInEntryUnit !== null && prevQtyInEntryUnit > 0) {
                            const curPerUnit = entry.packagePriceCents / entry.packageQuantity;
                            const prevPerUnit = prev.packagePriceCents / prevQtyInEntryUnit;
                            if (prevPerUnit > 0) {
                              deltaPct = ((curPerUnit - prevPerUnit) / prevPerUnit) * 100;
                            }
                          }
                        }
                        const isRowSelected = selectedHistoryEntryId === entry.id;

                        return (
                          <tr
                            key={entry.id}
                            onClick={() => setSelectedHistoryEntryId(entry.id)}
                            className={`cursor-pointer transition-colors ${
                              isRowSelected ? 'bg-slate-100/90' : 'hover:bg-slate-50'
                            }`}
                          >
                            <td className="py-2 px-3 font-mono text-slate-600 whitespace-nowrap">
                              {formatDateBR(entry.recordedDate)}
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                              {formatQtyText(entry.packageQuantity)} {entry.unit}
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                              {formatBRL(entry.packagePriceCents)}
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                              {formatIngredientNormalizedCost(
                                entry.packagePriceCents,
                                entry.packageQuantity,
                                entry.unit
                              )}
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                              {deltaPct === null ? (
                                <span className="text-slate-400">—</span>
                              ) : Math.abs(deltaPct) < 0.05 ? (
                                <span className="text-slate-500">0,0%</span>
                              ) : (
                                <span className={deltaPct > 0 ? 'text-red-700 font-medium' : 'text-emerald-700 font-medium'}>
                                  {deltaPct > 0 ? '+' : ''}
                                  {deltaPct.toFixed(1).replace('.', ',')}%
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-3 text-slate-600">{entry.notes || '—'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Multi-Item Ingredient Purchase Modal */}
      {canEdit && purchaseModalOpen && (
        <IngredientPurchaseModal
          open={purchaseModalOpen}
          onClose={() => setPurchaseModalOpen(false)}
          ingredients={ingredients}
          recipeItems={recipeItems}
          customUnits={customUnits}
          onCreateCustomUnit={onCreateCustomUnit}
          onCreateIngredient={onCreateIngredient}
          onRegisterPurchase={onRegisterIngredientsPurchase}
          onPurchaseCompleted={(msg) => setPurchaseSuccessMessage(msg)}
        />
      )}

      {/* Product Kit Create / Edit Modal */}
      {canEdit && kitModalOpen && (
        <KitModal
          open={kitModalOpen}
          onClose={() => {
            setKitModalOpen(false);
            setDuplicatingKit(null);
          }}
          products={products}
          categories={categories}
          customUnits={customUnits}
          ingredients={ingredients}
          recipeItems={recipeItems}
          kitItems={kitItems}
          editingKit={editingKit}
          duplicateFromKit={duplicatingKit}
          onCreateCategory={onCreateCategory}
          onCreateCustomUnit={onCreateCustomUnit}
          onCreateIngredient={onCreateIngredient}
          onConvertToProduct={handleStartConvertKitToProduct}
          onSaveKit={onSaveProductWithKit}
        />
      )}
    </div>
  );
}
