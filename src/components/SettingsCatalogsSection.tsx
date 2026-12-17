import React from 'react';
import { Sparkles } from 'lucide-react';
import { SettingsCategoriesTab } from '@/src/components/settings/SettingsCategoriesTab';
import { SettingsUnitsTab } from '@/src/components/settings/SettingsUnitsTab';
import { SettingsPaymentMethodsTab } from '@/src/components/settings/SettingsPaymentMethodsTab';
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

interface SettingsCatalogsSectionProps {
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
  catalogTab: 'categories' | 'units' | 'paymentMethods';
  setCatalogTab: (tab: 'categories' | 'units' | 'paymentMethods') => void;
  catalogFeedback: { type: 'success' | 'error'; text: string } | null;
  setCatalogFeedback: (feedback: { type: 'success' | 'error'; text: string } | null) => void;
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

/**
 * Seção de cadastros auxiliares no banco da empresa (categorias, unidades com equivalência e formas de pagamento).
 * Orquestra as abas modulares em conformidade com os princípios de SRP e manutenibilidade.
 */
export function SettingsCatalogsSection({
  canEditCatalogs,
  canInitializeDefaults,
  canCreateCategory,
  canCreateUnit,
  canCreatePaymentMethod,
  categories,
  customUnits,
  paymentMethods,
  products,
  ingredients,
  recipeItems,
  payments,
  catalogTab,
  setCatalogTab,
  catalogFeedback,
  setCatalogFeedback,
  initializingCatalogs,
  onImportDefaultCatalogs,
  newCategoryName,
  setNewCategoryName,
  savingCategory,
  editingCategoryId,
  setEditingCategoryId,
  editCategoryName,
  setEditCategoryName,
  confirmDeleteCategoryId,
  setConfirmDeleteCategoryId,
  onCreateCategorySubmit,
  onSaveCategoryEdit,
  onDeleteCategoryConfirm,
  newUnitCode,
  setNewUnitCode,
  newUnitLabel,
  setNewUnitLabel,
  newUnitConvQty,
  setNewUnitConvQty,
  newUnitConvBase,
  setNewUnitConvBase,
  createConversionOptions,
  editConversionOptions,
  savingUnit,
  editingUnitId,
  setEditingUnitId,
  editUnitCode,
  setEditUnitCode,
  editUnitLabel,
  setEditUnitLabel,
  editUnitConvQty,
  setEditUnitConvQty,
  editUnitConvBase,
  setEditUnitConvBase,
  confirmDeleteUnitId,
  setConfirmDeleteUnitId,
  onCreateUnitSubmit,
  onSaveUnitEdit,
  onDeleteUnitConfirm,
  newPmLabel,
  setNewPmLabel,
  newPmCode,
  setNewPmCode,
  newPmActive,
  setNewPmActive,
  savingPm,
  editingPmId,
  setEditingPmId,
  editPmLabel,
  setEditPmLabel,
  editPmCode,
  setEditPmCode,
  editPmActive,
  setEditPmActive,
  confirmDeletePmId,
  setConfirmDeletePmId,
  onCreatePmSubmit,
  onSavePmEdit,
  onDeletePmConfirm,
}: SettingsCatalogsSectionProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-slate-900">Cadastros Auxiliares no Banco de Dados</h2>
          <p className="text-xs text-slate-500">
            Edite ou exclua categorias de produtos, unidades de medida com equivalência e formas de pagamento direto no banco da empresa.
          </p>
        </div>
        {canEditCatalogs && canInitializeDefaults && (
          <button
            type="button"
            disabled={initializingCatalogs}
            onClick={() => void onImportDefaultCatalogs()}
            className="min-h-[40px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60 shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            {initializingCatalogs ? 'Importando...' : 'Importar padrões para o banco'}
          </button>
        )}
      </div>

      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto self-start w-full sm:w-auto">
        <button
          type="button"
          onClick={() => {
            setCatalogFeedback(null);
            setCatalogTab('categories');
          }}
          className={`flex-1 sm:flex-none min-h-[38px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            catalogTab === 'categories' ? 'bg-white text-slate-900' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Categorias ({categories.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setCatalogFeedback(null);
            setCatalogTab('units');
          }}
          className={`flex-1 sm:flex-none min-h-[38px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            catalogTab === 'units' ? 'bg-white text-slate-900' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Unidades ({customUnits.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setCatalogFeedback(null);
            setCatalogTab('paymentMethods');
          }}
          className={`flex-1 sm:flex-none min-h-[38px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            catalogTab === 'paymentMethods'
              ? 'bg-white text-slate-900'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Formas de Pagamento ({paymentMethods.length})
        </button>
      </div>

      {catalogFeedback && (
        <div
          className={`p-3 text-xs rounded-lg border ${
            catalogFeedback.type === 'error'
              ? 'text-red-800 bg-red-50 border-red-200'
              : 'text-emerald-800 bg-emerald-50 border-emerald-200'
          }`}
        >
          {catalogFeedback.text}
        </div>
      )}

      {catalogTab === 'categories' && (
        <SettingsCategoriesTab
          canEditCatalogs={canEditCatalogs}
          canCreateCategory={canCreateCategory}
          categories={categories}
          products={products}
          newCategoryName={newCategoryName}
          setNewCategoryName={setNewCategoryName}
          savingCategory={savingCategory}
          editingCategoryId={editingCategoryId}
          setEditingCategoryId={setEditingCategoryId}
          editCategoryName={editCategoryName}
          setEditCategoryName={setEditCategoryName}
          confirmDeleteCategoryId={confirmDeleteCategoryId}
          setConfirmDeleteCategoryId={setConfirmDeleteCategoryId}
          onCreateCategorySubmit={onCreateCategorySubmit}
          onSaveCategoryEdit={onSaveCategoryEdit}
          onDeleteCategoryConfirm={onDeleteCategoryConfirm}
          setCatalogFeedback={setCatalogFeedback}
        />
      )}

      {catalogTab === 'units' && (
        <SettingsUnitsTab
          canEditCatalogs={canEditCatalogs}
          canCreateUnit={canCreateUnit}
          customUnits={customUnits}
          products={products}
          ingredients={ingredients}
          recipeItems={recipeItems}
          newUnitCode={newUnitCode}
          setNewUnitCode={setNewUnitCode}
          newUnitLabel={newUnitLabel}
          setNewUnitLabel={setNewUnitLabel}
          newUnitConvQty={newUnitConvQty}
          setNewUnitConvQty={setNewUnitConvQty}
          newUnitConvBase={newUnitConvBase}
          setNewUnitConvBase={setNewUnitConvBase}
          createConversionOptions={createConversionOptions}
          editConversionOptions={editConversionOptions}
          savingUnit={savingUnit}
          editingUnitId={editingUnitId}
          setEditingUnitId={setEditingUnitId}
          editUnitCode={editUnitCode}
          setEditUnitCode={setEditUnitCode}
          editUnitLabel={editUnitLabel}
          setEditUnitLabel={setEditUnitLabel}
          editUnitConvQty={editUnitConvQty}
          setEditUnitConvQty={setEditUnitConvQty}
          editUnitConvBase={editUnitConvBase}
          setEditUnitConvBase={setEditUnitConvBase}
          confirmDeleteUnitId={confirmDeleteUnitId}
          setConfirmDeleteUnitId={setConfirmDeleteUnitId}
          onCreateUnitSubmit={onCreateUnitSubmit}
          onSaveUnitEdit={onSaveUnitEdit}
          onDeleteUnitConfirm={onDeleteUnitConfirm}
          setCatalogFeedback={setCatalogFeedback}
        />
      )}

      {catalogTab === 'paymentMethods' && (
        <SettingsPaymentMethodsTab
          canEditCatalogs={canEditCatalogs}
          canCreatePaymentMethod={canCreatePaymentMethod}
          paymentMethods={paymentMethods}
          payments={payments}
          newPmLabel={newPmLabel}
          setNewPmLabel={setNewPmLabel}
          newPmCode={newPmCode}
          setNewPmCode={setNewPmCode}
          newPmActive={newPmActive}
          setNewPmActive={setNewPmActive}
          savingPm={savingPm}
          editingPmId={editingPmId}
          setEditingPmId={setEditingPmId}
          editPmLabel={editPmLabel}
          setEditPmLabel={setEditPmLabel}
          editPmCode={editPmCode}
          setEditPmCode={setEditPmCode}
          editPmActive={editPmActive}
          setEditPmActive={setEditPmActive}
          confirmDeletePmId={confirmDeletePmId}
          setConfirmDeletePmId={setConfirmDeletePmId}
          onCreatePmSubmit={onCreatePmSubmit}
          onSavePmEdit={onSavePmEdit}
          onDeletePmConfirm={onDeletePmConfirm}
          setCatalogFeedback={setCatalogFeedback}
        />
      )}
    </div>
  );
}
