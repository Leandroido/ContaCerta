/**
 * Hook de estado base, inicialização de edição/duplicação e persistência temporária do modal de kits.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePersistOnHide } from '@/src/hooks/usePersistOnHide';
import type { InlineIngredientDraft, KitDraftRow, KitIngredientDraftRow } from '@/src/types/kitModalForm';
import type { KitItem, KitPricingMode, Product, RecipeItem } from '@/src/types/ledger';
import { buildKitInitialValues, createEmptyKitInlineIngredientForm } from '@/src/utils/kitModalHelpers';

interface UseKitFormStateOptions {
  open: boolean;
  onClose: () => void;
  todayIso: string;
  products: Product[];
  kitItems: KitItem[];
  recipeItems: RecipeItem[];
  editingKit: Product | null;
  duplicateFromKit: Product | null;
}

/** Gerencia campos do formulário de kit, reset por ciclo de abertura e recuperação em `visibilitychange`. */
export function useKitFormState({
  open, onClose, todayIso, products, kitItems, recipeItems, editingKit, duplicateFromKit,
}: UseKitFormStateOptions) {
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
  const [inlineIngForm, setInlineIngForm] = useState<InlineIngredientDraft>(
    () => createEmptyKitInlineIngredientForm(todayIso)
  );
  const [productQuery, setProductQuery] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const initializedKeyRef = useRef<string | null>(null);
  const isSubmittingRef = useRef(false);

  useEffect(() => {
    if (!open) {
      initializedKeyRef.current = null;
      isSubmittingRef.current = false;
      setSubmitting(false);
      return;
    }
    const initKey = `${editingKit?.id ?? 'new'}:${duplicateFromKit?.id ?? 'none'}`;
    if (initializedKeyRef.current === initKey) return;
    initializedKeyRef.current = initKey;

    setFormError(null);
    setProductQuery('');
    setShowInlineIngForm(false);
    setInlineIngForm(createEmptyKitInlineIngredientForm(todayIso));

    const initial = buildKitInitialValues({ editingKit, duplicateFromKit, products, kitItems, recipeItems });
    setName(initial.name); setSku(initial.sku); setCategory(initial.category);
    setUnit(initial.unit); setPriceText(initial.priceText); setActive(initial.active);
    setShowInSales(initial.showInSales); setPricingMode(initial.pricingMode);
    setRows(initial.rows); setIngredientRows(initial.ingredientRows);
  }, [open, editingKit, duplicateFromKit, kitItems, recipeItems, products, todayIso]);

  const persistedKitState = useMemo(
    () => ({
      name, sku, category, unit, priceText, active, showInSales,
      pricingMode, rows, ingredientRows, showInlineIngForm, inlineIngForm, productQuery,
    }),
    [name, sku, category, unit, priceText, active, showInSales, pricingMode, rows, ingredientRows, showInlineIngForm, inlineIngForm, productQuery]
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

  const handleClose = useCallback(() => {
    clearPersisted();
    onClose();
  }, [clearPersisted, onClose]);

  return {
    name, setName, sku, setSku, category, setCategory, unit, setUnit,
    priceText, setPriceText, active, setActive, showInSales, setShowInSales,
    pricingMode, setPricingMode, rows, setRows, ingredientRows, setIngredientRows,
    showInlineIngForm, setShowInlineIngForm, inlineIngForm, setInlineIngForm,
    productQuery, setProductQuery, submitting, setSubmitting, formError, setFormError,
    isSubmittingRef, clearPersisted, handleClose,
  };
}
