/**
 * Modal de cadastro e edição de produtos e ficha técnica (receita).
 */
import { FormModalShell } from '@/src/components/FormModalShell';
import { ProductBasicFieldsSection } from '@/src/components/productFormModal/ProductBasicFieldsSection';
import { ProductFormFooter } from '@/src/components/productFormModal/ProductFormFooter';
import { ProductRecipeSection } from '@/src/components/productFormModal/ProductRecipeSection';
import type { ProductFormModalProps } from '@/src/types/productFormModal';

export type { ProductFormModalProps } from '@/src/types/productFormModal';

/**
 * Orquestra o modal de produto conectando dados básicos, receita e ações finais.
 */
export function ProductFormModal({
  open,
  onClose,
  editingProduct,
  duplicatingProduct,
  convertingFromKit,
  canEdit,
  form,
  setForm,
  recipeRows,
  setRecipeRows,
  submitting,
  formError,
  recipeActionError,
  setRecipeActionError,
  showInlineIngForm,
  setShowInlineIngForm,
  inlineIngForm,
  setInlineIngForm,
  inlineIngError,
  setInlineIngError,
  savingInlineIng,
  ingredients,
  ingredientsById,
  customUnits,
  productUnitOptions,
  measureUnitOptions,
  categoryOptions,
  liveRecipeSummary,
  sellingPriceCentsDraft,
  effectiveDraftCostCents,
  onCreateCategory,
  onCreateCustomUnit,
  onAddRecipeRow,
  onRemoveRecipeRow,
  onChangeRecipeIngredient,
  onConcludeRecipe,
  onSaveInlineIngredient,
  onConvertToKit,
  onSubmit,
}: ProductFormModalProps) {
  if (!open) return null;

  const modalTitle = convertingFromKit
    ? 'Converter Kit em Produto'
    : editingProduct
      ? 'Editar Produto e Receita'
      : duplicatingProduct
        ? 'Duplicar Produto'
        : 'Novo Produto';

  return (
    <FormModalShell
      title={modalTitle}
      maxWidthClassName="max-w-2xl"
      onCancel={onClose}
      cancelDisabled={submitting || savingInlineIng}
    >
      {convertingFromKit && (
        <div className="p-3 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg">
          Os produtos agrupados deste kit serão removidos ao salvar, mantendo os ingredientes abaixo na receita do produto.
        </div>
      )}

      {formError && (
        <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">{formError}</div>
      )}

      <form onSubmit={onSubmit} className="space-y-4">
        <ProductBasicFieldsSection
          form={form}
          setForm={setForm}
          categoryOptions={categoryOptions}
          productUnitOptions={productUnitOptions}
          onCreateCategory={onCreateCategory}
          onCreateCustomUnit={onCreateCustomUnit}
        />

        <ProductRecipeSection
          form={form}
          setForm={setForm}
          recipeRows={recipeRows}
          setRecipeRows={setRecipeRows}
          recipeActionError={recipeActionError}
          setRecipeActionError={setRecipeActionError}
          showInlineIngForm={showInlineIngForm}
          setShowInlineIngForm={setShowInlineIngForm}
          inlineIngForm={inlineIngForm}
          setInlineIngForm={setInlineIngForm}
          inlineIngError={inlineIngError}
          setInlineIngError={setInlineIngError}
          savingInlineIng={savingInlineIng}
          ingredients={ingredients}
          ingredientsById={ingredientsById}
          customUnits={customUnits}
          measureUnitOptions={measureUnitOptions}
          liveRecipeSummary={liveRecipeSummary}
          sellingPriceCentsDraft={sellingPriceCentsDraft}
          effectiveDraftCostCents={effectiveDraftCostCents}
          onCreateCustomUnit={onCreateCustomUnit}
          onAddRecipeRow={onAddRecipeRow}
          onRemoveRecipeRow={onRemoveRecipeRow}
          onChangeRecipeIngredient={onChangeRecipeIngredient}
          onConcludeRecipe={onConcludeRecipe}
          onSaveInlineIngredient={onSaveInlineIngredient}
        />

        <ProductFormFooter
          form={form}
          setForm={setForm}
          editingProduct={editingProduct}
          convertingFromKit={convertingFromKit}
          canEdit={canEdit}
          submitting={submitting}
          onConvertToKit={onConvertToKit}
        />
      </form>
    </FormModalShell>
  );
}
