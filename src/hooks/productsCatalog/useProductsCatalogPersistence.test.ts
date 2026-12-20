import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useProductsCatalogPersistence } from '@/src/hooks/productsCatalog/useProductsCatalogPersistence';
import type { ProductsCatalogPersistedState } from '@/src/types/productsCatalog';

function createSetters() {
  return {
    setViewTab: vi.fn(),
    setModalOpen: vi.fn(),
    setEditingProduct: vi.fn(),
    setDuplicatingProduct: vi.fn(),
    setConvertingFromKit: vi.fn(),
    setKitModalOpen: vi.fn(),
    setEditingKit: vi.fn(),
    setDuplicatingKit: vi.fn(),
    setForm: vi.fn(),
    setRecipeRows: vi.fn(),
    setShowInlineIngForm: vi.fn(),
    setInlineIngForm: vi.fn(),
    setIngModalOpen: vi.fn(),
    setEditingIngredient: vi.fn(),
    setIngForm: vi.fn(),
    setForceLogHistory: vi.fn(),
    setPurchaseModalOpen: vi.fn(),
    setHistoryIngredientId: vi.fn(),
    setQuickHistoryFormOpen: vi.fn(),
    setQuickHistoryPriceText: vi.fn(),
    setQuickHistoryQtyText: vi.fn(),
    setQuickHistoryDate: vi.fn(),
    setQuickHistoryNotes: vi.fn(),
  };
}

const baseState: ProductsCatalogPersistedState = {
  viewTab: 'products',
  modalOpen: false,
  editingProduct: null,
  duplicatingProduct: false,
  convertingFromKit: false,
  kitModalOpen: false,
  editingKit: null,
  duplicatingKit: null,
  form: {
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
  },
  recipeRows: [],
  showInlineIngForm: false,
  inlineIngForm: {
    name: '',
    unit: 'kg',
    packageQuantityText: '1',
    packagePriceText: '',
    notes: '',
    recordedDate: '2026-03-01',
  },
  ingModalOpen: false,
  editingIngredient: null,
  ingForm: {
    name: '',
    unit: 'kg',
    packageQuantityText: '1',
    packagePriceText: '',
    notes: '',
    recordedDate: '2026-03-01',
  },
  forceLogHistory: false,
  purchaseModalOpen: false,
  historyIngredientId: null,
  quickHistoryFormOpen: false,
  quickHistoryPriceText: '',
  quickHistoryQtyText: '1',
  quickHistoryDate: '2026-03-01',
  quickHistoryNotes: '',
};

describe('useProductsCatalogPersistence', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('restaura todos os campos válidos persistidos em sessionStorage', () => {
    const saved: ProductsCatalogPersistedState = {
      ...baseState,
      viewTab: 'ingredients',
      modalOpen: true,
      duplicatingProduct: true,
      convertingFromKit: true,
      kitModalOpen: true,
      showInlineIngForm: true,
      ingModalOpen: true,
      forceLogHistory: true,
      purchaseModalOpen: true,
      historyIngredientId: 'ing-9',
      quickHistoryFormOpen: true,
      quickHistoryPriceText: '12,50',
      quickHistoryQtyText: '2',
      quickHistoryDate: '2026-03-10',
      quickHistoryNotes: 'Promoção',
    };
    sessionStorage.setItem('contacerta:catalog:products', JSON.stringify(saved));

    const setters = createSetters();
    renderHook(() => useProductsCatalogPersistence(baseState, setters));

    expect(setters.setViewTab).toHaveBeenCalledWith('ingredients');
    expect(setters.setModalOpen).toHaveBeenCalledWith(true);
    expect(setters.setKitModalOpen).toHaveBeenCalledWith(true);
    expect(setters.setHistoryIngredientId).toHaveBeenCalledWith('ing-9');
    expect(setters.setQuickHistoryNotes).toHaveBeenCalledWith('Promoção');
    expect(setters.setQuickHistoryPriceText).toHaveBeenCalledWith('12,50');
  });

  it('ignora payload inválido salvo em sessionStorage', () => {
    sessionStorage.setItem('contacerta:catalog:products', JSON.stringify(null));

    const setters = createSetters();
    renderHook(() => useProductsCatalogPersistence(baseState, setters));

    expect(setters.setViewTab).not.toHaveBeenCalled();
    expect(setters.setModalOpen).not.toHaveBeenCalled();
  });

  it('ignora propriedades individuais com tipo inválido ou ausentes no snapshot salvo', () => {
    sessionStorage.setItem(
      'contacerta:catalog:products',
      JSON.stringify({
        viewTab: 'other',
        modalOpen: 'yes',
        duplicatingProduct: 1,
        convertingFromKit: 0,
        kitModalOpen: 'no',
        form: 'bad',
        recipeRows: 'bad',
        showInlineIngForm: 'no',
        inlineIngForm: null,
        ingModalOpen: 'no',
        ingForm: null,
        forceLogHistory: 'no',
        purchaseModalOpen: 'no',
        quickHistoryFormOpen: 'no',
        quickHistoryPriceText: 99,
        quickHistoryQtyText: 1,
        quickHistoryDate: 2026,
        quickHistoryNotes: 0,
      })
    );

    const setters = createSetters();
    renderHook(() => useProductsCatalogPersistence(baseState, setters));

    for (const fn of Object.values(setters)) {
      expect(fn).not.toHaveBeenCalled();
    }
  });
});
