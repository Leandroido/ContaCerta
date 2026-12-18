import type React from 'react';
import type {
  CustomUnit,
  Ingredient,
  Payment,
  Product,
  ProductCategory,
  RecipeItem,
  UnitOption,
  WorkspacePaymentMethod,
} from '@/src/types/ledger';

/** Abas disponíveis na seção de cadastros auxiliares da empresa. */
export type CatalogTab = 'categories' | 'units' | 'paymentMethods';

/** Mensagem temporária de sucesso ou erro exibida nos cadastros auxiliares. */
export interface CatalogFeedback {
  type: 'success' | 'error';
  text: string;
}

/** Propriedades da seção de cadastros auxiliares (categorias, unidades e formas de pagamento). */
export interface SettingsCatalogsSectionProps {
  canEditCatalogs: boolean;
  canInitializeDefaults: boolean;
  canCreateCategory: boolean;
  canCreateUnit: boolean;
  canCreatePaymentMethod: boolean;
  categories: ProductCategory[];
  customUnits: CustomUnit[];
  paymentMethods: WorkspacePaymentMethod[];
  products: Product[];
  ingredients: Ingredient[];
  recipeItems: RecipeItem[];
  payments: Payment[];
  catalogTab: CatalogTab;
  setCatalogTab: (tab: CatalogTab) => void;
  catalogFeedback: CatalogFeedback | null;
  setCatalogFeedback: (feedback: CatalogFeedback | null) => void;
  initializingCatalogs: boolean;
  onImportDefaultCatalogs: () => Promise<void>;
  newCategoryName: string;
  setNewCategoryName: (v: string) => void;
  savingCategory: boolean;
  editingCategoryId: string | null;
  setEditingCategoryId: (id: string | null) => void;
  editCategoryName: string;
  setEditCategoryName: (v: string) => void;
  confirmDeleteCategoryId: string | null;
  setConfirmDeleteCategoryId: (id: string | null) => void;
  onCreateCategorySubmit: (e: React.FormEvent) => Promise<void>;
  onSaveCategoryEdit: (id: string) => Promise<void>;
  onDeleteCategoryConfirm: (id: string) => Promise<void>;
  newUnitCode: string;
  setNewUnitCode: (v: string) => void;
  newUnitLabel: string;
  setNewUnitLabel: (v: string) => void;
  newUnitConvQty: string;
  setNewUnitConvQty: (v: string) => void;
  newUnitConvBase: string;
  setNewUnitConvBase: (v: string) => void;
  createConversionOptions: UnitOption[];
  editConversionOptions: UnitOption[];
  savingUnit: boolean;
  editingUnitId: string | null;
  setEditingUnitId: (id: string | null) => void;
  editUnitCode: string;
  setEditUnitCode: (v: string) => void;
  editUnitLabel: string;
  setEditUnitLabel: (v: string) => void;
  editUnitConvQty: string;
  setEditUnitConvQty: (v: string) => void;
  editUnitConvBase: string;
  setEditUnitConvBase: (v: string) => void;
  confirmDeleteUnitId: string | null;
  setConfirmDeleteUnitId: (id: string | null) => void;
  onCreateUnitSubmit: (e: React.FormEvent) => Promise<void>;
  onSaveUnitEdit: (id: string) => Promise<void>;
  onDeleteUnitConfirm: (id: string) => Promise<void>;
  newPmLabel: string;
  setNewPmLabel: (v: string) => void;
  newPmCode: string;
  setNewPmCode: (v: string) => void;
  newPmActive: boolean;
  setNewPmActive: (v: boolean) => void;
  savingPm: boolean;
  editingPmId: string | null;
  setEditingPmId: (id: string | null) => void;
  editPmLabel: string;
  setEditPmLabel: (v: string) => void;
  editPmCode: string;
  setEditPmCode: (v: string) => void;
  editPmActive: boolean;
  setEditPmActive: (v: boolean) => void;
  confirmDeletePmId: string | null;
  setConfirmDeletePmId: (id: string | null) => void;
  onCreatePmSubmit: (e: React.FormEvent) => Promise<void>;
  onSavePmEdit: (id: string) => Promise<void>;
  onDeletePmConfirm: (id: string) => Promise<void>;
}
