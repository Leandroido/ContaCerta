import { lazy, Suspense } from 'react';
import type { useProductsCatalog } from '@/src/hooks/useProductsCatalog';
import type { ProductsPageProps } from '@/src/types/productsPage';

const IngredientFormModal = lazy(() => import('@/src/components/IngredientFormModal').then((m) => ({ default: m.IngredientFormModal })));
const IngredientHistoryModal = lazy(() => import('@/src/components/IngredientHistoryModal').then((m) => ({ default: m.IngredientHistoryModal })));
const IngredientPurchaseModal = lazy(() => import('@/src/components/IngredientPurchaseModal').then((m) => ({ default: m.IngredientPurchaseModal })));
const KitModal = lazy(() => import('@/src/components/KitModal').then((m) => ({ default: m.KitModal })));
const ProductFormModal = lazy(() => import('@/src/components/ProductFormModal').then((m) => ({ default: m.ProductFormModal })));

interface ProductsPageModalsProps {
  canEdit: boolean;
  loadingPriceHistory: boolean;
  catalog: ReturnType<typeof useProductsCatalog>;
  products: ProductsPageProps['products'];
  categories: NonNullable<ProductsPageProps['categories']>;
  customUnits: ProductsPageProps['customUnits'];
  ingredients: ProductsPageProps['ingredients'];
  recipeItems: ProductsPageProps['recipeItems'];
  kitItems: ProductsPageProps['kitItems'];
  onCreateCategory?: ProductsPageProps['onCreateCategory'];
  onCreateCustomUnit?: ProductsPageProps['onCreateCustomUnit'];
  onCreateIngredient: ProductsPageProps['onCreateIngredient'];
  onRegisterIngredientsPurchase: ProductsPageProps['onRegisterIngredientsPurchase'];
  onSaveProductWithKit: ProductsPageProps['onSaveProductWithKit'];
}

/**
 * Agrupa todos os modais operacionais da página de Produtos, Kits e Ingredientes.
 */
export function ProductsPageModals({
  canEdit,
  loadingPriceHistory,
  catalog,
  products,
  categories,
  customUnits,
  ingredients,
  recipeItems,
  kitItems,
  onCreateCategory,
  onCreateCustomUnit,
  onCreateIngredient,
  onRegisterIngredientsPurchase,
  onSaveProductWithKit,
}: ProductsPageModalsProps) {
  return (
    <>
      {catalog.modalOpen && (
        <Suspense fallback={null}>
          <ProductFormModal
            open={catalog.modalOpen} onClose={() => catalog.setModalOpen(false)}
            editingProduct={catalog.editingProduct} duplicatingProduct={catalog.duplicatingProduct}
            convertingFromKit={catalog.convertingFromKit} canEdit={canEdit}
            form={catalog.form} setForm={catalog.setForm}
            recipeRows={catalog.recipeRows} setRecipeRows={catalog.setRecipeRows}
            submitting={catalog.submitting} formError={catalog.formError}
            recipeActionError={catalog.recipeActionError} setRecipeActionError={catalog.setRecipeActionError}
            showInlineIngForm={catalog.showInlineIngForm} setShowInlineIngForm={catalog.setShowInlineIngForm}
            inlineIngForm={catalog.inlineIngForm} setInlineIngForm={catalog.setInlineIngForm}
            inlineIngError={catalog.inlineIngError} setInlineIngError={catalog.setInlineIngError}
            savingInlineIng={catalog.savingInlineIng} ingredients={ingredients}
            ingredientsById={catalog.ingredientsById} customUnits={customUnits}
            productUnitOptions={catalog.productUnitOptions} measureUnitOptions={catalog.measureUnitOptions}
            categoryOptions={catalog.categoryOptions} liveRecipeSummary={catalog.liveRecipeSummary}
            sellingPriceCentsDraft={catalog.sellingPriceCentsDraft}
            effectiveDraftCostCents={catalog.effectiveDraftCostCents}
            onCreateCategory={onCreateCategory} onCreateCustomUnit={onCreateCustomUnit}
            onAddRecipeRow={() => catalog.addRecipeRow()} onRemoveRecipeRow={catalog.removeRecipeRow}
            onChangeRecipeIngredient={catalog.handleChangeRecipeIngredient}
            onConcludeRecipe={catalog.handleConcludeRecipe}
            onSaveInlineIngredient={catalog.handleSaveInlineIngredient}
            onConvertToKit={catalog.switchProductModalToKit} onSubmit={catalog.handleProductSubmit}
          />
        </Suspense>
      )}

      {catalog.ingModalOpen && (
        <Suspense fallback={null}>
          <IngredientFormModal
            open={catalog.ingModalOpen} onClose={() => catalog.setIngModalOpen(false)}
            editingIngredient={catalog.editingIngredient} ingForm={catalog.ingForm} setIngForm={catalog.setIngForm}
            forceLogHistory={catalog.forceLogHistory} setForceLogHistory={catalog.setForceLogHistory}
            ingSubmitting={catalog.ingSubmitting} ingFormError={catalog.ingFormError}
            measureUnitOptions={catalog.measureUnitOptions}
            ingPreviewQty={catalog.ingPreviewQty} ingPreviewPrice={catalog.ingPreviewPrice}
            onCreateCustomUnit={onCreateCustomUnit} onSubmit={catalog.handleIngredientSubmit}
          />
        </Suspense>
      )}

      {catalog.historyIngredient && (
        <Suspense fallback={null}>
          <IngredientHistoryModal
            historyIngredient={catalog.historyIngredient} historyEntries={catalog.historyEntries}
            customUnits={customUnits} loadingPriceHistory={loadingPriceHistory} canEdit={canEdit}
            selectedHistoryEntryId={catalog.selectedHistoryEntryId}
            setSelectedHistoryEntryId={catalog.setSelectedHistoryEntryId}
            quickHistoryFormOpen={catalog.quickHistoryFormOpen}
            setQuickHistoryFormOpen={catalog.setQuickHistoryFormOpen}
            quickHistoryPriceText={catalog.quickHistoryPriceText}
            setQuickHistoryPriceText={catalog.setQuickHistoryPriceText}
            quickHistoryQtyText={catalog.quickHistoryQtyText}
            setQuickHistoryQtyText={catalog.setQuickHistoryQtyText}
            quickHistoryDate={catalog.quickHistoryDate} setQuickHistoryDate={catalog.setQuickHistoryDate}
            quickHistoryNotes={catalog.quickHistoryNotes} setQuickHistoryNotes={catalog.setQuickHistoryNotes}
            quickHistoryError={catalog.quickHistoryError} setQuickHistoryError={catalog.setQuickHistoryError}
            savingQuickHistory={catalog.savingQuickHistory}
            onClose={() => catalog.setHistoryIngredientId(null)}
            onSaveQuickHistory={catalog.handleSaveQuickHistory}
          />
        </Suspense>
      )}

      {catalog.purchaseModalOpen && (
        <Suspense fallback={null}>
          <IngredientPurchaseModal
            open={catalog.purchaseModalOpen} onClose={() => catalog.setPurchaseModalOpen(false)}
            ingredients={ingredients} customUnits={customUnits} recipeItems={recipeItems}
            onCreateCustomUnit={onCreateCustomUnit} onCreateIngredient={onCreateIngredient}
            onRegisterPurchase={onRegisterIngredientsPurchase}
            onPurchaseCompleted={(summaryMessage) => catalog.setPurchaseSuccessMessage(summaryMessage)}
          />
        </Suspense>
      )}

      {catalog.kitModalOpen && (
        <Suspense fallback={null}>
          <KitModal
            open={catalog.kitModalOpen}
            onClose={() => { catalog.setKitModalOpen(false); catalog.setDuplicatingKit(null); }}
            products={products} categories={categories} customUnits={customUnits}
            ingredients={ingredients} recipeItems={recipeItems} kitItems={kitItems}
            editingKit={catalog.editingKit} duplicateFromKit={catalog.duplicatingKit}
            onCreateCategory={onCreateCategory} onCreateCustomUnit={onCreateCustomUnit}
            onCreateIngredient={onCreateIngredient}
            onConvertToProduct={catalog.handleStartConvertKitToProduct}
            onSaveKit={onSaveProductWithKit}
          />
        </Suspense>
      )}
    </>
  );
}
