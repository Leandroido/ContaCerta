import { Layers, Plus, ShoppingBag } from 'lucide-react';
import { IngredientFormModal } from '@/src/components/IngredientFormModal';
import { IngredientHistoryModal } from '@/src/components/IngredientHistoryModal';
import { IngredientPurchaseModal } from '@/src/components/IngredientPurchaseModal';
import { KitModal } from '@/src/components/KitModal';
import { ProductFormModal } from '@/src/components/ProductFormModal';
import { IngredientsListTab } from '@/src/components/products/IngredientsListTab';
import { ProductsGridTab } from '@/src/components/products/ProductsGridTab';
import { useProductsCatalog } from '@/src/hooks/useProductsCatalog';
import type { IngredientPurchaseInput } from '@/src/utils/ingredientAnalytics';
import type {
  CustomUnit,
  CustomUnitInput,
  Ingredient,
  IngredientInput,
  IngredientPriceHistoryEntry,
  KitItem,
  KitItemInput,
  KitPricingMode,
  Product,
  ProductCategory,
  ProductCategoryInput,
  ProductInput,
  RecipeItem,
  RecipeItemInput,
} from '@/src/types/ledger';

interface ProductsPageProps {
  loading: boolean;
  canEdit: boolean;
  products: Product[];
  categories?: ProductCategory[];
  customUnits: CustomUnit[];
  ingredients: Ingredient[];
  ingredientPriceHistory: IngredientPriceHistoryEntry[];
  recipeItems: RecipeItem[];
  kitItems: KitItem[];
  loadingPriceHistory?: boolean;
  onLoadIngredientHistory?: (ingredientId: string) => Promise<void>;
  onSaveProductWithRecipe: (opts: {
    productId?: string;
    product: ProductInput;
    recipeItems: RecipeItemInput[];
    recipeYield: number;
    recipeNotes?: string;
    recipeCompleted?: boolean;
  }) => Promise<string>;
  onSaveProductWithKit: (opts: {
    productId?: string;
    name: string;
    sku: string;
    category: string;
    unit: string;
    unitPriceCents: number;
    active: boolean;
    showInSales: boolean;
    pricingMode: KitPricingMode;
    items: KitItemInput[];
    ingredientItems?: RecipeItemInput[];
  }) => Promise<string>;
  onToggleActive: (product: Product) => Promise<void>;
  onToggleShowInSales: (product: Product) => Promise<void>;
  onDeleteProduct: (productId: string) => Promise<void>;
  onCreateCategory?: (input: ProductCategoryInput) => Promise<ProductCategory>;
  onCreateCustomUnit?: (input: CustomUnitInput) => Promise<CustomUnit>;
  onCreateIngredient: (input: IngredientInput) => Promise<string>;
  onUpdateIngredient: (
    ingredientId: string,
    input: IngredientInput,
    options?: { forceLogHistory?: boolean }
  ) => Promise<void>;
  onDeleteIngredient: (ingredientId: string) => Promise<void>;
  onRegisterIngredientsPurchase: (input: IngredientPurchaseInput) => Promise<{
    updatedIngredientsCount: number;
    affectedProductsCount: number;
    totalSpentCents: number;
  }>;
}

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
      <div
        className={
          canEdit
            ? 'sticky top-0 z-30 -mx-4 px-4 sm:-mx-8 sm:px-8 -mt-2 pt-2 pb-3 bg-slate-50/95 backdrop-blur-sm border-b border-slate-200/80 flex flex-col md:flex-row md:items-end justify-between gap-3 md:gap-4'
            : 'hidden md:flex md:items-end justify-between gap-4'
        }
      >
        <div className="hidden md:block">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Produtos, Receitas e Custos</h1>
          <p className="text-sm text-slate-600 mt-1">
            Gerencie preços de venda, receitas por ingrediente e histórico de preços para cálculo automático do custo.
          </p>
        </div>

        {canEdit && (
          <div className="grid grid-cols-2 sm:flex sm:flex-row items-center gap-2 shrink-0">
            {catalog.viewTab === 'ingredients' ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    catalog.setPurchaseSuccessMessage(null);
                    catalog.setPurchaseModalOpen(true);
                  }}
                  className="w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 text-xs sm:text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors text-center leading-tight sm:whitespace-nowrap shrink-0"
                >
                  <ShoppingBag className="w-4 h-4 shrink-0" />
                  <span>Registrar Compra</span>
                </button>
                <button
                  type="button"
                  onClick={catalog.openCreateIngredientModal}
                  className="w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 text-xs sm:text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors text-center leading-tight sm:whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>Cadastrar Ingrediente</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={catalog.openCreateKitModal}
                  className="w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 text-xs sm:text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors text-center leading-tight sm:whitespace-nowrap shrink-0"
                >
                  <Layers className="w-4 h-4 shrink-0" />
                  <span>Cadastrar Kit</span>
                </button>
                <button
                  type="button"
                  onClick={catalog.openCreateProductModal}
                  className="w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 text-xs sm:text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors text-center leading-tight sm:whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>Cadastrar Produto</span>
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Sub-section Switcher */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start w-full sm:w-auto">
        <button
          type="button"
          onClick={() => catalog.setViewTab('products')}
          className={`flex-1 sm:flex-none min-h-[40px] sm:min-h-0 px-4 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
            catalog.viewTab === 'products' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Produtos ({products.length})
        </button>
        <button
          type="button"
          onClick={() => catalog.setViewTab('ingredients')}
          className={`flex-1 sm:flex-none min-h-[40px] sm:min-h-0 px-4 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
            catalog.viewTab === 'ingredients' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Ingredientes ({ingredients.length})
        </button>
      </div>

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

      <ProductFormModal
        open={catalog.modalOpen}
        onClose={() => catalog.setModalOpen(false)}
        editingProduct={catalog.editingProduct}
        duplicatingProduct={catalog.duplicatingProduct}
        convertingFromKit={catalog.convertingFromKit}
        canEdit={canEdit}
        form={catalog.form}
        setForm={catalog.setForm}
        recipeRows={catalog.recipeRows}
        setRecipeRows={catalog.setRecipeRows}
        submitting={catalog.submitting}
        formError={catalog.formError}
        recipeActionError={catalog.recipeActionError}
        setRecipeActionError={catalog.setRecipeActionError}
        showInlineIngForm={catalog.showInlineIngForm}
        setShowInlineIngForm={catalog.setShowInlineIngForm}
        inlineIngForm={catalog.inlineIngForm}
        setInlineIngForm={catalog.setInlineIngForm}
        inlineIngError={catalog.inlineIngError}
        setInlineIngError={catalog.setInlineIngError}
        savingInlineIng={catalog.savingInlineIng}
        ingredients={ingredients}
        ingredientsById={catalog.ingredientsById}
        customUnits={customUnits}
        productUnitOptions={catalog.productUnitOptions}
        measureUnitOptions={catalog.measureUnitOptions}
        categoryOptions={catalog.categoryOptions}
        liveRecipeSummary={catalog.liveRecipeSummary}
        sellingPriceCentsDraft={catalog.sellingPriceCentsDraft}
        effectiveDraftCostCents={catalog.effectiveDraftCostCents}
        onCreateCategory={onCreateCategory}
        onCreateCustomUnit={onCreateCustomUnit}
        onAddRecipeRow={() => catalog.addRecipeRow()}
        onRemoveRecipeRow={catalog.removeRecipeRow}
        onChangeRecipeIngredient={catalog.handleChangeRecipeIngredient}
        onConcludeRecipe={catalog.handleConcludeRecipe}
        onSaveInlineIngredient={catalog.handleSaveInlineIngredient}
        onConvertToKit={catalog.switchProductModalToKit}
        onSubmit={catalog.handleProductSubmit}
      />

      <IngredientFormModal
        open={catalog.ingModalOpen}
        onClose={() => catalog.setIngModalOpen(false)}
        editingIngredient={catalog.editingIngredient}
        ingForm={catalog.ingForm}
        setIngForm={catalog.setIngForm}
        forceLogHistory={catalog.forceLogHistory}
        setForceLogHistory={catalog.setForceLogHistory}
        ingSubmitting={catalog.ingSubmitting}
        ingFormError={catalog.ingFormError}
        measureUnitOptions={catalog.measureUnitOptions}
        ingPreviewQty={catalog.ingPreviewQty}
        ingPreviewPrice={catalog.ingPreviewPrice}
        onCreateCustomUnit={onCreateCustomUnit}
        onSubmit={catalog.handleIngredientSubmit}
      />

      <IngredientHistoryModal
        historyIngredient={catalog.historyIngredient}
        historyEntries={catalog.historyEntries}
        customUnits={customUnits}
        loadingPriceHistory={loadingPriceHistory}
        canEdit={canEdit}
        selectedHistoryEntryId={catalog.selectedHistoryEntryId}
        setSelectedHistoryEntryId={catalog.setSelectedHistoryEntryId}
        quickHistoryFormOpen={catalog.quickHistoryFormOpen}
        setQuickHistoryFormOpen={catalog.setQuickHistoryFormOpen}
        quickHistoryPriceText={catalog.quickHistoryPriceText}
        setQuickHistoryPriceText={catalog.setQuickHistoryPriceText}
        quickHistoryQtyText={catalog.quickHistoryQtyText}
        setQuickHistoryQtyText={catalog.setQuickHistoryQtyText}
        quickHistoryDate={catalog.quickHistoryDate}
        setQuickHistoryDate={catalog.setQuickHistoryDate}
        quickHistoryNotes={catalog.quickHistoryNotes}
        setQuickHistoryNotes={catalog.setQuickHistoryNotes}
        quickHistoryError={catalog.quickHistoryError}
        setQuickHistoryError={catalog.setQuickHistoryError}
        savingQuickHistory={catalog.savingQuickHistory}
        onClose={() => catalog.setHistoryIngredientId(null)}
        onSaveQuickHistory={catalog.handleSaveQuickHistory}
      />

      <IngredientPurchaseModal
        open={catalog.purchaseModalOpen}
        onClose={() => catalog.setPurchaseModalOpen(false)}
        ingredients={ingredients}
        customUnits={customUnits}
        recipeItems={recipeItems}
        onCreateCustomUnit={onCreateCustomUnit}
        onCreateIngredient={onCreateIngredient}
        onRegisterPurchase={onRegisterIngredientsPurchase}
        onPurchaseCompleted={(summaryMessage) => {
          catalog.setPurchaseSuccessMessage(summaryMessage);
        }}
      />

      <KitModal
        open={catalog.kitModalOpen}
        onClose={() => {
          catalog.setKitModalOpen(false);
          catalog.setDuplicatingKit(null);
        }}
        products={products}
        categories={categories}
        customUnits={customUnits}
        ingredients={ingredients}
        recipeItems={recipeItems}
        kitItems={kitItems}
        editingKit={catalog.editingKit}
        duplicateFromKit={catalog.duplicatingKit}
        onCreateCategory={onCreateCategory}
        onCreateCustomUnit={onCreateCustomUnit}
        onCreateIngredient={onCreateIngredient}
        onConvertToProduct={catalog.handleStartConvertKitToProduct}
        onSaveKit={onSaveProductWithKit}
      />
    </div>
  );
}
