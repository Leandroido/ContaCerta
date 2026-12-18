/**
 * Gerencia o subformulário inline de cadastro rápido de produto dentro do modal de venda.
 */
import { useEffect, useRef, useState } from 'react';
import type { Product, ProductInput } from '@/src/types/ledger';
import { parseBRLToCents } from '@/src/utils/ledger';
import { buildSyntheticProduct } from '@/src/utils/saleModalDrafts';

export function useSaleInlineProduct(opts: {
  onCreateProduct?: (input: ProductInput) => Promise<string>;
  onProductCreated: (product: Product) => void;
  onSuccessMessage: (msg: string) => void;
}) {
  const [showNewProductForm, setShowNewProductForm] = useState(false);
  const [newProductName, setNewProductName] = useState('');
  const [newProductUnit, setNewProductUnit] = useState('un');
  const [newProductPriceText, setNewProductPriceText] = useState('');
  const [newProductCategory, setNewProductCategory] = useState('Geral');
  const [newProductSku, setNewProductSku] = useState('');
  const [newProductError, setNewProductError] = useState<string | null>(null);
  const [savingNewProduct, setSavingNewProduct] = useState(false);
  const newProductNameRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!showNewProductForm) return;
    const frame = requestAnimationFrame(() => newProductNameRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [showNewProductForm]);

  function openNewProductForm() {
    setNewProductName('');
    setNewProductUnit('un');
    setNewProductPriceText('');
    setNewProductCategory('Geral');
    setNewProductSku('');
    setNewProductError(null);
    setShowNewProductForm(true);
  }

  async function handleSaveNewProduct() {
    if (!opts.onCreateProduct) return;
    setNewProductError(null);

    const parsedCents = parseBRLToCents(newProductPriceText);
    if (parsedCents === null) {
      setNewProductError('Informe um preço válido (ex.: 29,90 ou 0,00).');
      return;
    }

    const payload: ProductInput = {
      name: newProductName.trim(),
      sku: newProductSku.trim(),
      category: newProductCategory.trim() || 'Geral',
      unit: newProductUnit || 'un',
      unitPriceCents: parsedCents,
      active: true,
      showInSales: true,
    };

    setSavingNewProduct(true);
    try {
      const newId = await opts.onCreateProduct(payload);
      const syntheticProduct = buildSyntheticProduct(newId, payload);
      opts.onProductCreated(syntheticProduct);
      setShowNewProductForm(false);
      opts.onSuccessMessage(`Produto "${payload.name}" cadastrado e adicionado aos itens da venda.`);
    } catch (err) {
      setNewProductError(err instanceof Error ? err.message : 'Erro ao cadastrar produto.');
    } finally {
      setSavingNewProduct(false);
    }
  }

  return {
    showNewProductForm,
    setShowNewProductForm,
    newProductName,
    setNewProductName,
    newProductUnit,
    setNewProductUnit,
    newProductPriceText,
    setNewProductPriceText,
    newProductCategory,
    setNewProductCategory,
    newProductSku,
    setNewProductSku,
    newProductError,
    savingNewProduct,
    newProductNameRef,
    openNewProductForm,
    handleSaveNewProduct,
  };
}
