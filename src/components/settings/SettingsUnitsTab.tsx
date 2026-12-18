import type React from 'react';
import { SettingsUnitCreateForm } from '@/src/components/settings/units/SettingsUnitCreateForm';
import { SettingsUnitRow } from '@/src/components/settings/units/SettingsUnitRow';
import type { CustomUnit, Ingredient, Product, RecipeItem, UnitOption } from '@/src/types/ledger';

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
export function SettingsUnitsTab(props: SettingsUnitsTabProps) {
  return (
    <div className="space-y-3">
      {props.canEditCatalogs && props.canCreateUnit && <SettingsUnitCreateForm {...props} />}

      {props.customUnits.length === 0 ? (
        <div className="border border-dashed border-slate-200 rounded-lg p-4 text-xs text-slate-500 text-center">
          Nenhuma unidade cadastrada no banco ainda. Use &quot;Importar padrões para o banco&quot; para cadastrar as unidades básicas (un, kit, kg, g, ml, lt, cx, pct, m, par) ou adicione uma acima.
        </div>
      ) : (
        <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
          {props.customUnits.map((unit) => {
            const codeLower = unit.code.trim().toLowerCase();
            const usageCount =
              props.products.filter((p) => p.unit.trim().toLowerCase() === codeLower).length +
              props.ingredients.filter((i) => i.unit.trim().toLowerCase() === codeLower).length +
              props.recipeItems.filter((r) => r.unit.trim().toLowerCase() === codeLower).length;
            return (
              <SettingsUnitRow
                key={unit.id}
                unit={unit}
                usageCount={usageCount}
                canEditCatalogs={props.canEditCatalogs}
                isEditingThis={props.editingUnitId === unit.id}
                isDeletingThis={props.confirmDeleteUnitId === unit.id}
                savingUnit={props.savingUnit}
                editUnitCode={props.editUnitCode}
                setEditUnitCode={props.setEditUnitCode}
                editUnitLabel={props.editUnitLabel}
                setEditUnitLabel={props.setEditUnitLabel}
                editUnitConvQty={props.editUnitConvQty}
                setEditUnitConvQty={props.setEditUnitConvQty}
                editUnitConvBase={props.editUnitConvBase}
                setEditUnitConvBase={props.setEditUnitConvBase}
                editConversionOptions={props.editConversionOptions}
                setEditingUnitId={props.setEditingUnitId}
                setConfirmDeleteUnitId={props.setConfirmDeleteUnitId}
                onSaveUnitEdit={props.onSaveUnitEdit}
                onDeleteUnitConfirm={props.onDeleteUnitConfirm}
                setCatalogFeedback={props.setCatalogFeedback}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
