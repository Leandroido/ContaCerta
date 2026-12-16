import React from 'react';
import { Pencil, Plus, Sparkles, Trash2 } from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  formatUnitConversionSummary,
  normalizeCustomUnitCode,
} from '@/src/utils/ledger';
import type {
  CustomUnit,
  Ingredient,
  Payment,
  Product,
  ProductCategory,
  RecipeItem,
  UnitOption,
  WorkspacePaymentMethod,
} from '@/src/types/ledger';

interface SettingsCatalogsSectionProps {
  canEditCatalogs: boolean;
  canInitializeDefaults: boolean;
  canCreateCategory: boolean;
  canCreateUnit: boolean;
  canCreatePaymentMethod: boolean;
  categories: ProductCategory[];
  customUnits: CustomUnit[];
  paymentMethods: WorkspacePaymentMethod[];
  products: Product[];
  ingredients: Ingredient[];
  recipeItems: RecipeItem[];
  payments: Payment[];
  catalogTab: 'categories' | 'units' | 'paymentMethods';
  setCatalogTab: (tab: 'categories' | 'units' | 'paymentMethods') => void;
  catalogFeedback: { type: 'success' | 'error'; text: string } | null;
  setCatalogFeedback: (feedback: { type: 'success' | 'error'; text: string } | null) => void;
  initializingCatalogs: boolean;
  onImportDefaultCatalogs: () => Promise<void>;
  newCategoryName: string;
  setNewCategoryName: (v: string) => void;
  savingCategory: boolean;
  editingCategoryId: string | null;
  setEditingCategoryId: (id: string | null) => void;
  editCategoryName: string;
  setEditCategoryName: (v: string) => void;
  confirmDeleteCategoryId: string | null;
  setConfirmDeleteCategoryId: (id: string | null) => void;
  onCreateCategorySubmit: (e: React.FormEvent) => Promise<void>;
  onSaveCategoryEdit: (id: string) => Promise<void>;
  onDeleteCategoryConfirm: (id: string) => Promise<void>;
  newUnitCode: string;
  setNewUnitCode: (v: string) => void;
  newUnitLabel: string;
  setNewUnitLabel: (v: string) => void;
  newUnitConvQty: string;
  setNewUnitConvQty: (v: string) => void;
  newUnitConvBase: string;
  setNewUnitConvBase: (v: string) => void;
  createConversionOptions: UnitOption[];
  editConversionOptions: UnitOption[];
  savingUnit: boolean;
  editingUnitId: string | null;
  setEditingUnitId: (id: string | null) => void;
  editUnitCode: string;
  setEditUnitCode: (v: string) => void;
  editUnitLabel: string;
  setEditUnitLabel: (v: string) => void;
  editUnitConvQty: string;
  setEditUnitConvQty: (v: string) => void;
  editUnitConvBase: string;
  setEditUnitConvBase: (v: string) => void;
  confirmDeleteUnitId: string | null;
  setConfirmDeleteUnitId: (id: string | null) => void;
  onCreateUnitSubmit: (e: React.FormEvent) => Promise<void>;
  onSaveUnitEdit: (id: string) => Promise<void>;
  onDeleteUnitConfirm: (id: string) => Promise<void>;
  newPmLabel: string;
  setNewPmLabel: (v: string) => void;
  newPmCode: string;
  setNewPmCode: (v: string) => void;
  newPmActive: boolean;
  setNewPmActive: (v: boolean) => void;
  savingPm: boolean;
  editingPmId: string | null;
  setEditingPmId: (id: string | null) => void;
  editPmLabel: string;
  setEditPmLabel: (v: string) => void;
  editPmCode: string;
  setEditPmCode: (v: string) => void;
  editPmActive: boolean;
  setEditPmActive: (v: boolean) => void;
  confirmDeletePmId: string | null;
  setConfirmDeletePmId: (id: string | null) => void;
  onCreatePmSubmit: (e: React.FormEvent) => Promise<void>;
  onSavePmEdit: (id: string) => Promise<void>;
  onDeletePmConfirm: (id: string) => Promise<void>;
}

/**
 * Seção de cadastros auxiliares no banco da empresa (categorias, unidades com equivalência e formas de pagamento).
 */
export function SettingsCatalogsSection({
  canEditCatalogs,
  canInitializeDefaults,
  canCreateCategory,
  canCreateUnit,
  canCreatePaymentMethod,
  categories,
  customUnits,
  paymentMethods,
  products,
  ingredients,
  recipeItems,
  payments,
  catalogTab,
  setCatalogTab,
  catalogFeedback,
  setCatalogFeedback,
  initializingCatalogs,
  onImportDefaultCatalogs,
  newCategoryName,
  setNewCategoryName,
  savingCategory,
  editingCategoryId,
  setEditingCategoryId,
  editCategoryName,
  setEditCategoryName,
  confirmDeleteCategoryId,
  setConfirmDeleteCategoryId,
  onCreateCategorySubmit,
  onSaveCategoryEdit,
  onDeleteCategoryConfirm,
  newUnitCode,
  setNewUnitCode,
  newUnitLabel,
  setNewUnitLabel,
  newUnitConvQty,
  setNewUnitConvQty,
  newUnitConvBase,
  setNewUnitConvBase,
  createConversionOptions,
  editConversionOptions,
  savingUnit,
  editingUnitId,
  setEditingUnitId,
  editUnitCode,
  setEditUnitCode,
  editUnitLabel,
  setEditUnitLabel,
  editUnitConvQty,
  setEditUnitConvQty,
  editUnitConvBase,
  setEditUnitConvBase,
  confirmDeleteUnitId,
  setConfirmDeleteUnitId,
  onCreateUnitSubmit,
  onSaveUnitEdit,
  onDeleteUnitConfirm,
  newPmLabel,
  setNewPmLabel,
  newPmCode,
  setNewPmCode,
  newPmActive,
  setNewPmActive,
  savingPm,
  editingPmId,
  setEditingPmId,
  editPmLabel,
  setEditPmLabel,
  editPmCode,
  setEditPmCode,
  editPmActive,
  setEditPmActive,
  confirmDeletePmId,
  setConfirmDeletePmId,
  onCreatePmSubmit,
  onSavePmEdit,
  onDeletePmConfirm,
}: SettingsCatalogsSectionProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-slate-900">Cadastros Auxiliares no Banco de Dados</h2>
          <p className="text-xs text-slate-500">
            Edite ou exclua categorias de produtos, unidades de medida com equivalência e formas de pagamento direto no banco da empresa.
          </p>
        </div>
        {canEditCatalogs && canInitializeDefaults && (
          <button
            type="button"
            disabled={initializingCatalogs}
            onClick={() => void onImportDefaultCatalogs()}
            className="min-h-[40px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60 shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            {initializingCatalogs ? 'Importando...' : 'Importar padrões para o banco'}
          </button>
        )}
      </div>

      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto self-start w-full sm:w-auto">
        <button
          type="button"
          onClick={() => {
            setCatalogFeedback(null);
            setCatalogTab('categories');
          }}
          className={`flex-1 sm:flex-none min-h-[38px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            catalogTab === 'categories' ? 'bg-white text-slate-900' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Categorias ({categories.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setCatalogFeedback(null);
            setCatalogTab('units');
          }}
          className={`flex-1 sm:flex-none min-h-[38px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            catalogTab === 'units' ? 'bg-white text-slate-900' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Unidades ({customUnits.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setCatalogFeedback(null);
            setCatalogTab('paymentMethods');
          }}
          className={`flex-1 sm:flex-none min-h-[38px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            catalogTab === 'paymentMethods'
              ? 'bg-white text-slate-900'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Formas de Pagamento ({paymentMethods.length})
        </button>
      </div>

      {catalogFeedback && (
        <div
          className={`p-3 text-xs rounded-lg border ${
            catalogFeedback.type === 'error'
              ? 'text-red-800 bg-red-50 border-red-200'
              : 'text-emerald-800 bg-emerald-50 border-emerald-200'
          }`}
        >
          {catalogFeedback.text}
        </div>
      )}

      {catalogTab === 'categories' && (
        <div className="space-y-3">
          {canEditCatalogs && canCreateCategory && (
            <form onSubmit={onCreateCategorySubmit} className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.PRODUCT_CATEGORY_MAX}
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="Nova categoria (ex.: Confeitaria, Bebidas)"
                className="flex-1 min-h-[42px] sm:min-h-0 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
              <button
                type="submit"
                disabled={savingCategory}
                className="min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-60 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" />
                Adicionar Categoria
              </button>
            </form>
          )}

          {categories.length === 0 ? (
            <div className="border border-dashed border-slate-200 rounded-lg p-4 text-xs text-slate-500 text-center">
              Nenhuma categoria salva no banco ainda. Use &quot;Importar padrões para o banco&quot; ou adicione uma acima.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
              {categories.map((cat) => {
                const usageCount = products.filter(
                  (p) => p.category.trim().toLowerCase() === cat.name.trim().toLowerCase()
                ).length;
                const isEditingThis = editingCategoryId === cat.id;
                const isDeletingThis = confirmDeleteCategoryId === cat.id;
                return (
                  <div
                    key={cat.id}
                    className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-sm"
                  >
                    {isEditingThis ? (
                      <div className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                        <input
                          type="text"
                          required
                          maxLength={BLUEPRINT_LIMITS.PRODUCT_CATEGORY_MAX}
                          value={editCategoryName}
                          onChange={(e) => setEditCategoryName(e.target.value)}
                          className="flex-1 px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
                        />
                        <div className="flex items-center gap-1.5 justify-end">
                          <button
                            type="button"
                            disabled={savingCategory}
                            onClick={() => void onSaveCategoryEdit(cat.id)}
                            className="min-h-[36px] px-3 text-xs font-medium text-white bg-slate-900 rounded-lg whitespace-nowrap"
                          >
                            Salvar
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingCategoryId(null)}
                            className="min-h-[36px] px-3 text-xs text-slate-700 bg-slate-100 rounded-lg whitespace-nowrap"
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900 truncate">{cat.name}</p>
                          <p className="text-xs text-slate-500">
                            {usageCount} {usageCount === 1 ? 'produto vinculado' : 'produtos vinculados'}
                          </p>
                        </div>
                        {canEditCatalogs && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            {isDeletingThis ? (
                              <>
                                <button
                                  type="button"
                                  disabled={savingCategory}
                                  onClick={() => void onDeleteCategoryConfirm(cat.id)}
                                  className="min-h-[36px] px-3 text-xs font-medium text-white bg-red-700 rounded-lg whitespace-nowrap"
                                >
                                  Confirmar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteCategoryId(null)}
                                  className="min-h-[36px] px-3 text-xs text-slate-700 bg-slate-100 rounded-lg whitespace-nowrap"
                                >
                                  Cancelar
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCatalogFeedback(null);
                                    setEditingCategoryId(cat.id);
                                    setEditCategoryName(cat.name);
                                  }}
                                  aria-label={`Editar categoria ${cat.name}`}
                                  className="min-h-[36px] px-2.5 inline-flex items-center gap-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
                                >
                                  <Pencil className="w-3.5 h-3.5 shrink-0" />
                                  Editar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteCategoryId(cat.id)}
                                  aria-label={`Excluir categoria ${cat.name}`}
                                  className="min-h-[36px] px-2.5 inline-flex items-center gap-1 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg whitespace-nowrap"
                                >
                                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                                  Excluir
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {catalogTab === 'units' && (
        <div className="space-y-3">
          {canEditCatalogs && canCreateUnit && (
            <form onSubmit={onCreateUnitSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.PRODUCT_UNIT_MAX}
                value={newUnitCode}
                onChange={(e) => setNewUnitCode(e.target.value)}
                placeholder="Sigla (ex.: dz, bdj, cx)"
                className="sm:col-span-4 min-h-[42px] sm:min-h-0 px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
              <input
                type="text"
                maxLength={40}
                value={newUnitLabel}
                onChange={(e) => setNewUnitLabel(e.target.value)}
                placeholder="Descrição (ex.: Dúzia, Bandeja, Caixa)"
                className="sm:col-span-5 min-h-[42px] sm:min-h-0 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
              <button
                type="submit"
                disabled={savingUnit}
                className="sm:col-span-3 min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-60 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" />
                Adicionar Unidade
              </button>

              <div className="sm:col-span-12 flex flex-wrap items-center gap-2 pt-1 text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                <span className="font-medium text-slate-700">Equivalência opcional:</span>
                <span>1 {normalizeCustomUnitCode(newUnitCode) || 'unidade'} =</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={newUnitConvQty}
                  onChange={(e) => setNewUnitConvQty(e.target.value)}
                  placeholder="Qtd (ex: 12)"
                  className="w-28 px-2 py-1 text-xs bg-white border border-slate-300 rounded font-mono"
                />
                <select
                  value={newUnitConvBase}
                  onChange={(e) => setNewUnitConvBase(e.target.value)}
                  className="px-2 py-1 text-xs bg-white border border-slate-300 rounded"
                >
                  <option value="">Selecione a unidade base...</option>
                  {createConversionOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </form>
          )}

          {customUnits.length === 0 ? (
            <div className="border border-dashed border-slate-200 rounded-lg p-4 text-xs text-slate-500 text-center">
              Nenhuma unidade cadastrada no banco ainda. Use &quot;Importar padrões para o banco&quot; para cadastrar as unidades básicas (un, kit, kg, g, ml, lt, cx, pct, m, par) ou adicione uma acima.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
              {customUnits.map((unit) => {
                const codeLower = unit.code.trim().toLowerCase();
                const usageCount =
                  products.filter((p) => p.unit.trim().toLowerCase() === codeLower).length +
                  ingredients.filter((i) => i.unit.trim().toLowerCase() === codeLower).length +
                  recipeItems.filter((r) => r.unit.trim().toLowerCase() === codeLower).length;
                const isEditingThis = editingUnitId === unit.id;
                const isDeletingThis = confirmDeleteUnitId === unit.id;
                const conversionSummary = formatUnitConversionSummary(unit);
                return (
                  <div
                    key={unit.id}
                    className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-sm"
                  >
                    {isEditingThis ? (
                      <div className="flex-1 grid grid-cols-1 sm:grid-cols-12 gap-2">
                        <input
                          type="text"
                          required
                          maxLength={BLUEPRINT_LIMITS.PRODUCT_UNIT_MAX}
                          value={editUnitCode}
                          onChange={(e) => setEditUnitCode(e.target.value)}
                          className="sm:col-span-4 px-2.5 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg"
                        />
                        <input
                          type="text"
                          maxLength={40}
                          value={editUnitLabel}
                          onChange={(e) => setEditUnitLabel(e.target.value)}
                          className="sm:col-span-5 px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
                        />
                        <div className="sm:col-span-3 flex items-center gap-1.5 justify-end">
                          <button
                            type="button"
                            disabled={savingUnit}
                            onClick={() => void onSaveUnitEdit(unit.id)}
                            className="min-h-[36px] px-3 text-xs font-medium text-white bg-slate-900 rounded-lg whitespace-nowrap"
                          >
                            Salvar
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingUnitId(null)}
                            className="min-h-[36px] px-3 text-xs text-slate-700 bg-slate-100 rounded-lg whitespace-nowrap"
                          >
                            Cancelar
                          </button>
                        </div>

                        <div className="sm:col-span-12 flex flex-wrap items-center gap-2 pt-1 text-xs text-slate-600 bg-slate-50 p-2 rounded-lg border border-slate-200">
                          <span className="font-medium text-slate-700">Equivalência:</span>
                          <span>1 {normalizeCustomUnitCode(editUnitCode) || 'unidade'} =</span>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={editUnitConvQty}
                            onChange={(e) => setEditUnitConvQty(e.target.value)}
                            placeholder="Qtd"
                            className="w-28 px-2 py-1 text-xs bg-white border border-slate-300 rounded font-mono"
                          />
                          <select
                            value={editUnitConvBase}
                            onChange={(e) => setEditUnitConvBase(e.target.value)}
                            className="px-2 py-1 text-xs bg-white border border-slate-300 rounded"
                          >
                            <option value="">Sem equivalência (independente)</option>
                            {editConversionOptions.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900 flex flex-wrap items-center gap-2">
                            <span>{unit.label}</span>
                            <span className="font-mono text-xs text-slate-500">({unit.code})</span>
                            {conversionSummary && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-mono font-medium bg-indigo-50 text-indigo-700 border border-indigo-200">
                                {conversionSummary}
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-slate-500">
                            {usageCount} {usageCount === 1 ? 'registro vinculado' : 'registros vinculados'}
                          </p>
                        </div>
                        {canEditCatalogs && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            {isDeletingThis ? (
                              <>
                                <button
                                  type="button"
                                  disabled={savingUnit}
                                  onClick={() => void onDeleteUnitConfirm(unit.id)}
                                  className="min-h-[36px] px-3 text-xs font-medium text-white bg-red-700 rounded-lg whitespace-nowrap"
                                >
                                  Confirmar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteUnitId(null)}
                                  className="min-h-[36px] px-3 text-xs text-slate-700 bg-slate-100 rounded-lg whitespace-nowrap"
                                >
                                  Cancelar
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCatalogFeedback(null);
                                    setEditingUnitId(unit.id);
                                    setEditUnitCode(unit.code);
                                    setEditUnitLabel(unit.label);
                                    setEditUnitConvQty(
                                      unit.conversionQuantity
                                        ? String(unit.conversionQuantity).replace('.', ',')
                                        : ''
                                    );
                                    setEditUnitConvBase(unit.conversionBaseUnit ?? '');
                                  }}
                                  aria-label={`Editar unidade ${unit.code}`}
                                  className="min-h-[36px] px-2.5 inline-flex items-center gap-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
                                >
                                  <Pencil className="w-3.5 h-3.5 shrink-0" />
                                  Editar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteUnitId(unit.id)}
                                  aria-label={`Excluir unidade ${unit.code}`}
                                  className="min-h-[36px] px-2.5 inline-flex items-center gap-1 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg whitespace-nowrap"
                                >
                                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                                  Excluir
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {catalogTab === 'paymentMethods' && (
        <div className="space-y-3">
          {canEditCatalogs && canCreatePaymentMethod && (
            <form onSubmit={onCreatePmSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
              <input
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.PAYMENT_METHOD_LABEL_MAX}
                value={newPmLabel}
                onChange={(e) => setNewPmLabel(e.target.value)}
                placeholder="Nome exibido (ex.: Cartão de Débito)"
                className="sm:col-span-5 min-h-[42px] sm:min-h-0 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
              <input
                type="text"
                maxLength={BLUEPRINT_LIMITS.PAYMENT_METHOD_CODE_MAX}
                value={newPmCode}
                onChange={(e) => setNewPmCode(e.target.value)}
                placeholder="Código (auto se vazio)"
                className="sm:col-span-3 min-h-[42px] sm:min-h-0 px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
              <label className="sm:col-span-2 flex items-center gap-2 text-xs text-slate-700 cursor-pointer px-1">
                <input
                  type="checkbox"
                  checked={newPmActive}
                  onChange={(e) => setNewPmActive(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-slate-900"
                />
                Ativa
              </label>
              <button
                type="submit"
                disabled={savingPm}
                className="sm:col-span-2 min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-60 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" />
                Adicionar
              </button>
            </form>
          )}

          {paymentMethods.length === 0 ? (
            <div className="border border-dashed border-slate-200 rounded-lg p-4 text-xs text-slate-500 text-center">
              Nenhuma forma de pagamento salva no banco ainda. Clique em &quot;Importar padrões para o banco&quot; ou cadastre acima.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
              {paymentMethods.map((pm) => {
                const usedPaymentsCount = payments.filter(
                  (pay) => pay.method.trim().toLowerCase() === pm.code.trim().toLowerCase()
                ).length;
                const isEditingThis = editingPmId === pm.id;
                const isDeletingThis = confirmDeletePmId === pm.id;
                return (
                  <div
                    key={pm.id}
                    className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-sm"
                  >
                    {isEditingThis ? (
                      <div className="flex-1 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                        <input
                          type="text"
                          required
                          maxLength={BLUEPRINT_LIMITS.PAYMENT_METHOD_LABEL_MAX}
                          value={editPmLabel}
                          onChange={(e) => setEditPmLabel(e.target.value)}
                          className="sm:col-span-4 px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
                        />
                        <input
                          type="text"
                          disabled={usedPaymentsCount > 0}
                          maxLength={BLUEPRINT_LIMITS.PAYMENT_METHOD_CODE_MAX}
                          value={editPmCode}
                          onChange={(e) => setEditPmCode(e.target.value)}
                          title={
                            usedPaymentsCount > 0
                              ? 'Código bloqueado porque há pagamentos históricos vinculados'
                              : 'Código identificador'
                          }
                          className="sm:col-span-3 px-2.5 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg disabled:bg-slate-50 disabled:text-slate-500"
                        />
                        <label className="sm:col-span-2 flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={editPmActive}
                            onChange={(e) => setEditPmActive(e.target.checked)}
                            className="w-4 h-4 rounded border-slate-300 text-slate-900"
                          />
                          Ativa
                        </label>
                        <div className="sm:col-span-3 flex items-center gap-1.5 justify-end">
                          <button
                            type="button"
                            disabled={savingPm}
                            onClick={() => void onSavePmEdit(pm.id)}
                            className="min-h-[36px] px-3 text-xs font-medium text-white bg-slate-900 rounded-lg whitespace-nowrap"
                          >
                            Salvar
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingPmId(null)}
                            className="min-h-[36px] px-3 text-xs text-slate-700 bg-slate-100 rounded-lg whitespace-nowrap"
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900">
                            {pm.label}{' '}
                            <span className="font-mono text-xs text-slate-500">({pm.code})</span>{' '}
                            <span
                              className={`text-xs font-medium ${
                                pm.active ? 'text-emerald-700' : 'text-slate-400'
                              }`}
                            >
                              · {pm.active ? 'Ativa' : 'Inativa'}
                            </span>
                          </p>
                          <p className="text-xs text-slate-500">
                            {usedPaymentsCount}{' '}
                            {usedPaymentsCount === 1 ? 'pagamento registrado' : 'pagamentos registrados'}
                          </p>
                        </div>
                        {canEditCatalogs && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            {isDeletingThis ? (
                              <>
                                <button
                                  type="button"
                                  disabled={savingPm}
                                  onClick={() => void onDeletePmConfirm(pm.id)}
                                  className="min-h-[36px] px-3 text-xs font-medium text-white bg-red-700 rounded-lg whitespace-nowrap"
                                >
                                  Confirmar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeletePmId(null)}
                                  className="min-h-[36px] px-3 text-xs text-slate-700 bg-slate-100 rounded-lg whitespace-nowrap"
                                >
                                  Cancelar
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCatalogFeedback(null);
                                    setEditingPmId(pm.id);
                                    setEditPmLabel(pm.label);
                                    setEditPmCode(pm.code);
                                    setEditPmActive(pm.active);
                                  }}
                                  aria-label={`Editar forma de pagamento ${pm.label}`}
                                  className="min-h-[36px] px-2.5 inline-flex items-center gap-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
                                >
                                  <Pencil className="w-3.5 h-3.5 shrink-0" />
                                  Editar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeletePmId(pm.id)}
                                  aria-label={`Excluir forma de pagamento ${pm.label}`}
                                  className="min-h-[36px] px-2.5 inline-flex items-center gap-1 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg whitespace-nowrap"
                                >
                                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                                  Excluir
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
