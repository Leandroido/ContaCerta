import { useCallback, useState } from 'react';
import { centsToInputString, parseBRLToCents, parsePositiveQuantity } from '@/src/utils/ledger';
import { formatPurchaseQtyText, type PurchaseDraftRow } from '@/src/utils/ingredients/purchaseDraftHelpers';
import type { IngredientInput, MeasureUnit } from '@/src/types/ledger';

/** Estado persistível do formulário inline de cadastro de ingrediente na tela de compra. */
export interface InlineIngredientPersistedState {
  showNewIng: boolean;
  newIngName: string;
  newIngQtyText: string;
  newIngUnit: MeasureUnit;
  newIngPriceText: string;
}

interface UseInlineIngredientDraftOptions {
  initialOpen: boolean;
  purchaseDate: string;
  todayIso: string;
  supplierOrNotes: string;
  onCreateIngredient: (input: IngredientInput) => Promise<string>;
  onCreatedRow: (row: PurchaseDraftRow) => void;
}

/**
 * Gerencia o estado e o envio do cadastro rápido de ingrediente dentro da compra múltipla.
 */
export function useInlineIngredientDraft({
  initialOpen,
  purchaseDate,
  todayIso,
  supplierOrNotes,
  onCreateIngredient,
  onCreatedRow,
}: UseInlineIngredientDraftOptions) {
  const [showNewIng, setShowNewIng] = useState<boolean>(initialOpen);
  const [newIngName, setNewIngName] = useState('');
  const [newIngQtyText, setNewIngQtyText] = useState('1');
  const [newIngUnit, setNewIngUnit] = useState<MeasureUnit>('kg');
  const [newIngPriceText, setNewIngPriceText] = useState('');
  const [newIngError, setNewIngError] = useState<string | null>(null);
  const [savingNewIng, setSavingNewIng] = useState(false);

  const restoreInlineState = useCallback((saved: Partial<InlineIngredientPersistedState>) => {
    if (typeof saved.showNewIng === 'boolean') setShowNewIng(saved.showNewIng);
    if (typeof saved.newIngName === 'string') setNewIngName(saved.newIngName);
    if (typeof saved.newIngQtyText === 'string') setNewIngQtyText(saved.newIngQtyText);
    if (typeof saved.newIngUnit === 'string') setNewIngUnit(saved.newIngUnit);
    if (typeof saved.newIngPriceText === 'string') setNewIngPriceText(saved.newIngPriceText);
  }, []);

  async function handleSaveInlineIngredient() {
    setNewIngError(null);
    const qty = parsePositiveQuantity(newIngQtyText);
    if (qty === null) {
      setNewIngError('Informe uma quantidade válida (maior que zero).');
      return;
    }
    const priceCents = parseBRLToCents(newIngPriceText);
    if (priceCents === null) {
      setNewIngError('Informe o valor pago válido (ex.: 18,90).');
      return;
    }

    setSavingNewIng(true);
    try {
      const createdId = await onCreateIngredient({
        name: newIngName,
        unit: newIngUnit,
        packageQuantity: qty,
        packagePriceCents: priceCents,
        notes: supplierOrNotes.trim() ? `Compra — ${supplierOrNotes.trim()}` : '',
        recordedDate: purchaseDate || todayIso,
      });
      onCreatedRow({
        key: `buy-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        ingredientId: createdId,
        quantityText: formatPurchaseQtyText(qty),
        unit: newIngUnit,
        priceText: centsToInputString(priceCents),
        notes: '',
      });
      setNewIngName('');
      setNewIngQtyText('1');
      setNewIngPriceText('');
      setShowNewIng(false);
    } catch (err) {
      setNewIngError(err instanceof Error ? err.message : 'Erro ao cadastrar ingrediente.');
    } finally {
      setSavingNewIng(false);
    }
  }

  return {
    showNewIng,
    setShowNewIng,
    newIngName,
    setNewIngName,
    newIngQtyText,
    setNewIngQtyText,
    newIngUnit,
    setNewIngUnit,
    newIngPriceText,
    setNewIngPriceText,
    newIngError,
    setNewIngError,
    savingNewIng,
    restoreInlineState,
    handleSaveInlineIngredient,
  };
}
