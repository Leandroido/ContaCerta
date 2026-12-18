import { CategorySelectWithCreate } from '@/src/components/CategorySelectWithCreate';
import { UnitSelectWithCreate } from '@/src/components/UnitSelectWithCreate';
import { BLUEPRINT_LIMITS } from '@/src/utils/ledger';
import type {
  CustomUnit, CustomUnitInput, ProductCategory, ProductCategoryInput, UnitOption,
} from '@/src/types/ledger';

interface KitBasicFieldsSectionProps {
  name: string;
  setName: (value: string) => void;
  priceText: string;
  setPriceText: (value: string) => void;
  sku: string;
  setSku: (value: string) => void;
  category: string;
  setCategory: (value: string) => void;
  categoryOptions: string[];
  onCreateCategory?: (input: ProductCategoryInput) => Promise<ProductCategory>;
  unit: string;
  setUnit: (value: string) => void;
  unitOptions: UnitOption[];
  onCreateCustomUnit?: (input: CustomUnitInput) => Promise<CustomUnit>;
}

/**
 * Campos básicos de identificação e precificação do kit (nome, preço, SKU, categoria e unidade).
 */
export function KitBasicFieldsSection({
  name, setName, priceText, setPriceText, sku, setSku,
  category, setCategory, categoryOptions, onCreateCategory,
  unit, setUnit, unitOptions, onCreateCustomUnit,
}: KitBasicFieldsSectionProps) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-7">
          <label className="block text-sm font-medium text-slate-700 mb-1">Nome do kit *</label>
          <input
            type="text"
            required
            maxLength={BLUEPRINT_LIMITS.PRODUCT_NAME_MAX}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex.: Kit Café Especial + Azeite"
            className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
        <div className="sm:col-span-5">
          <label className="block text-sm font-medium text-slate-700 mb-1">Preço de venda (R$) *</label>
          <input
            type="text"
            inputMode="decimal"
            required
            value={priceText}
            onChange={(e) => setPriceText(e.target.value)}
            placeholder="Ex.: 89,90 ou 0,00"
            className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Código / SKU</label>
          <input
            type="text"
            maxLength={BLUEPRINT_LIMITS.PRODUCT_SKU_MAX}
            value={sku}
            onChange={(e) => setSku(e.target.value)}
            placeholder="Ex.: KIT-01"
            className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Categoria *</label>
          <CategorySelectWithCreate
            value={category}
            onChange={setCategory}
            categories={categoryOptions}
            onCreateCategory={onCreateCategory}
            placeholder="Kits"
            ariaLabel="Categoria do kit"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Unidade *</label>
          <UnitSelectWithCreate
            value={unit}
            onChange={setUnit}
            options={unitOptions}
            onCreateUnit={onCreateCustomUnit}
            ariaLabel="Unidade do kit"
          />
        </div>
      </div>
    </div>
  );
}
