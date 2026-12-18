/**
 * Persiste e restaura o estado dos modais e rascunhos da página de Produtos via `usePersistOnHide`.
 */
import { useCallback, useMemo } from 'react';
import { usePersistOnHide } from '@/src/hooks/usePersistOnHide';
import type { IngredientFormState } from '@/src/hooks/useIngredientCatalog';
import type { Ingredient, Product } from '@/src/types/ledger';
import type { ProductFormState, ProductsCatalogPersistedState, RecipeDraftRow } from '@/src/types/productsCatalog';

interface CatalogPersistenceSetters {
  setViewTab: (v: 'products' | 'ingredients') => void;
  setModalOpen: (v: boolean) => void;
  setEditingProduct: (v: Product | null) => void;
  setDuplicatingProduct: (v: boolean) => void;
  setConvertingFromKit: (v: boolean) => void;
  setKitModalOpen: (v: boolean) => void;
  setEditingKit: (v: Product | null) => void;
  setDuplicatingKit: (v: Product | null) => void;
  setForm: (v: ProductFormState) => void;
  setRecipeRows: (v: RecipeDraftRow[]) => void;
  setShowInlineIngForm: (v: boolean) => void;
  setInlineIngForm: (v: IngredientFormState) => void;
  setIngModalOpen: (v: boolean) => void;
  setEditingIngredient: (v: Ingredient | null) => void;
  setIngForm: (v: IngredientFormState) => void;
  setForceLogHistory: (v: boolean) => void;
  setPurchaseModalOpen: (v: boolean) => void;
  setHistoryIngredientId: (v: string | null) => void;
  setQuickHistoryFormOpen: (v: boolean) => void;
  setQuickHistoryPriceText: (v: string) => void;
  setQuickHistoryQtyText: (v: string) => void;
  setQuickHistoryDate: (v: string) => void;
  setQuickHistoryNotes: (v: string) => void;
}

export function useProductsCatalogPersistence(
  state: ProductsCatalogPersistedState,
  setters: CatalogPersistenceSetters
) {
  const persisted = useMemo(() => state, [
    state.viewTab, state.modalOpen, state.editingProduct, state.duplicatingProduct,
    state.convertingFromKit, state.kitModalOpen, state.editingKit, state.duplicatingKit,
    state.form, state.recipeRows, state.showInlineIngForm, state.inlineIngForm,
    state.ingModalOpen, state.editingIngredient, state.ingForm, state.forceLogHistory,
    state.purchaseModalOpen, state.historyIngredientId, state.quickHistoryFormOpen,
    state.quickHistoryPriceText, state.quickHistoryQtyText, state.quickHistoryDate,
    state.quickHistoryNotes,
  ]);

  const restore = useCallback((saved: ProductsCatalogPersistedState) => {
    if (!saved || typeof saved !== 'object') return;
    if (saved.viewTab === 'products' || saved.viewTab === 'ingredients') setters.setViewTab(saved.viewTab);
    if (typeof saved.modalOpen === 'boolean') setters.setModalOpen(saved.modalOpen);
    if (saved.editingProduct !== undefined) setters.setEditingProduct(saved.editingProduct);
    if (typeof saved.duplicatingProduct === 'boolean') setters.setDuplicatingProduct(saved.duplicatingProduct);
    if (typeof saved.convertingFromKit === 'boolean') setters.setConvertingFromKit(saved.convertingFromKit);
    if (typeof saved.kitModalOpen === 'boolean') setters.setKitModalOpen(saved.kitModalOpen);
    if (saved.editingKit !== undefined) setters.setEditingKit(saved.editingKit);
    if (saved.duplicatingKit !== undefined) setters.setDuplicatingKit(saved.duplicatingKit);
    if (saved.form && typeof saved.form === 'object') setters.setForm(saved.form);
    if (Array.isArray(saved.recipeRows)) setters.setRecipeRows(saved.recipeRows);
    if (typeof saved.showInlineIngForm === 'boolean') setters.setShowInlineIngForm(saved.showInlineIngForm);
    if (saved.inlineIngForm && typeof saved.inlineIngForm === 'object') setters.setInlineIngForm(saved.inlineIngForm);
    if (typeof saved.ingModalOpen === 'boolean') setters.setIngModalOpen(saved.ingModalOpen);
    if (saved.editingIngredient !== undefined) setters.setEditingIngredient(saved.editingIngredient);
    if (saved.ingForm && typeof saved.ingForm === 'object') setters.setIngForm(saved.ingForm);
    if (typeof saved.forceLogHistory === 'boolean') setters.setForceLogHistory(saved.forceLogHistory);
    if (typeof saved.purchaseModalOpen === 'boolean') setters.setPurchaseModalOpen(saved.purchaseModalOpen);
    if (saved.historyIngredientId !== undefined) setters.setHistoryIngredientId(saved.historyIngredientId);
    if (typeof saved.quickHistoryFormOpen === 'boolean') setters.setQuickHistoryFormOpen(saved.quickHistoryFormOpen);
    if (typeof saved.quickHistoryPriceText === 'string') setters.setQuickHistoryPriceText(saved.quickHistoryPriceText);
    if (typeof saved.quickHistoryQtyText === 'string') setters.setQuickHistoryQtyText(saved.quickHistoryQtyText);
    if (typeof saved.quickHistoryDate === 'string') setters.setQuickHistoryDate(saved.quickHistoryDate);
    if (typeof saved.quickHistoryNotes === 'string') setters.setQuickHistoryNotes(saved.quickHistoryNotes);
  }, []);

  return usePersistOnHide('contacerta:catalog:products', persisted, restore);
}
