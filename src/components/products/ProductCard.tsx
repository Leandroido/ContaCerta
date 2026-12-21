import { useMemo } from 'react';
import { ProductCardDetails } from '@/src/components/products/ProductCardDetails';
import { ProductCardFooter } from '@/src/components/products/ProductCardFooter';
import { formatBRL } from '@/src/utils/ledger';
import { buildProductCardSummary } from '@/src/utils/productCardSummary';
import type { Ingredient, KitItem, Product, RecipeItem } from '@/src/types/ledger';

interface ProductCardProps {
  product: Product;
  canEdit: boolean;
  isConfirmingDelete: boolean;
  setConfirmDeleteId: (id: string | null) => void;
  productRecipes: RecipeItem[];
  productKitLines: KitItem[];
  productsById: Map<string, Product>;
  ingredientsById: Map<string, Ingredient>;
  onOpenDuplicateProduct: (product: Product) => void;
  onOpenEditProduct: (product: Product) => void;
  onToggleActive: (product: Product) => Promise<void>;
  onToggleShowInSales: (product: Product) => Promise<void>;
  onDeleteProduct: (productId: string) => Promise<void>;
}

/**
 * Cartão responsivo de produto ou kit na grade de catálogo.
 */
export function ProductCard({
  product, canEdit, isConfirmingDelete, setConfirmDeleteId,
  productRecipes, productKitLines, productsById, ingredientsById,
  onOpenDuplicateProduct, onOpenEditProduct, onToggleActive,
  onToggleShowInSales, onDeleteProduct,
}: ProductCardProps) {
  const summary = useMemo(
    () =>
      buildProductCardSummary({
        product, productRecipes, productKitLines, productsById, ingredientsById,
      }),
    [product, productRecipes, productKitLines, productsById, ingredientsById]
  );

  return (
    <article className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors min-w-0">
      <div className="space-y-3 min-w-0">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <h3 className="font-semibold text-base text-slate-900 break-words leading-snug">{product.name}</h3>
            <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              {product.sku && <span className="font-mono text-slate-700">Código: {product.sku}</span>}
              <span>Categoria: {product.category}</span>
              <span>Unidade: {product.unit}</span>
            </div>
          </div>
          <div className="text-right shrink-0">
            <span className="text-base sm:text-lg font-mono tabular-nums font-bold text-slate-900">
              {formatBRL(product.unitPriceCents)}
            </span>
            <span className="block text-[11px] text-slate-500">por {product.unit}</span>
          </div>
        </div>

        <ProductCardDetails
          product={product}
          summary={summary}
          recipesCount={productRecipes.length}
          kitLinesCount={productKitLines.length}
        />
      </div>

      <ProductCardFooter
        product={product}
        canEdit={canEdit}
        isConfirmingDelete={isConfirmingDelete}
        setConfirmDeleteId={setConfirmDeleteId}
        onToggleActive={onToggleActive}
        onToggleShowInSales={onToggleShowInSales}
        onOpenDuplicateProduct={onOpenDuplicateProduct}
        onOpenEditProduct={onOpenEditProduct}
        onDeleteProduct={onDeleteProduct}
      />
    </article>
  );
}
