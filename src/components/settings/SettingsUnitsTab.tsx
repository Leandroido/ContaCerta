import React from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  formatUnitConversionSummary,
  normalizeCustomUnitCode,
} from '@/src/utils/ledger';
import type {
  CustomUnit,
  Ingredient,
  Product,
  RecipeItem,
  UnitOption,
} from '@/src/types/ledger';

export interface SettingsUnitsTabProps {
  canEditCatalogs: boolean;
  canCreateUnit: boolean;
  customUnits: CustomUnit[];
  products: Product[];
  ingredients: Ingredient[];
  recipeItems: RecipeItem[];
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
  setCatalogFeedback: (feedback: { type: 'success' | 'error'; text: string } | null) => void;
}

/**
 * Aba de gerenciamento de unidades de medida e regras de equivalência de conversão.
 */
export function SettingsUnitsTab({
  canEditCatalogs,
  canCreateUnit,
  customUnits,
  products,
  ingredients,
  recipeItems,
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
  setCatalogFeedback,
}: SettingsUnitsTabProps) {
  return (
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
  );
}
