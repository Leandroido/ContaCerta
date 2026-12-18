/**
 * Seção de dados básicos do produto (nome, SKU, categoria, unidade e preço de venda).
 */
import type React from 'react';
import { CategorySelectWithCreate } from '@/src/components/CategorySelectWithCreate';
import { UnitSelectWithCreate } from '@/src/components/UnitSelectWithCreate';
import type { ProductFormState } from '@/src/hooks/useProductsCatalog';
import type {
  CustomUnit,
  CustomUnitInput,
  ProductCategory,
  ProductCategoryInput,
  UnitOption,
} from '@/src/types/ledger';
import { BLUEPRINT_LIMITS } from '@/src/utils/ledger';

interface ProductBasicFieldsSectionProps {
  form: ProductFormState;
  setForm: React.Dispatch<React.SetStateAction<ProductFormState>>;
  categoryOptions: string[];
  productUnitOptions: UnitOption[];
  onCreateCategory?: (input: ProductCategoryInput) => Promise<ProductCategory>;
  onCreateCustomUnit?: (input: CustomUnitInput) => Promise<CustomUnit>;
}

/**
 * Campos principais de identificação e precificação do formulário de produto.
 */
export function ProductBasicFieldsSection({
  form,
  setForm,
  categoryOptions,
  productUnitOptions,
  onCreateCategory,
  onCreateCustomUnit,
}: ProductBasicFieldsSectionProps) {
  return (
    <>
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">Nome do produto *</label>
        <input
          type="text"
          required
          maxLength={BLUEPRINT_LIMITS.PRODUCT_NAME_MAX}
          value={form.name}
          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          placeholder="Ex.: Bolo de Chocolate 1kg"
          className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Código / SKU</label>
          <input
            type="text"
            maxLength={BLUEPRINT_LIMITS.PRODUCT_SKU_MAX}
            value={form.sku}
            onChange={(e) => setForm((f) => ({ ...f, sku: e.target.value }))}
            placeholder="Ex.: BOL-01"
            className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Categoria *</label>
          <CategorySelectWithCreate
            value={form.category}
            onChange={(nextCategory) => setForm((f) => ({ ...f, category: nextCategory }))}
            categories={categoryOptions}
            onCreateCategory={onCreateCategory}
            placeholder="Ex.: Confeitaria"
            ariaLabel="Categoria do produto"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Unidade de venda *</label>
          <UnitSelectWithCreate
            value={form.unit}
            onChange={(nextUnit) => setForm((f) => ({ ...f, unit: nextUnit }))}
            options={productUnitOptions}
            onCreateUnit={onCreateCustomUnit}
            ariaLabel="Unidade de venda"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Preço de venda (R$) *</label>
          <input
            type="text"
            inputMode="decimal"
            required
            value={form.priceText}
            onChange={(e) => setForm((f) => ({ ...f, priceText: e.target.value }))}
            placeholder="Ex.: 48,00 ou 0,00"
            className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
      </div>
    </>
  );
}
