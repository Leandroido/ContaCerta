/**
 * Funções puras de inicialização de rascunho e filtragem de componentes de kit.
 */
import type { InlineIngredientDraft } from '@/src/types/kitModalForm';
import type { KitItem, KitPricingMode, MeasureUnit, Product, RecipeItem } from '@/src/types/ledger';
import { buildDuplicateProductName, centsToInputString } from '@/src/utils/ledger';

/** Cria o estado inicial vazio para cadastro inline de ingrediente extra em kits. */
export function createEmptyKitInlineIngredientForm(todayIso: string): InlineIngredientDraft {
  return {
    name: '', unit: 'kg' as MeasureUnit, packageQuantityText: '1',
    packagePriceText: '', notes: '', recordedDate: todayIso,
  };
}

/** Formata quantidade numérica usando vírgula decimal para inputs de kit. */
export function formatKitQtyText(qty: number): string {
  return String(qty).replace('.', ',');
}

/** Monta valores iniciais do formulário ao criar, editar, duplicar ou converter em kit. */
export function buildKitInitialValues(opts: {
  editingKit: Product | null;
  duplicateFromKit: Product | null;
  products: Product[];
  kitItems: KitItem[];
  recipeItems: RecipeItem[];
}) {
  const sourceKit = opts.editingKit ?? opts.duplicateFromKit ?? null;
  if (!sourceKit) {
    return {
      name: '', sku: '', category: 'Kits', unit: 'kit', priceText: '',
      active: true, showInSales: true, pricingMode: 'sum' as KitPricingMode, rows: [], ingredientRows: [],
    };
  }

  const existingLines = sourceKit.isKit
    ? opts.kitItems.filter((k) => k.kitProductId === sourceKit.id)
    : [];
  const existingIngLines = opts.recipeItems.filter((r) => r.productId === sourceKit.id);

  return {
    name: opts.editingKit
      ? sourceKit.name
      : buildDuplicateProductName(sourceKit.name, opts.products.map((p) => p.name)),
    sku: sourceKit.sku,
    category: sourceKit.category || 'Kits',
    unit: sourceKit.unit || (sourceKit.isKit ? 'kit' : 'un'),
    priceText: centsToInputString(sourceKit.unitPriceCents),
    active: sourceKit.active,
    showInSales: sourceKit.showInSales !== false,
    pricingMode: sourceKit.kitPricingMode ?? 'sum',
    rows: existingLines.map((line, idx) => ({
      key: `kit-line-${line.id}-${idx}`,
      componentProductId: line.componentProductId,
      quantityText: formatKitQtyText(line.quantity),
    })),
    ingredientRows: existingIngLines.map((line, idx) => ({
      key: `kit-ing-${line.id}-${idx}`,
      ingredientId: line.ingredientId,
      quantityText: formatKitQtyText(line.quantity),
      unit: line.unit,
    })),
  };
}

/** Filtra produtos elegíveis para compor o kit buscando por nome, SKU ou categoria. */
export function filterAvailableKitProducts(
  products: Product[],
  editingKit: Product | null,
  selectedProductIds: Set<string>,
  productQuery: string
): Product[] {
  const q = productQuery.trim().toLowerCase();
  return products.filter((p) => {
    if (editingKit && p.id === editingKit.id) return false;
    if (!p.active && !selectedProductIds.has(p.id)) return false;
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q)
    );
  });
}
