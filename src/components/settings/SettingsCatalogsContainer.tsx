import { SettingsCatalogsSection } from '@/src/components/SettingsCatalogsSection';
import type { useSettingsManager } from '@/src/hooks/useSettingsManager';
import type {
  CustomUnit,
  Ingredient,
  Payment,
  Product,
  ProductCategory,
  RecipeItem,
  WorkspacePaymentMethod,
} from '@/src/types/ledger';

interface SettingsCatalogsContainerProps {
  settings: ReturnType<typeof useSettingsManager>;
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
}

/**
 * Conecta o estado de `useSettingsManager` à seção de cadastros auxiliares.
 */
export function SettingsCatalogsContainer({
  settings,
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
}: SettingsCatalogsContainerProps) {
  return (
    <SettingsCatalogsSection
      canEditCatalogs={settings.canEditCatalogs}
      canInitializeDefaults={canInitializeDefaults}
      canCreateCategory={canCreateCategory}
      canCreateUnit={canCreateUnit}
      canCreatePaymentMethod={canCreatePaymentMethod}
      categories={categories}
      customUnits={customUnits}
      paymentMethods={paymentMethods}
      products={products}
      ingredients={ingredients}
      recipeItems={recipeItems}
      payments={payments}
      catalogTab={settings.catalogTab}
      setCatalogTab={settings.setCatalogTab}
      catalogFeedback={settings.catalogFeedback}
      setCatalogFeedback={settings.setCatalogFeedback}
      initializingCatalogs={settings.initializingCatalogs}
      onImportDefaultCatalogs={settings.handleImportDefaultCatalogs}
      newCategoryName={settings.newCategoryName}
      setNewCategoryName={settings.setNewCategoryName}
      savingCategory={settings.savingCategory}
      editingCategoryId={settings.editingCategoryId}
      setEditingCategoryId={settings.setEditingCategoryId}
      editCategoryName={settings.editCategoryName}
      setEditCategoryName={settings.setEditCategoryName}
      confirmDeleteCategoryId={settings.confirmDeleteCategoryId}
      setConfirmDeleteCategoryId={settings.setConfirmDeleteCategoryId}
      onCreateCategorySubmit={settings.handleCreateCategorySubmit}
      onSaveCategoryEdit={settings.handleSaveCategoryEdit}
      onDeleteCategoryConfirm={settings.handleDeleteCategoryConfirm}
      newUnitCode={settings.newUnitCode}
      setNewUnitCode={settings.setNewUnitCode}
      newUnitLabel={settings.newUnitLabel}
      setNewUnitLabel={settings.setNewUnitLabel}
      newUnitConvQty={settings.newUnitConvQty}
      setNewUnitConvQty={settings.setNewUnitConvQty}
      newUnitConvBase={settings.newUnitConvBase}
      setNewUnitConvBase={settings.setNewUnitConvBase}
      createConversionOptions={settings.createConversionOptions}
      editConversionOptions={settings.editConversionOptions}
      savingUnit={settings.savingUnit}
      editingUnitId={settings.editingUnitId}
      setEditingUnitId={settings.setEditingUnitId}
      editUnitCode={settings.editUnitCode}
      setEditUnitCode={settings.setEditUnitCode}
      editUnitLabel={settings.editUnitLabel}
      setEditUnitLabel={settings.setEditUnitLabel}
      editUnitConvQty={settings.editUnitConvQty}
      setEditUnitConvQty={settings.setEditUnitConvQty}
      editUnitConvBase={settings.editUnitConvBase}
      setEditUnitConvBase={settings.setEditUnitConvBase}
      confirmDeleteUnitId={settings.confirmDeleteUnitId}
      setConfirmDeleteUnitId={settings.setConfirmDeleteUnitId}
      onCreateUnitSubmit={settings.handleCreateUnitSubmit}
      onSaveUnitEdit={settings.handleSaveUnitEdit}
      onDeleteUnitConfirm={settings.handleDeleteUnitConfirm}
      newPmLabel={settings.newPmLabel}
      setNewPmLabel={settings.setNewPmLabel}
      newPmCode={settings.newPmCode}
      setNewPmCode={settings.setNewPmCode}
      newPmActive={settings.newPmActive}
      setNewPmActive={settings.setNewPmActive}
      savingPm={settings.savingPm}
      editingPmId={settings.editingPmId}
      setEditingPmId={settings.setEditingPmId}
      editPmLabel={settings.editPmLabel}
      setEditPmLabel={settings.setEditPmLabel}
      editPmCode={settings.editPmCode}
      setEditPmCode={settings.setEditPmCode}
      editPmActive={settings.editPmActive}
      setEditPmActive={settings.setEditPmActive}
      confirmDeletePmId={settings.confirmDeletePmId}
      setConfirmDeletePmId={settings.setConfirmDeletePmId}
      onCreatePmSubmit={settings.handleCreatePmSubmit}
      onSavePmEdit={settings.handleSavePmEdit}
      onDeletePmConfirm={settings.handleDeletePmConfirm}
    />
  );
}
