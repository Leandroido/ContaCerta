/**
 * Seção de itens vendidos, cadastro inline de produto e edição de quantidades/preços no modal de venda.
 */
import React from 'react';
import { PackagePlus, Plus, Trash2 } from 'lucide-react';
import { SaleInlineProductForm } from '@/src/components/SaleInlineProductForm';
import type { CustomUnit, CustomUnitInput, Product, ProductCategory, ProductCategoryInput } from '@/src/types/ledger';
import type { SaleDraftRow } from '@/src/types/saleModalForm';
import { calculateLineSubtotalCents, formatBRL, parseBRLToCents } from '@/src/utils/ledger';

interface SaleItemsSectionProps {
  canCreateProduct: boolean;
  showNewProductForm: boolean;
  setShowNewProductForm: (v: boolean) => void;
  openNewProductForm: () => void;
  newProductNameRef: React.RefObject<HTMLInputElement | null>;
  newProductName: string;
  setNewProductName: (v: string) => void;
  newProductUnit: string;
  setNewProductUnit: (v: string) => void;
  newProductPriceText: string;
  setNewProductPriceText: (v: string) => void;
  newProductCategory: string;
  setNewProductCategory: (v: string) => void;
  newProductSku: string;
  setNewProductSku: (v: string) => void;
  productUnitOptions: Array<{ value: string; label: string }>;
  categoryOptions: string[];
  onCreateCategory?: (input: ProductCategoryInput) => Promise<ProductCategory>;
  onCreateCustomUnit?: (input: CustomUnitInput) => Promise<CustomUnit>;
  newProductError: string | null;
  savingNewProduct: boolean;
  handleSaveNewProduct: () => Promise<void>;
  rows: SaleDraftRow[];
  mergedProducts: Product[];
  selectableProducts: Product[];
  addRow: () => void;
  removeRow: (key: string) => void;
  handleSelectProduct: (key: string, nextProductId: string) => void;
  updateRowField: (key: string, field: 'quantityText' | 'unitPriceText', value: string) => void;
}

export function SaleItemsSection(p: SaleItemsSectionProps) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-sm font-medium text-slate-700">Itens vendidos *</label>
        <div className="flex items-center gap-2 sm:gap-4">
          {p.canCreateProduct && !p.showNewProductForm && (
            <button type="button" onClick={p.openNewProductForm} className="inline-flex items-center gap-1.5 min-h-[36px] px-2 text-xs font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg">
              <PackagePlus className="w-3.5 h-3.5" />
              Novo produto
            </button>
          )}
          <button type="button" onClick={p.addRow} disabled={p.selectableProducts.length === 0} className="inline-flex items-center gap-1.5 min-h-[36px] px-2 text-xs font-medium text-slate-900 hover:bg-slate-100 rounded-lg disabled:opacity-40">
            <Plus className="w-3.5 h-3.5" />
            Adicionar item
          </button>
        </div>
      </div>

      {p.showNewProductForm && (
        <SaleInlineProductForm
          nameInputRef={p.newProductNameRef} name={p.newProductName} onNameChange={p.setNewProductName}
          unit={p.newProductUnit} onUnitChange={p.setNewProductUnit}
          priceText={p.newProductPriceText} onPriceTextChange={p.setNewProductPriceText}
          category={p.newProductCategory} onCategoryChange={p.setNewProductCategory}
          sku={p.newProductSku} onSkuChange={p.setNewProductSku}
          productUnitOptions={p.productUnitOptions} categoryOptions={p.categoryOptions}
          onCreateCategory={p.onCreateCategory} onCreateCustomUnit={p.onCreateCustomUnit}
          error={p.newProductError} saving={p.savingNewProduct}
          onCancel={() => p.setShowNewProductForm(false)} onSave={p.handleSaveNewProduct}
        />
      )}

      {p.selectableProducts.length === 0 ? (
        <div className="border border-dashed border-slate-300 rounded-lg p-4 text-xs text-slate-600 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span>Nenhum produto disponível para venda. Cadastre um produto acima ou habilite a exibição na página Produtos.</span>
          {p.canCreateProduct && !p.showNewProductForm && (
            <button type="button" onClick={p.openNewProductForm} className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg shrink-0">
              <PackagePlus className="w-4 h-4" />
              Cadastrar produto
            </button>
          )}
        </div>
      ) : (
        <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
          {p.rows.map((row) => {
            const product = p.mergedProducts.find((item) => item.id === row.productId);
            const qty = Number(row.quantityText.replace(',', '.')) || 0;
            const unitPriceCents = parseBRLToCents(row.unitPriceText) ?? 0;
            const subtotal = calculateLineSubtotalCents(qty, unitPriceCents);
            const rowHasInSelectable = p.selectableProducts.some((item) => item.id === row.productId);

            return (
              <div key={row.key} className="p-3 grid grid-cols-12 gap-2.5 sm:gap-3 items-end">
                <div className="col-span-12 sm:col-span-5">
                  <label className="block text-xs text-slate-500 mb-1">Produto</label>
                  <select value={row.productId} onChange={(e) => p.handleSelectProduct(row.key, e.target.value)} className="w-full px-2.5 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900">
                    {!row.productId && <option value="">Selecione um produto...</option>}
                    {!rowHasInSelectable && row.productId && (
                      <option value={row.productId}>{product?.name ?? row.fallbackName ?? 'Produto anterior'} ({product?.unit ?? row.fallbackUnit ?? 'un'})</option>
                    )}
                    {p.selectableProducts.map((item) => (
                      <option key={item.id} value={item.id}>{`${item.name} (${item.unit})`}</option>
                    ))}
                  </select>
                </div>
                <div className="col-span-4 sm:col-span-2">
                  <label className="block text-xs text-slate-500 mb-1 truncate">Qtd ({product?.unit || row.fallbackUnit || 'un'})</label>
                  <input type="text" inputMode="decimal" value={row.quantityText} onChange={(e) => p.updateRowField(row.key, 'quantityText', e.target.value)} className="w-full px-2.5 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900" />
                </div>
                <div className="col-span-4 sm:col-span-2">
                  <label className="block text-xs text-slate-500 mb-1">Unit. (R$)</label>
                  <input type="text" inputMode="decimal" value={row.unitPriceText} onChange={(e) => p.updateRowField(row.key, 'unitPriceText', e.target.value)} className="w-full px-2.5 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900" />
                </div>
                <div className="col-span-3 sm:col-span-2 text-right">
                  <span className="block text-xs text-slate-500 mb-1">Subtotal</span>
                  <span className="inline-block py-2.5 sm:py-2 text-xs sm:text-sm font-mono tabular-nums font-medium text-slate-900">{formatBRL(subtotal)}</span>
                </div>
                <div className="col-span-1 flex justify-end">
                  <button type="button" onClick={() => p.removeRow(row.key)} disabled={p.rows.length <= 1} aria-label="Remover item" className="min-h-[44px] min-w-[40px] flex items-center justify-center text-slate-400 hover:text-red-700 rounded-lg disabled:opacity-30">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
