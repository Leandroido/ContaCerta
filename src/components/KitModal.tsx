import { Layers } from 'lucide-react';
import { FormModalShell } from '@/src/components/FormModalShell';
import { KitBasicFieldsSection } from '@/src/components/kits/KitBasicFieldsSection';
import { KitComponentsSection } from '@/src/components/kits/KitComponentsSection';
import { KitExtraIngredientsSection } from '@/src/components/kits/KitExtraIngredientsSection';
import { KitModalFooter } from '@/src/components/kits/KitModalFooter';
import { KitPricingSummarySection } from '@/src/components/kits/KitPricingSummarySection';
import { useKitModalForm } from '@/src/hooks/useKitModalForm';
import type {
  CustomUnit, CustomUnitInput, Ingredient, IngredientInput, KitItem, KitItemInput,
  KitPricingMode, MeasureUnit, Product, ProductCategory, ProductCategoryInput,
  RecipeItem, RecipeItemInput,
} from '@/src/types/ledger';

export interface ConvertKitToProductDraft {
  kit: Product;
  name: string;
  sku: string;
  category: string;
  unit: string;
  priceText: string;
  active: boolean;
  showInSales: boolean;
  ingredientItems: Array<{ ingredientId: string; quantityText: string; unit: MeasureUnit }>;
}

interface KitModalProps {
  open: boolean;
  onClose: () => void;
  products: Product[];
  categories?: ProductCategory[];
  customUnits: CustomUnit[];
  ingredients: Ingredient[];
  recipeItems: RecipeItem[];
  kitItems: KitItem[];
  editingKit: Product | null;
  duplicateFromKit?: Product | null;
  onCreateCategory?: (input: ProductCategoryInput) => Promise<ProductCategory>;
  onCreateCustomUnit?: (input: CustomUnitInput) => Promise<CustomUnit>;
  onCreateIngredient?: (input: IngredientInput) => Promise<string>;
  onConvertToProduct?: (draft: ConvertKitToProductDraft) => void;
  onSaveKit: (opts: {
    productId?: string; name: string; sku: string; category: string; unit: string;
    unitPriceCents: number; active: boolean; showInSales: boolean;
    pricingMode: KitPricingMode; items: KitItemInput[]; ingredientItems?: RecipeItemInput[];
  }) => Promise<string>;
}

/** Modal de criação e edição de kits de produtos e ingredientes extras. */
export function KitModal(props: KitModalProps) {
  if (!props.open) return null;
  return <KitModalContent {...props} />;
}

function KitModalContent(props: KitModalProps) {
  const form = useKitModalForm(props);
  const { editingKit, onConvertToProduct } = props;
  const titleText = form.isConvertingProduct
    ? 'Converter Produto em Kit'
    : editingKit
      ? 'Editar Kit de Produtos'
      : form.isDuplicatingKit
        ? 'Duplicar Kit de Produtos'
        : 'Novo Kit de Produtos';
  const subtitle = form.isConvertingProduct
    ? 'Selecione os produtos ou kits que formarão este kit e mantenha ou ajuste eventuais ingredientes adicionais.'
    : 'Agrupe produtos ou outros kits, adicione ingredientes extras opcionais e calcule o custo somando ou pela média.';

  const handleConvert = () => {
    if (!editingKit || !onConvertToProduct) return;
    onConvertToProduct({
      kit: editingKit,
      name: form.name.trim() || editingKit.name,
      sku: form.sku.trim(),
      category: form.category.trim() || editingKit.category || 'Geral',
      unit: form.unit || editingKit.unit || 'un',
      priceText: form.priceText,
      active: form.active,
      showInSales: form.showInSales,
      ingredientItems: form.ingredientRows
        .filter((r) => Boolean(r.ingredientId))
        .map((r) => ({ ingredientId: r.ingredientId, quantityText: r.quantityText, unit: r.unit })),
    });
  };

  return (
    <FormModalShell
      title={<span className="flex items-center gap-2"><Layers className="w-5 h-5 text-slate-700 shrink-0" /><span>{titleText}</span></span>}
      subtitle={subtitle}
      maxWidthClassName="max-w-2xl"
      onCancel={form.handleClose}
      cancelDisabled={form.submitting || form.savingInlineIng}
    >
      {form.formError && (
        <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">{form.formError}</div>
      )}

      <form onSubmit={form.handleSubmit} className="space-y-5">
        <KitBasicFieldsSection
          name={form.name} setName={form.setName} priceText={form.priceText} setPriceText={form.setPriceText}
          sku={form.sku} setSku={form.setSku} category={form.category} setCategory={form.setCategory}
          categoryOptions={form.categoryOptions} onCreateCategory={props.onCreateCategory}
          unit={form.unit} setUnit={form.setUnit} unitOptions={form.unitOptions} onCreateCustomUnit={props.onCreateCustomUnit}
        />
        <KitComponentsSection
          products={props.products} kitItems={props.kitItems} editingKit={editingKit}
          productQuery={form.productQuery} setProductQuery={form.setProductQuery}
          availableProducts={form.availableProducts} selectedProductIds={form.selectedProductIds}
          rows={form.rows} setRows={form.setRows} productsById={form.productsById}
          onAddComponentProduct={form.addComponentProduct} onRemoveRow={form.removeRow}
        />
        <KitExtraIngredientsSection
          ingredients={props.ingredients} ingredientsById={form.ingredientsById} customUnits={props.customUnits}
          measureUnitOptions={form.measureUnitOptions} ingredientRows={form.ingredientRows} setIngredientRows={form.setIngredientRows}
          showInlineIngForm={form.showInlineIngForm} setShowInlineIngForm={form.setShowInlineIngForm}
          inlineIngForm={form.inlineIngForm} setInlineIngForm={form.setInlineIngForm}
          inlineIngError={form.inlineIngError} setInlineIngError={form.setInlineIngError}
          savingInlineIng={form.savingInlineIng} canCreateIngredient={Boolean(props.onCreateIngredient)}
          onCreateCustomUnit={props.onCreateCustomUnit} onAddIngredientRow={() => form.addIngredientRow()}
          onRemoveIngredientRow={form.removeIngredientRow} onChangeKitIngredient={form.handleChangeKitIngredient}
          onSaveInlineIngredient={form.handleSaveInlineIngredient}
        />
        <KitPricingSummarySection
          pricingMode={form.pricingMode} setPricingMode={form.setPricingMode} liveSummary={form.liveSummary}
          parsedSellingPriceCents={form.parsedSellingPriceCents} liveProfitCents={form.liveProfitCents}
          rowsCount={form.rows.length} extraIngredientsCount={form.ingredientRows.length}
          onCopySumPriceToSelling={form.setPriceText}
        />
        <div className="space-y-1">
          <label className="min-h-[40px] flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
            <input type="checkbox" checked={form.active} onChange={(e) => form.setActive(e.target.checked)} className="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900" />
            Kit ativo no catálogo
          </label>
          <label className="min-h-[40px] flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
            <input type="checkbox" checked={form.showInSales} onChange={(e) => form.setShowInSales(e.target.checked)} className="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900" />
            Exibir no campo produto em Nova Venda
          </label>
        </div>
        <KitModalFooter
          canConvertToProduct={Boolean(editingKit?.isKit && onConvertToProduct)}
          onConvertToProduct={handleConvert} submitting={form.submitting}
          isConvertingProduct={form.isConvertingProduct} isEditingKit={Boolean(editingKit)}
        />
      </form>
    </FormModalShell>
  );
}
