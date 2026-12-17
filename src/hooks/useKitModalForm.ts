import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePersistOnHide } from '@/src/hooks/usePersistOnHide';
import {
  buildDuplicateProductName,
  centsToInputString,
  collectProductCategories,
  computeKitPricingSummary,
  getCompatibleUnits,
  getTodayISODate,
  MEASURE_UNITS,
  mergeUnitOptions,
  parseBRLToCents,
  parsePositiveQuantity,
  PRODUCT_UNITS,
  validateKitLines,
  validateRecipeLines,
  wouldCreateKitCycle,
} from '@/src/utils/ledger';
import type {
  CustomUnit,
  Ingredient,
  IngredientInput,
  KitItem,
  KitItemInput,
  KitPricingMode,
  MeasureUnit,
  Product,
  ProductCategory,
  RecipeItem,
  RecipeItemInput,
} from '@/src/types/ledger';

export interface KitDraftRow {
  key: string;
  componentProductId: string;
  quantityText: string;
}

export interface KitIngredientDraftRow {
  key: string;
  ingredientId: string;
  quantityText: string;
  unit: MeasureUnit;
}

function createEmptyInlineIngredientForm(todayIso: string) {
  return {
    name: '',
    unit: 'kg' as MeasureUnit,
    packageQuantityText: '1',
    packagePriceText: '',
    notes: '',
    recordedDate: todayIso,
  };
}

function formatQtyText(qty: number): string {
  return String(qty).replace('.', ',');
}

interface UseKitModalFormOptions {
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
  onCreateIngredient?: (input: IngredientInput) => Promise<string>;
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

/**
 * Gerencia estado, detecção de ciclos, custo de ingredientes extras e validação do modal de kits.
 */
export function useKitModalForm({
  open,
  onClose,
  products,
  categories = [],
  customUnits,
  ingredients,
  recipeItems,
  kitItems,
  editingKit,
  duplicateFromKit = null,
  onCreateIngredient,
  onSaveKit,
}: UseKitModalFormOptions) {
  const isConvertingProduct = Boolean(editingKit && !editingKit.isKit);
  const isDuplicatingKit = Boolean(!editingKit && duplicateFromKit);
  const todayIso = useMemo(() => getTodayISODate(), []);

  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState('Kits');
  const [unit, setUnit] = useState('kit');
  const [priceText, setPriceText] = useState('');
  const [active, setActive] = useState(true);
  const [showInSales, setShowInSales] = useState(true);
  const [pricingMode, setPricingMode] = useState<KitPricingMode>('sum');
  const [rows, setRows] = useState<KitDraftRow[]>([]);
  const [ingredientRows, setIngredientRows] = useState<KitIngredientDraftRow[]>([]);
  const [showInlineIngForm, setShowInlineIngForm] = useState(false);
  const [inlineIngForm, setInlineIngForm] = useState(() => createEmptyInlineIngredientForm(todayIso));
  const [inlineIngError, setInlineIngError] = useState<string | null>(null);
  const [savingInlineIng, setSavingInlineIng] = useState(false);
  const [productQuery, setProductQuery] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const initializedKeyRef = useRef<string | null>(null);
  const isSubmittingRef = useRef(false);

  const unitOptions = useMemo(() => mergeUnitOptions(PRODUCT_UNITS, customUnits), [customUnits]);
  const measureUnitOptions = useMemo(() => mergeUnitOptions(MEASURE_UNITS, customUnits), [customUnits]);
  const categoryOptions = useMemo(
    () => collectProductCategories(products, [...categories, 'Kits']),
    [products, categories]
  );

  useEffect(() => {
    if (!open) {
      initializedKeyRef.current = null;
      isSubmittingRef.current = false;
      setSubmitting(false);
      return;
    }

    const initKey = `${editingKit?.id ?? 'new'}:${duplicateFromKit?.id ?? 'none'}`;
    if (initializedKeyRef.current === initKey) {
      return;
    }
    initializedKeyRef.current = initKey;

    setFormError(null);
    setProductQuery('');
    setShowInlineIngForm(false);
    setInlineIngForm(createEmptyInlineIngredientForm(todayIso));
    setInlineIngError(null);

    const sourceKit = editingKit ?? duplicateFromKit ?? null;
    if (sourceKit) {
      const existingLines = sourceKit.isKit
        ? kitItems.filter((k) => k.kitProductId === sourceKit.id)
        : [];
      const existingIngredientLines = recipeItems.filter((r) => r.productId === sourceKit.id);

      setName(
        editingKit
          ? sourceKit.name
          : buildDuplicateProductName(
              sourceKit.name,
              products.map((p) => p.name)
            )
      );
      setSku(sourceKit.sku);
      setCategory(sourceKit.category || 'Kits');
      setUnit(sourceKit.unit || (sourceKit.isKit ? 'kit' : 'un'));
      setPriceText(centsToInputString(sourceKit.unitPriceCents));
      setActive(sourceKit.active);
      setShowInSales(sourceKit.showInSales !== false);
      setPricingMode(sourceKit.kitPricingMode ?? 'sum');
      setRows(
        existingLines.map((line, idx) => ({
          key: `kit-line-${line.id}-${idx}`,
          componentProductId: line.componentProductId,
          quantityText: formatQtyText(line.quantity),
        }))
      );
      setIngredientRows(
        existingIngredientLines.map((line, idx) => ({
          key: `kit-ing-${line.id}-${idx}`,
          ingredientId: line.ingredientId,
          quantityText: formatQtyText(line.quantity),
          unit: line.unit,
        }))
      );
    } else {
      setName('');
      setSku('');
      setCategory('Kits');
      setUnit('kit');
      setPriceText('');
      setActive(true);
      setShowInSales(true);
      setPricingMode('sum');
      setRows([]);
      setIngredientRows([]);
    }
  }, [open, editingKit, duplicateFromKit, kitItems, recipeItems, products, todayIso]);

  const persistedKitState = useMemo(
    () => ({
      name,
      sku,
      category,
      unit,
      priceText,
      active,
      showInSales,
      pricingMode,
      rows,
      ingredientRows,
      showInlineIngForm,
      inlineIngForm,
      productQuery,
    }),
    [
      name,
      sku,
      category,
      unit,
      priceText,
      active,
      showInSales,
      pricingMode,
      rows,
      ingredientRows,
      showInlineIngForm,
      inlineIngForm,
      productQuery,
    ]
  );

  const restoreKitState = useCallback((saved: typeof persistedKitState) => {
    if (!saved || typeof saved !== 'object') return;
    if (typeof saved.name === 'string') setName(saved.name);
    if (typeof saved.sku === 'string') setSku(saved.sku);
    if (typeof saved.category === 'string') setCategory(saved.category);
    if (typeof saved.unit === 'string') setUnit(saved.unit);
    if (typeof saved.priceText === 'string') setPriceText(saved.priceText);
    if (typeof saved.active === 'boolean') setActive(saved.active);
    if (typeof saved.showInSales === 'boolean') setShowInSales(saved.showInSales);
    if (saved.pricingMode === 'sum' || saved.pricingMode === 'average') setPricingMode(saved.pricingMode);
    if (Array.isArray(saved.rows)) setRows(saved.rows);
    if (Array.isArray(saved.ingredientRows)) setIngredientRows(saved.ingredientRows);
    if (typeof saved.showInlineIngForm === 'boolean') setShowInlineIngForm(saved.showInlineIngForm);
    if (saved.inlineIngForm && typeof saved.inlineIngForm === 'object') setInlineIngForm(saved.inlineIngForm);
    if (typeof saved.productQuery === 'string') setProductQuery(saved.productQuery);
  }, []);

  const { clearPersisted } = usePersistOnHide(
    `contacerta:form:kit:${editingKit?.id ?? duplicateFromKit?.id ?? 'new'}`,
    persistedKitState,
    restoreKitState,
    { enabled: open }
  );

  function handleClose() {
    clearPersisted();
    onClose();
  }

  const productsById = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of products) {
      map.set(p.id, p);
    }
    return map;
  }, [products]);

  const ingredientsById = useMemo(() => {
    const map = new Map<string, Ingredient>();
    for (const ing of ingredients) {
      map.set(ing.id, ing);
    }
    return map;
  }, [ingredients]);

  const selectedProductIds = useMemo(() => new Set(rows.map((r) => r.componentProductId)), [rows]);

  const availableProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (editingKit && p.id === editingKit.id) return false;
      if (!p.active && !selectedProductIds.has(p.id)) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, editingKit, selectedProductIds, productQuery]);

  const parsedLines = useMemo<KitItemInput[]>(() => {
    return rows.map((row) => ({
      componentProductId: row.componentProductId,
      quantity: parsePositiveQuantity(row.quantityText) ?? 0,
    }));
  }, [rows]);

  const parsedIngredientLines = useMemo<RecipeItemInput[]>(() => {
    return ingredientRows
      .filter((row) => Boolean(row.ingredientId))
      .map((row) => ({
        ingredientId: row.ingredientId,
        quantity: parsePositiveQuantity(row.quantityText) ?? 0,
        unit: row.unit,
      }));
  }, [ingredientRows]);

  const liveSummary = useMemo(
    () =>
      computeKitPricingSummary(
        parsedLines,
        productsById,
        pricingMode,
        parsedIngredientLines,
        ingredientsById,
        customUnits
      ),
    [parsedLines, productsById, pricingMode, parsedIngredientLines, ingredientsById, customUnits]
  );

  const parsedSellingPriceCents = useMemo(() => parseBRLToCents(priceText), [priceText]);
  const liveProfitCents =
    parsedSellingPriceCents !== null && liveSummary.costPriceCents !== undefined
      ? parsedSellingPriceCents - liveSummary.costPriceCents
      : null;

  function addComponentProduct(componentId: string) {
    setFormError(null);
    if (selectedProductIds.has(componentId)) return;
    if (editingKit && wouldCreateKitCycle(editingKit.id, componentId, kitItems)) {
      setFormError('Este kit criaria uma referência circular com o item atual.');
      return;
    }
    setRows((prev) => [
      ...prev,
      {
        key: `kit-line-${Date.now()}-${prev.length}`,
        componentProductId: componentId,
        quantityText: '1',
      },
    ]);
  }

  function removeRow(key: string) {
    setFormError(null);
    setRows((prev) => prev.filter((r) => r.key !== key));
  }

  function addIngredientRow(ingredientOverride?: Ingredient) {
    const targetIng = ingredientOverride ?? ingredients[0];
    if (!targetIng) return;
    setFormError(null);
    setIngredientRows((prev) => [
      ...prev,
      {
        key: `kit-ing-${Date.now()}-${prev.length}`,
        ingredientId: targetIng.id,
        quantityText: '1',
        unit: targetIng.unit,
      },
    ]);
  }

  function removeIngredientRow(key: string) {
    setFormError(null);
    setIngredientRows((prev) => prev.filter((r) => r.key !== key));
  }

  function handleChangeKitIngredient(key: string, nextIngredientId: string) {
    const ing = ingredientsById.get(nextIngredientId);
    setFormError(null);
    setIngredientRows((prev) =>
      prev.map((row) => {
        if (row.key !== key) return row;
        if (!ing) return { ...row, ingredientId: nextIngredientId };
        const compatible = getCompatibleUnits(ing.unit, customUnits);
        const nextUnit = compatible.includes(row.unit) ? row.unit : ing.unit;
        return { ...row, ingredientId: nextIngredientId, unit: nextUnit };
      })
    );
  }

  async function handleSaveInlineIngredient() {
    if (!onCreateIngredient) return;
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

      setFormError(null);
      setIngredientRows((prev) => [
        ...prev,
        {
          key: `kit-ing-${Date.now()}-${prev.length}`,
          ingredientId: createdId,
          quantityText: '1',
          unit: inlineIngForm.unit,
        },
      ]);
      setInlineIngForm(createEmptyInlineIngredientForm(todayIso));
      setShowInlineIngForm(false);
    } catch (err) {
      setInlineIngError(err instanceof Error ? err.message : 'Erro ao cadastrar ingrediente.');
    } finally {
      setSavingInlineIng(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmittingRef.current || submitting) return;
    setFormError(null);

    if (!name.trim()) {
      setFormError('Informe o nome do kit.');
      return;
    }

    const unitPriceCents = parseBRLToCents(priceText);
    if (unitPriceCents === null) {
      setFormError('Informe um preço de venda válido (pode ser R$ 0,00).');
      return;
    }

    const linesPayload: KitItemInput[] = [];
    for (const row of rows) {
      const comp = productsById.get(row.componentProductId);
      const qty = parsePositiveQuantity(row.quantityText);
      if (qty === null) {
        setFormError(`Informe uma quantidade válida para "${comp?.name ?? 'produto'}".`);
        return;
      }
      linesPayload.push({
        componentProductId: row.componentProductId,
        quantity: qty,
      });
    }

    const linesCheck = validateKitLines(linesPayload, productsById, editingKit?.id, kitItems);
    if (!linesCheck.valid) {
      setFormError(linesCheck.errors[0]);
      return;
    }

    const ingredientPayload: RecipeItemInput[] = [];
    for (const row of ingredientRows) {
      if (!row.ingredientId) {
        setFormError('Selecione um ingrediente em todas as linhas adicionais do kit.');
        return;
      }
      const ing = ingredientsById.get(row.ingredientId);
      const qty = parsePositiveQuantity(row.quantityText);
      if (qty === null) {
        setFormError(`Informe uma quantidade válida para o ingrediente "${ing?.name ?? 'ingrediente'}".`);
        return;
      }
      ingredientPayload.push({
        ingredientId: row.ingredientId,
        quantity: qty,
        unit: row.unit,
      });
    }

    if (ingredientPayload.length > 0) {
      const ingCheck = validateRecipeLines(ingredientPayload, ingredientsById, 1, customUnits);
      if (!ingCheck.valid) {
        setFormError(ingCheck.errors[0]);
        return;
      }
      if (liveSummary.hasIncompatibleIngredientUnits) {
        setFormError('Corrija as unidades incompatíveis nos ingredientes adicionais do kit.');
        return;
      }
    }

    isSubmittingRef.current = true;
    setSubmitting(true);
    try {
      await onSaveKit({
        productId: editingKit?.id,
        name: name.trim(),
        sku: sku.trim(),
        category: category.trim() || 'Kits',
        unit: unit || 'kit',
        unitPriceCents,
        active,
        showInSales,
        pricingMode,
        items: linesPayload,
        ingredientItems: ingredientPayload,
      });
      clearPersisted();
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao salvar kit de produtos.');
    } finally {
      isSubmittingRef.current = false;
      setSubmitting(false);
    }
  }

  return {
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
  };
}
