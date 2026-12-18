import { Pencil, Trash2 } from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  formatUnitConversionSummary,
  normalizeCustomUnitCode,
} from '@/src/utils/ledger';
import type { CustomUnit, UnitOption } from '@/src/types/ledger';

interface SettingsUnitRowProps {
  unit: CustomUnit;
  usageCount: number;
  canEditCatalogs: boolean;
  isEditingThis: boolean;
  isDeletingThis: boolean;
  savingUnit: boolean;
  editUnitCode: string;
  setEditUnitCode: (v: string) => void;
  editUnitLabel: string;
  setEditUnitLabel: (v: string) => void;
  editUnitConvQty: string;
  setEditUnitConvQty: (v: string) => void;
  editUnitConvBase: string;
  setEditUnitConvBase: (v: string) => void;
  editConversionOptions: UnitOption[];
  setEditingUnitId: (id: string | null) => void;
  setConfirmDeleteUnitId: (id: string | null) => void;
  onSaveUnitEdit: (id: string) => Promise<void>;
  onDeleteUnitConfirm: (id: string) => Promise<void>;
  setCatalogFeedback: (feedback: { type: 'success' | 'error'; text: string } | null) => void;
}

/**
 * Linha individual da listagem de unidades com suporte a edição inline e confirmação de exclusão.
 */
export function SettingsUnitRow(p: SettingsUnitRowProps) {
  const { unit, usageCount, canEditCatalogs, isEditingThis, isDeletingThis, savingUnit } = p;
  const conversionSummary = formatUnitConversionSummary(unit);

  return (
    <div className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-sm">
      {isEditingThis ? (
        <div className="flex-1 grid grid-cols-1 sm:grid-cols-12 gap-2">
          <input
            type="text" required maxLength={BLUEPRINT_LIMITS.PRODUCT_UNIT_MAX}
            value={p.editUnitCode} onChange={(e) => p.setEditUnitCode(e.target.value)}
            className="sm:col-span-4 px-2.5 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg"
          />
          <input
            type="text" maxLength={40}
            value={p.editUnitLabel} onChange={(e) => p.setEditUnitLabel(e.target.value)}
            className="sm:col-span-5 px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
          />
          <div className="sm:col-span-3 flex items-center gap-1.5 justify-end">
            <button type="button" disabled={savingUnit} onClick={() => void p.onSaveUnitEdit(unit.id)} className="min-h-[36px] px-3 text-xs font-medium text-white bg-slate-900 rounded-lg whitespace-nowrap">
              Salvar
            </button>
            <button type="button" onClick={() => p.setEditingUnitId(null)} className="min-h-[36px] px-3 text-xs text-slate-700 bg-slate-100 rounded-lg whitespace-nowrap">
              Cancelar
            </button>
          </div>
          <div className="sm:col-span-12 flex flex-wrap items-center gap-2 pt-1 text-xs text-slate-600 bg-slate-50 p-2 rounded-lg border border-slate-200">
            <span className="font-medium text-slate-700">Equivalência:</span>
            <span>1 {normalizeCustomUnitCode(p.editUnitCode) || 'unidade'} =</span>
            <input type="text" inputMode="decimal" value={p.editUnitConvQty} onChange={(e) => p.setEditUnitConvQty(e.target.value)} placeholder="Qtd" className="w-28 px-2 py-1 text-xs bg-white border border-slate-300 rounded font-mono" />
            <select value={p.editUnitConvBase} onChange={(e) => p.setEditUnitConvBase(e.target.value)} className="px-2 py-1 text-xs bg-white border border-slate-300 rounded">
              <option value="">Sem equivalência (independente)</option>
              {p.editConversionOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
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
                  <button type="button" disabled={savingUnit} onClick={() => void p.onDeleteUnitConfirm(unit.id)} className="min-h-[36px] px-3 text-xs font-medium text-white bg-red-700 rounded-lg whitespace-nowrap">
                    Confirmar
                  </button>
                  <button type="button" onClick={() => p.setConfirmDeleteUnitId(null)} className="min-h-[36px] px-3 text-xs text-slate-700 bg-slate-100 rounded-lg whitespace-nowrap">
                    Cancelar
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      p.setCatalogFeedback(null);
                      p.setEditingUnitId(unit.id);
                      p.setEditUnitCode(unit.code);
                      p.setEditUnitLabel(unit.label);
                      p.setEditUnitConvQty(unit.conversionQuantity ? String(unit.conversionQuantity).replace('.', ',') : '');
                      p.setEditUnitConvBase(unit.conversionBaseUnit ?? '');
                    }}
                    aria-label={`Editar unidade ${unit.code}`}
                    className="min-h-[36px] px-2.5 inline-flex items-center gap-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
                  >
                    <Pencil className="w-3.5 h-3.5 shrink-0" />
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => p.setConfirmDeleteUnitId(unit.id)}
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
}
