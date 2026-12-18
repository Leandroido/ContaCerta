/**
 * Gerencia abertura, preenchimento e troca entre modais de produto, receita e kit.
 */
import { useState } from 'react';
import type { ConvertKitToProductDraft } from '@/src/components/KitModal';
import type { Product, RecipeItem } from '@/src/types/ledger';
import type { ProductFormState, RecipeDraftRow } from '@/src/types/productsCatalog';
import { buildDuplicateProductName } from '@/src/utils/ledger';
import {
  buildProductFormFromKitDraft,
  buildProductFormFromProduct,
  buildRecipeRowsFromExisting,
  EMPTY_PRODUCT_FORM,
} from '@/src/utils/productsCatalogHelpers';

export function useProductModals(opts: {
  products: Product[];
  recipeItems: RecipeItem[];
  onResetInlineAndErrors: () => void;
  setActionError: (msg: string | null) => void;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [duplicatingProduct, setDuplicatingProduct] = useState(false);
  const [convertingFromKit, setConvertingFromKit] = useState(false);
  const [kitModalOpen, setKitModalOpen] = useState(false);
  const [editingKit, setEditingKit] = useState<Product | null>(null);
  const [duplicatingKit, setDuplicatingKit] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductFormState>(EMPTY_PRODUCT_FORM);
  const [recipeRows, setRecipeRows] = useState<RecipeDraftRow[]>([]);

  function openCreateProductModal() {
    setEditingProduct(null);
    setDuplicatingProduct(false);
    setConvertingFromKit(false);
    setForm(EMPTY_PRODUCT_FORM);
    setRecipeRows([]);
    opts.onResetInlineAndErrors();
    setModalOpen(true);
  }

  function openCreateKitModal() {
    opts.setActionError(null);
    setEditingKit(null);
    setDuplicatingKit(null);
    setKitModalOpen(true);
  }

  function openEditProductModal(product: Product) {
    if (product.isKit) {
      opts.setActionError(null);
      setEditingKit(product);
      setDuplicatingKit(null);
      setKitModalOpen(true);
      return;
    }
    const existingRecipe = opts.recipeItems.filter((r) => r.productId === product.id);
    setEditingProduct(product);
    setDuplicatingProduct(false);
    setConvertingFromKit(false);
    setForm(buildProductFormFromProduct(product, existingRecipe));
    setRecipeRows(buildRecipeRowsFromExisting(existingRecipe, 'rec'));
    opts.onResetInlineAndErrors();
    setModalOpen(true);
  }

  function openDuplicateProductModal(product: Product) {
    opts.setActionError(null);
    if (product.isKit) {
      setEditingKit(null);
      setDuplicatingKit(product);
      setKitModalOpen(true);
      return;
    }
    const existingRecipe = opts.recipeItems.filter((r) => r.productId === product.id);
    const copyName = buildDuplicateProductName(product.name, opts.products.map((p) => p.name));
    setEditingProduct(null);
    setDuplicatingProduct(true);
    setConvertingFromKit(false);
    setForm(buildProductFormFromProduct(product, existingRecipe, copyName));
    setRecipeRows(buildRecipeRowsFromExisting(existingRecipe, 'dup-rec'));
    opts.onResetInlineAndErrors();
    setModalOpen(true);
  }

  function handleStartConvertKitToProduct(draft: ConvertKitToProductDraft) {
    setKitModalOpen(false);
    setEditingKit(null);
    setDuplicatingKit(null);
    setEditingProduct(draft.kit);
    setDuplicatingProduct(false);
    setConvertingFromKit(true);
    setForm(buildProductFormFromKitDraft(draft));
    setRecipeRows(
      draft.ingredientItems.map((item, idx) => ({
        key: `conv-rec-${idx}-${Date.now()}`,
        ingredientId: item.ingredientId,
        quantityText: item.quantityText,
        unit: item.unit,
      }))
    );
    opts.onResetInlineAndErrors();
    setModalOpen(true);
  }

  function switchProductModalToKit(product: Product) {
    setModalOpen(false);
    setEditingKit(product);
    setDuplicatingKit(null);
    setKitModalOpen(true);
  }

  return {
    modalOpen, setModalOpen, editingProduct, setEditingProduct, duplicatingProduct, setDuplicatingProduct,
    convertingFromKit, setConvertingFromKit, kitModalOpen, setKitModalOpen, editingKit, setEditingKit,
    duplicatingKit, setDuplicatingKit, form, setForm, recipeRows, setRecipeRows,
    openCreateProductModal, openCreateKitModal, openEditProductModal,
    openDuplicateProductModal, handleStartConvertKitToProduct, switchProductModalToKit,
  };
}
