import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  createEmptyIngredientForm,
  useIngredientCatalog,
  type IngredientFormState,
} from '@/src/hooks/useIngredientCatalog';
import { usePersistOnHide } from '@/src/hooks/usePersistOnHide';
import {
  buildDuplicateProductName,
  centsToInputString,
  collectProductCategories,
  computeRecipeCostSummary,
  getCompatibleUnits,
  getTodayISODate,
  MEASURE_UNITS,
  mergeUnitOptions,
  parseBRLToCents,
  parsePositiveQuantity,
  PRODUCT_UNITS,
  validateRecipeLines,
} from '@/src/utils/ledger';
import type {
  CustomUnit,
  Ingredient,
  IngredientInput,
  IngredientPriceHistoryEntry,
  KitItem,
  MeasureUnit,
  Product,
  ProductCategory,
  ProductInput,
  RecipeItem,
  RecipeItemInput,
} from '@/src/types/ledger';
import type { ConvertKitToProductDraft } from '@/src/components/KitModal';

export type { IngredientFormState };

export interface RecipeDraftRow {
  key: string;
  ingredientId: string;
  quantityText: string;
  unit: MeasureUnit;
}

export interface ProductFormState {
  name: string;
  sku: string;
  category: string;
  unit: string;
  priceText: string;
  manualCostText: string;
  recipeYieldText: string;
  recipeNotes: string;
  recipeCompleted: boolean;
  active: boolean;
  showInSales: boolean;
}

const EMPTY_PRODUCT_FORM: ProductFormState = {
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

export function formatProductQtyText(qty: number): string {
  return String(qty).replace('.', ',');
}

interface UseProductsCatalogOptions {
  products: Product[];
  categories: ProductCategory[];
  customUnits: CustomUnit[];
  ingredients: Ingredient[];
  ingredientPriceHistory: IngredientPriceHistoryEntry[];
  recipeItems: RecipeItem[];
  kitItems: KitItem[];
  onLoadIngredientHistory?: (ingredientId: string) => Promise<void>;
  onSaveProductWithRecipe: (opts: {
    productId?: string;
    product: ProductInput;
    recipeItems: RecipeItemInput[];
    recipeYield: number;
    recipeNotes?: string;
    recipeCompleted?: boolean;
  }) => Promise<string>;
  onToggleActive: (product: Product) => Promise<void>;
  onToggleShowInSales: (product: Product) => Promise<void>;
  onDeleteProduct: (productId: string) => Promise<void>;
  onCreateIngredient: (input: IngredientInput) => Promise<string>;
  onUpdateIngredient: (
    ingredientId: string,
    input: IngredientInput,
    options?: { forceLogHistory?: boolean }
  ) => Promise<void>;
  onDeleteIngredient: (ingredientId: string) => Promise<void>;
}

/**
 * Gerencia filtros, modais, receitas, kits e histórico de insumos da página de Produtos.
 */
export function useProductsCatalog({
  products,
  categories,
  customUnits,
  ingredients,
  ingredientPriceHistory,
  recipeItems,
  kitItems,
  onLoadIngredientHistory,
  onSaveProductWithRecipe,
  onToggleActive,
  onToggleShowInSales,
  onDeleteProduct,
  onCreateIngredient,
  onUpdateIngredient,
  onDeleteIngredient,
}: UseProductsCatalogOptions) {
  const todayIso = getTodayISODate();
  const [viewTab, setViewTab] = useState<'products' | 'ingredients'>('products');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [duplicatingProduct, setDuplicatingProduct] = useState(false);
  const [convertingFromKit, setConvertingFromKit] = useState(false);
  const [kitModalOpen, setKitModalOpen] = useState(false);
  const [editingKit, setEditingKit] = useState<Product | null>(null);
  const [duplicatingKit, setDuplicatingKit] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductFormState>(EMPTY_PRODUCT_FORM);
  const [recipeRows, setRecipeRows] = useState<RecipeDraftRow[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const isSubmittingProductRef = useRef(false);
  const [recipeActionError, setRecipeActionError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [showInlineIngForm, setShowInlineIngForm] = useState(false);
  const [inlineIngForm, setInlineIngForm] = useState<IngredientFormState>(() =>
    createEmptyIngredientForm(todayIso)
  );
  const [inlineIngError, setInlineIngError] = useState<string | null>(null);
  const [savingInlineIng, setSavingInlineIng] = useState(false);

  const clearPersistedRef = useRef<() => void>(() => {});
  const handleClearPersisted = useCallback(() => {
    clearPersistedRef.current();
  }, []);

  const ingCatalog = useIngredientCatalog({
    todayIso,
    ingredients,
    ingredientPriceHistory,
    recipeItems,
    onLoadIngredientHistory,
    onCreateIngredient,
    onUpdateIngredient,
    onDeleteIngredient,
    onClearPersisted: handleClearPersisted,
  });

  const persistedCatalogState = useMemo(
    () => ({
      viewTab,
      modalOpen,
      editingProduct,
      duplicatingProduct,
      convertingFromKit,
      kitModalOpen,
      editingKit,
      duplicatingKit,
      form,
      recipeRows,
      showInlineIngForm,
      inlineIngForm,
      ingModalOpen: ingCatalog.ingModalOpen,
      editingIngredient: ingCatalog.editingIngredient,
      ingForm: ingCatalog.ingForm,
      forceLogHistory: ingCatalog.forceLogHistory,
      purchaseModalOpen: ingCatalog.purchaseModalOpen,
      historyIngredientId: ingCatalog.historyIngredientId,
      quickHistoryFormOpen: ingCatalog.quickHistoryFormOpen,
      quickHistoryPriceText: ingCatalog.quickHistoryPriceText,
      quickHistoryQtyText: ingCatalog.quickHistoryQtyText,
      quickHistoryDate: ingCatalog.quickHistoryDate,
      quickHistoryNotes: ingCatalog.quickHistoryNotes,
    }),
    [
      viewTab,
      modalOpen,
      editingProduct,
      duplicatingProduct,
      convertingFromKit,
      kitModalOpen,
      editingKit,
      duplicatingKit,
      form,
      recipeRows,
      showInlineIngForm,
      inlineIngForm,
      ingCatalog.ingModalOpen,
      ingCatalog.editingIngredient,
      ingCatalog.ingForm,
      ingCatalog.forceLogHistory,
      ingCatalog.purchaseModalOpen,
      ingCatalog.historyIngredientId,
      ingCatalog.quickHistoryFormOpen,
      ingCatalog.quickHistoryPriceText,
      ingCatalog.quickHistoryQtyText,
      ingCatalog.quickHistoryDate,
      ingCatalog.quickHistoryNotes,
    ]
  );

  const {
    setIngModalOpen,
    setEditingIngredient,
    setIngForm,
    setForceLogHistory,
    setPurchaseModalOpen,
    setHistoryIngredientId,
    setQuickHistoryFormOpen,
    setQuickHistoryPriceText,
    setQuickHistoryQtyText,
    setQuickHistoryDate,
    setQuickHistoryNotes,
  } = ingCatalog;

  const restoreCatalogState = useCallback(
    (saved: typeof persistedCatalogState) => {
      if (!saved || typeof saved !== 'object') return;
      if (saved.viewTab === 'products' || saved.viewTab === 'ingredients') setViewTab(saved.viewTab);
      if (typeof saved.modalOpen === 'boolean') setModalOpen(saved.modalOpen);
      if (saved.editingProduct !== undefined) setEditingProduct(saved.editingProduct);
      if (typeof saved.duplicatingProduct === 'boolean') setDuplicatingProduct(saved.duplicatingProduct);
      if (typeof saved.convertingFromKit === 'boolean') setConvertingFromKit(saved.convertingFromKit);
      if (typeof saved.kitModalOpen === 'boolean') setKitModalOpen(saved.kitModalOpen);
      if (saved.editingKit !== undefined) setEditingKit(saved.editingKit);
      if (saved.duplicatingKit !== undefined) setDuplicatingKit(saved.duplicatingKit);
      if (saved.form && typeof saved.form === 'object') setForm(saved.form);
      if (Array.isArray(saved.recipeRows)) setRecipeRows(saved.recipeRows);
      if (typeof saved.showInlineIngForm === 'boolean') setShowInlineIngForm(saved.showInlineIngForm);
      if (saved.inlineIngForm && typeof saved.inlineIngForm === 'object') setInlineIngForm(saved.inlineIngForm);
      if (typeof saved.ingModalOpen === 'boolean') setIngModalOpen(saved.ingModalOpen);
      if (saved.editingIngredient !== undefined) setEditingIngredient(saved.editingIngredient);
      if (saved.ingForm && typeof saved.ingForm === 'object') setIngForm(saved.ingForm);
      if (typeof saved.forceLogHistory === 'boolean') setForceLogHistory(saved.forceLogHistory);
      if (typeof saved.purchaseModalOpen === 'boolean') setPurchaseModalOpen(saved.purchaseModalOpen);
      if (saved.historyIngredientId !== undefined) setHistoryIngredientId(saved.historyIngredientId);
      if (typeof saved.quickHistoryFormOpen === 'boolean') setQuickHistoryFormOpen(saved.quickHistoryFormOpen);
      if (typeof saved.quickHistoryPriceText === 'string') setQuickHistoryPriceText(saved.quickHistoryPriceText);
      if (typeof saved.quickHistoryQtyText === 'string') setQuickHistoryQtyText(saved.quickHistoryQtyText);
      if (typeof saved.quickHistoryDate === 'string') setQuickHistoryDate(saved.quickHistoryDate);
      if (typeof saved.quickHistoryNotes === 'string') setQuickHistoryNotes(saved.quickHistoryNotes);
    },
    [
      setIngModalOpen,
      setEditingIngredient,
      setIngForm,
      setForceLogHistory,
      setPurchaseModalOpen,
      setHistoryIngredientId,
      setQuickHistoryFormOpen,
      setQuickHistoryPriceText,
      setQuickHistoryQtyText,
      setQuickHistoryDate,
      setQuickHistoryNotes,
    ]
  );

  const { clearPersisted } = usePersistOnHide(
    'contacerta:catalog:products',
    persistedCatalogState,
    restoreCatalogState
  );
  clearPersistedRef.current = clearPersisted;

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
    return computeRecipeCostSummary(
      parsedDraftRecipeLines,
      ingCatalog.ingredientsById,
      parsedYield,
      customUnits
    );
  }, [recipeRows.length, parsedDraftRecipeLines, ingCatalog.ingredientsById, parsedYield, customUnits]);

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
      recipeYieldText: product.recipeYield ? formatProductQtyText(product.recipeYield) : '1',
      recipeNotes: product.recipeNotes ?? '',
      recipeCompleted: Boolean(product.recipeCompleted && existingRecipe.length > 0),
      active: product.active,
      showInSales: product.showInSales !== false,
    });
    setRecipeRows(
      existingRecipe.map((r, idx) => ({
        key: `rec-${r.id}-${idx}`,
        ingredientId: r.ingredientId,
        quantityText: formatProductQtyText(r.quantity),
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
      recipeYieldText: product.recipeYield ? formatProductQtyText(product.recipeYield) : '1',
      recipeNotes: product.recipeNotes ?? '',
      recipeCompleted: Boolean(product.recipeCompleted && existingRecipe.length > 0),
      active: product.active,
      showInSales: product.showInSales !== false,
    });
    setRecipeRows(
      existingRecipe.map((r, idx) => ({
        key: `dup-rec-${r.id}-${idx}-${Date.now()}`,
        ingredientId: r.ingredientId,
        quantityText: formatProductQtyText(r.quantity),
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

  function switchProductModalToKit(product: Product) {
    setModalOpen(false);
    setEditingKit(product);
    setDuplicatingKit(null);
    setKitModalOpen(true);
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
    const ing = ingCatalog.ingredientsById.get(nextIngredientId);
    setRecipeActionError(null);
    setRecipeRows((prev) =>
      prev.map((row) => {
        if (row.key !== key) return row;
        if (!ing) return { ...row, ingredientId: nextIngredientId };
        const compatible = getCompatibleUnits(ing.unit, customUnits);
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
        const ing = ingCatalog.ingredientsById.get(row.ingredientId);
        setRecipeActionError(`Informe uma quantidade válida para "${ing?.name ?? 'ingrediente'}" antes de concluir.`);
        return;
      }
      lines.push({
        ingredientId: row.ingredientId,
        quantity: qty,
        unit: row.unit,
      });
    }

    const validation = validateRecipeLines(lines, ingCatalog.ingredientsById, yieldQty, customUnits);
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
        const ing = ingCatalog.ingredientsById.get(row.ingredientId);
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
      clearPersisted();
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

  return {
    viewTab,
    setViewTab,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    categoryFilter,
    setCategoryFilter,
    modalOpen,
    setModalOpen,
    editingProduct,
    duplicatingProduct,
    convertingFromKit,
    kitModalOpen,
    setKitModalOpen,
    editingKit,
    duplicatingKit,
    setDuplicatingKit,
    form,
    setForm,
    recipeRows,
    setRecipeRows,
    submitting,
    formError,
    recipeActionError,
    setRecipeActionError,
    confirmDeleteId,
    setConfirmDeleteId,
    actionError,
    setActionError,
    showInlineIngForm,
    setShowInlineIngForm,
    inlineIngForm,
    setInlineIngForm,
    inlineIngError,
    setInlineIngError,
    savingInlineIng,
    recipeItemsByProductId,
    kitItemsByKitId,
    productsById,
    productUnitOptions,
    measureUnitOptions,
    categoryOptions,
    filteredProducts,
    liveRecipeSummary,
    sellingPriceCentsDraft,
    effectiveDraftCostCents,
    openCreateProductModal,
    openCreateKitModal,
    openEditProductModal,
    openDuplicateProductModal,
    handleStartConvertKitToProduct,
    switchProductModalToKit,
    addRecipeRow,
    removeRecipeRow,
    handleChangeRecipeIngredient,
    handleConcludeRecipe,
    handleSaveInlineIngredient,
    handleProductSubmit,
    handleDeleteProduct,
    handleToggleActive,
    handleToggleShowInSales,
    ...ingCatalog,
  };
}
