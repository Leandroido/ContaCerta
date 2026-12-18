import { IngredientsListTab } from '@/src/components/products/IngredientsListTab';
import { ProductsGridTab } from '@/src/components/products/ProductsGridTab';
import { ProductsPageHeader } from '@/src/components/products/ProductsPageHeader';
import { ProductsPageModals } from '@/src/components/products/ProductsPageModals';
import { useProductsCatalog } from '@/src/hooks/useProductsCatalog';
import type { ProductsPageProps } from '@/src/types/productsPage';

/**
 * Página de gestão do catálogo de Produtos, Kits, Receitas (Fichas Técnicas) e Ingredientes.
 */
export function ProductsPage({
  loading,
  canEdit,
  products,
  categories = [],
  customUnits,
  ingredients,
  ingredientPriceHistory,
  recipeItems,
  kitItems,
  loadingPriceHistory = false,
  onLoadIngredientHistory,
  onSaveProductWithRecipe,
  onSaveProductWithKit,
  onToggleActive,
  onToggleShowInSales,
  onDeleteProduct,
  onCreateCategory,
  onCreateCustomUnit,
  onCreateIngredient,
  onUpdateIngredient,
  onDeleteIngredient,
  onRegisterIngredientsPurchase,
}: ProductsPageProps) {
  const catalog = useProductsCatalog({
    products,
    categories,
    customUnits,
    ingredients,
    ingredientPriceHistory,
    recipeItems,
    kitItems,
    onLoadIngredientHistory,
    onSaveProductWithRecipe,
    onToggleActive,
    onToggleShowInSales,
    onDeleteProduct,
    onCreateIngredient,
    onUpdateIngredient,
    onDeleteIngredient,
  });

  return (
    <div className="flex flex-col gap-6">
      <ProductsPageHeader
        canEdit={canEdit}
        viewTab={catalog.viewTab}
        onChangeViewTab={catalog.setViewTab}
        productsCount={products.length}
        ingredientsCount={ingredients.length}
        onOpenPurchaseModal={() => {
          catalog.setPurchaseSuccessMessage(null);
          catalog.setPurchaseModalOpen(true);
        }}
        onOpenCreateIngredient={catalog.openCreateIngredientModal}
        onOpenCreateKit={catalog.openCreateKitModal}
        onOpenCreateProduct={catalog.openCreateProductModal}
      />

      {catalog.viewTab === 'products' ? (
        <ProductsGridTab
          loading={loading}
          canEdit={canEdit}
          totalProductsCount={products.length}
          filteredProducts={catalog.filteredProducts}
          search={catalog.search}
          setSearch={catalog.setSearch}
          categoryFilter={catalog.categoryFilter}
          setCategoryFilter={catalog.setCategoryFilter}
          categoryOptions={catalog.categoryOptions}
          statusFilter={catalog.statusFilter}
          setStatusFilter={catalog.setStatusFilter}
          actionError={catalog.actionError}
          setActionError={catalog.setActionError}
          confirmDeleteId={catalog.confirmDeleteId}
          setConfirmDeleteId={catalog.setConfirmDeleteId}
          recipeItemsByProductId={catalog.recipeItemsByProductId}
          kitItemsByKitId={catalog.kitItemsByKitId}
          productsById={catalog.productsById}
          ingredientsById={catalog.ingredientsById}
          onOpenCreateProduct={catalog.openCreateProductModal}
          onOpenDuplicateProduct={catalog.openDuplicateProductModal}
          onOpenEditProduct={catalog.openEditProductModal}
          onToggleActive={catalog.handleToggleActive}
          onToggleShowInSales={catalog.handleToggleShowInSales}
          onDeleteProduct={catalog.handleDeleteProduct}
        />
      ) : (
        <IngredientsListTab
          loading={loading}
          canEdit={canEdit}
          totalIngredientsCount={ingredients.length}
          filteredIngredients={catalog.filteredIngredients}
          ingSearch={catalog.ingSearch}
          setIngSearch={catalog.setIngSearch}
          purchaseSuccessMessage={catalog.purchaseSuccessMessage}
          setPurchaseSuccessMessage={catalog.setPurchaseSuccessMessage}
          ingActionError={catalog.ingActionError}
          setIngActionError={catalog.setIngActionError}
          confirmDeleteIngId={catalog.confirmDeleteIngId}
          setConfirmDeleteIngId={catalog.setConfirmDeleteIngId}
          recipeCountByIngredientId={catalog.recipeCountByIngredientId}
          historyByIngredientId={catalog.historyByIngredientId}
          onOpenCreateIngredient={catalog.openCreateIngredientModal}
          onOpenEditIngredient={catalog.openEditIngredientModal}
          onOpenHistoryModal={catalog.openHistoryModal}
          onDeleteIngredient={catalog.handleDeleteIngredient}
        />
      )}

      <ProductsPageModals
        canEdit={canEdit}
        loadingPriceHistory={loadingPriceHistory}
        catalog={catalog}
        products={products}
        categories={categories}
        customUnits={customUnits}
        ingredients={ingredients}
        recipeItems={recipeItems}
        kitItems={kitItems}
        onCreateCategory={onCreateCategory}
        onCreateCustomUnit={onCreateCustomUnit}
        onCreateIngredient={onCreateIngredient}
        onRegisterIngredientsPurchase={onRegisterIngredientsPurchase}
        onSaveProductWithKit={onSaveProductWithKit}
      />
    </div>
  );
}
