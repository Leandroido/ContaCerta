import React from 'react';
import type { KitIngredientDraftRow } from '@/src/hooks/useKitModalForm';
import type { CustomUnit, CustomUnitInput, Ingredient, MeasureUnit } from '@/src/types/ledger';

/** Estado do formulário rápido para criação inline de ingrediente no modal de kit. */
export interface InlineIngredientFormState {
  name: string;
  unit: MeasureUnit;
  packageQuantityText: string;
  packagePriceText: string;
  notes: string;
  recordedDate: string;
}

/** Propriedades da seção de ingredientes adicionais de um kit. */
export interface KitExtraIngredientsSectionProps {
  ingredients: Ingredient[];
  ingredientsById: Map<string, Ingredient>;
  customUnits: CustomUnit[];
  measureUnitOptions: Array<{ value: string; label: string; shortLabel?: string }>;
  ingredientRows: KitIngredientDraftRow[];
  setIngredientRows: React.Dispatch<React.SetStateAction<KitIngredientDraftRow[]>>;
  showInlineIngForm: boolean;
  setShowInlineIngForm: React.Dispatch<React.SetStateAction<boolean>>;
  inlineIngForm: InlineIngredientFormState;
  setInlineIngForm: React.Dispatch<React.SetStateAction<InlineIngredientFormState>>;
  inlineIngError: string | null;
  setInlineIngError: React.Dispatch<React.SetStateAction<string | null>>;
  savingInlineIng: boolean;
  canCreateIngredient: boolean;
  onCreateCustomUnit?: (input: CustomUnitInput) => Promise<CustomUnit>;
  onAddIngredientRow: () => void;
  onRemoveIngredientRow: (key: string) => void;
  onChangeKitIngredient: (key: string, nextIngredientId: string) => void;
  onSaveInlineIngredient: () => Promise<void>;
}
