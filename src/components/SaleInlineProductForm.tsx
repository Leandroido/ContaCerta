import React from 'react';
import { CategorySelectWithCreate } from '@/src/components/CategorySelectWithCreate';
import { UnitSelectWithCreate } from '@/src/components/UnitSelectWithCreate';
import { BLUEPRINT_LIMITS } from '@/src/utils/ledger';
import type {
  CustomUnit,
  CustomUnitInput,
  ProductCategory,
  ProductCategoryInput,
  UnitOption,
} from '@/src/types/ledger';

interface SaleInlineProductFormProps {
  nameInputRef: React.RefObject<HTMLInputElement | null>;
  name: string;
  onNameChange: (value: string) => void;
  unit: string;
  onUnitChange: (value: string) => void;
  priceText: string;
  onPriceTextChange: (value: string) => void;
  category: string;
  onCategoryChange: (value: string) => void;
  sku: string;
  onSkuChange: (value: string) => void;
  productUnitOptions: UnitOption[];
  categoryOptions: string[];
  onCreateCategory?: (input: ProductCategoryInput) => Promise<ProductCategory>;
  onCreateCustomUnit?: (input: CustomUnitInput) => Promise<CustomUnit>;
  error: string | null;
  saving: boolean;
  onCancel: () => void;
  onSave: () => Promise<void>;
}

/**
 * Formulário inline para cadastrar um novo produto diretamente dentro do modal de venda.
 */
export function SaleInlineProductForm({
  nameInputRef,
  name,
  onNameChange,
  unit,
  onUnitChange,
  priceText,
  onPriceTextChange,
  category,
  onCategoryChange,
  sku,
  onSkuChange,
  productUnitOptions,
  categoryOptions,
  onCreateCategory,
  onCreateCustomUnit,
  error,
  saving,
  onCancel,
  onSave,
}: SaleInlineProductFormProps) {
  return (
    <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 sm:p-4 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-slate-900">Cadastrar novo produto</span>
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[36px] px-2 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          Cancelar
        </button>
      </div>

      {error && (
        <div className="p-2.5 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-5">
          <label className="block text-xs font-medium text-slate-700 mb-1">Nome do produto *</label>
          <input
            ref={nameInputRef}
            type="text"
            maxLength={BLUEPRINT_LIMITS.PRODUCT_NAME_MAX}
            value={name}
            onChange={(e) => onNameChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void onSave();
              }
            }}
            placeholder="Ex.: Café Torrado 500g"
            className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
        <div className="sm:col-span-4">
          <label className="block text-xs font-medium text-slate-700 mb-1">Unidade *</label>
          <UnitSelectWithCreate
            value={unit}
            onChange={onUnitChange}
            options={productUnitOptions}
            onCreateUnit={onCreateCustomUnit}
            ariaLabel="Unidade do novo produto"
          />
        </div>
        <div className="sm:col-span-3">
          <label className="block text-xs font-medium text-slate-700 mb-1">Preço padrão (R$) *</label>
          <input
            type="text"
            inputMode="decimal"
            value={priceText}
            onChange={(e) => onPriceTextChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void onSave();
              }
            }}
            placeholder="Ex.: 19,90 ou 0,00"
            className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
        <div className="sm:col-span-4">
          <label className="block text-xs font-medium text-slate-700 mb-1">Categoria</label>
          <CategorySelectWithCreate
            value={category}
            onChange={onCategoryChange}
            categories={categoryOptions}
            onCreateCategory={onCreateCategory}
            placeholder="Geral"
            required={false}
            ariaLabel="Categoria do novo produto"
          />
        </div>
        <div className="sm:col-span-4">
          <label className="block text-xs font-medium text-slate-700 mb-1">Código / SKU</label>
          <input
            type="text"
            maxLength={BLUEPRINT_LIMITS.PRODUCT_SKU_MAX}
            value={sku}
            onChange={(e) => onSkuChange(e.target.value)}
            placeholder="Opcional"
            className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
        <div className="sm:col-span-4 flex items-end justify-end">
          <button
            type="button"
            disabled={saving}
            onClick={() => void onSave()}
            className="w-full min-h-[44px] px-3.5 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            {saving ? 'Salvando...' : 'Salvar Produto'}
          </button>
        </div>
      </div>
    </div>
  );
}
