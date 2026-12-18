/**
 * Orquestra estado, filtros, modais, receitas, kits e histórico de insumos da página de Produtos.
 */
import { useCallback, useRef, useState } from 'react';
import { useIngredientCatalog, type IngredientFormState } from '@/src/hooks/useIngredientCatalog';
import { useInlineIngredientForm } from '@/src/hooks/productsCatalog/useInlineIngredientForm';
import { useProductActions } from '@/src/hooks/productsCatalog/useProductActions';
import { useProductModals } from '@/src/hooks/productsCatalog/useProductModals';
import { useProductRecipeEditor } from '@/src/hooks/productsCatalog/useProductRecipeEditor';
import { useProductsCatalogPersistence } from '@/src/hooks/productsCatalog/useProductsCatalogPersistence';
import { useProductsDerived } from '@/src/hooks/productsCatalog/useProductsDerived';
import type { ProductFormState, RecipeDraftRow, UseProductsCatalogOptions } from '@/src/types/productsCatalog';
import { getTodayISODate } from '@/src/utils/ledger';
import { formatProductQtyText } from '@/src/utils/productsCatalogHelpers';

export { formatProductQtyText };
export type { IngredientFormState, ProductFormState, RecipeDraftRow };

export function useProductsCatalog(opts: UseProductsCatalogOptions) {
  const { products, categories, customUnits, ingredients, ingredientPriceHistory, recipeItems, kitItems } = opts;
  const todayIso = getTodayISODate();
  const [viewTab, setViewTab] = useState<'products' | 'ingredients'>('products');
  const [formError, setFormError] = useState<string | null>(null);
  const [recipeActionError, setRecipeActionError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const clearPersistedRef = useRef<() => void>(() => {});
  const onClearPersisted = useCallback(() => clearPersistedRef.current(), []);
  const inlineResetRef = useRef<() => void>(() => {});

  const ingCatalog = useIngredientCatalog({
    todayIso, ingredients, ingredientPriceHistory, recipeItems,
    onLoadIngredientHistory: opts.onLoadIngredientHistory, onCreateIngredient: opts.onCreateIngredient,
    onUpdateIngredient: opts.onUpdateIngredient, onDeleteIngredient: opts.onDeleteIngredient, onClearPersisted,
  });
  const modals = useProductModals({
    products, recipeItems, setActionError,
    onResetInlineAndErrors: () => { inlineResetRef.current(); setRecipeActionError(null); setFormError(null); },
  });
  const inlineIng = useInlineIngredientForm({
    todayIso, onCreateIngredient: opts.onCreateIngredient,
    setForm: modals.setForm, setRecipeRows: modals.setRecipeRows, setRecipeActionError,
  });
  inlineResetRef.current = () => { inlineIng.setShowInlineIngForm(false); inlineIng.setInlineIngError(null); };

  const derived = useProductsDerived({
    products, categories, customUnits, recipeItems, kitItems,
    form: modals.form, recipeRows: modals.recipeRows, ingredientsById: ingCatalog.ingredientsById,
  });
  const recipeEditor = useProductRecipeEditor({
    ingredients, ingredientsById: ingCatalog.ingredientsById, customUnits,
    form: modals.form, setForm: modals.setForm, recipeRows: modals.recipeRows, setRecipeRows: modals.setRecipeRows,
    liveRecipeSummary: derived.liveRecipeSummary, setRecipeActionError,
  });

  const { clearPersisted } = useProductsCatalogPersistence(
    {
      viewTab, modalOpen: modals.modalOpen, editingProduct: modals.editingProduct,
      duplicatingProduct: modals.duplicatingProduct, convertingFromKit: modals.convertingFromKit,
      kitModalOpen: modals.kitModalOpen, editingKit: modals.editingKit, duplicatingKit: modals.duplicatingKit,
      form: modals.form, recipeRows: modals.recipeRows, showInlineIngForm: inlineIng.showInlineIngForm,
      inlineIngForm: inlineIng.inlineIngForm, ingModalOpen: ingCatalog.ingModalOpen,
      editingIngredient: ingCatalog.editingIngredient, ingForm: ingCatalog.ingForm,
      forceLogHistory: ingCatalog.forceLogHistory, purchaseModalOpen: ingCatalog.purchaseModalOpen,
      historyIngredientId: ingCatalog.historyIngredientId, quickHistoryFormOpen: ingCatalog.quickHistoryFormOpen,
      quickHistoryPriceText: ingCatalog.quickHistoryPriceText, quickHistoryQtyText: ingCatalog.quickHistoryQtyText,
      quickHistoryDate: ingCatalog.quickHistoryDate, quickHistoryNotes: ingCatalog.quickHistoryNotes,
    },
    {
      setViewTab, setModalOpen: modals.setModalOpen, setEditingProduct: modals.setEditingProduct,
      setDuplicatingProduct: modals.setDuplicatingProduct, setConvertingFromKit: modals.setConvertingFromKit,
      setKitModalOpen: modals.setKitModalOpen, setEditingKit: modals.setEditingKit, setDuplicatingKit: modals.setDuplicatingKit,
      setForm: modals.setForm, setRecipeRows: modals.setRecipeRows, setShowInlineIngForm: inlineIng.setShowInlineIngForm,
      setInlineIngForm: inlineIng.setInlineIngForm, setIngModalOpen: ingCatalog.setIngModalOpen,
      setEditingIngredient: ingCatalog.setEditingIngredient, setIngForm: ingCatalog.setIngForm,
      setForceLogHistory: ingCatalog.setForceLogHistory, setPurchaseModalOpen: ingCatalog.setPurchaseModalOpen,
      setHistoryIngredientId: ingCatalog.setHistoryIngredientId, setQuickHistoryFormOpen: ingCatalog.setQuickHistoryFormOpen,
      setQuickHistoryPriceText: ingCatalog.setQuickHistoryPriceText, setQuickHistoryQtyText: ingCatalog.setQuickHistoryQtyText,
      setQuickHistoryDate: ingCatalog.setQuickHistoryDate, setQuickHistoryNotes: ingCatalog.setQuickHistoryNotes,
    }
  );
  clearPersistedRef.current = clearPersisted;

  const actions = useProductActions({
    form: modals.form, recipeRows: modals.recipeRows, editingProduct: modals.editingProduct,
    ingredientsById: ingCatalog.ingredientsById, onSaveProductWithRecipe: opts.onSaveProductWithRecipe,
    onToggleActive: opts.onToggleActive, onToggleShowInSales: opts.onToggleShowInSales,
    onDeleteProduct: opts.onDeleteProduct, onClearPersisted: clearPersisted,
    setModalOpen: modals.setModalOpen, setFormError, setActionError, setConfirmDeleteId,
  });

  return {
    viewTab, setViewTab, formError, recipeActionError, setRecipeActionError,
    confirmDeleteId, setConfirmDeleteId, actionError, setActionError,
    ...modals, ...inlineIng, ...derived, ...recipeEditor, ...actions, ...ingCatalog,
  };
}
