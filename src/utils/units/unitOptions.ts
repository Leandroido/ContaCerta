import { DEFAULT_BASIC_UNIT_ORDER } from '@/src/utils/constants';
import { hasWorkspaceBasicUnitsInDb } from '@/src/utils/units/unitBasics';
import type { CustomUnit, UnitOption } from '@/src/types/ledger';

/**
 * Monta as opções de unidade para seletores de produtos e ingredientes.
 * Quando as unidades básicas já estão cadastradas no banco, utiliza exclusivamente o catálogo
 * do Firestore (refletindo edições e exclusões); caso contrário, mescla com o fallback padrão.
 */
export function mergeUnitOptions(
  builtInUnits: ReadonlyArray<UnitOption>,
  customUnits: CustomUnit[] = []
): UnitOption[] {
  if (hasWorkspaceBasicUnitsInDb(customUnits)) {
    const seen = new Set<string>();
    const sorted = [...customUnits].sort((a, b) => {
      const orderA = DEFAULT_BASIC_UNIT_ORDER.get(a.code.trim().toLowerCase());
      const orderB = DEFAULT_BASIC_UNIT_ORDER.get(b.code.trim().toLowerCase());
      if (orderA !== undefined && orderB !== undefined) return orderA - orderB;
      if (orderA !== undefined) return -1;
      if (orderB !== undefined) return 1;
      return a.label.localeCompare(b.label, 'pt-BR', { sensitivity: 'base' });
    });

    const dbOptions: UnitOption[] = [];
    for (const unit of sorted) {
      const code = unit.code.trim();
      const key = code.toLowerCase();
      if (!code || seen.has(key)) continue;
      seen.add(key);
      const labelText = unit.label.trim();
      dbOptions.push({
        value: code,
        label: labelText && labelText.toLowerCase() !== key ? `${labelText} (${code})` : code,
      });
    }
    return dbOptions;
  }

  const options: UnitOption[] = [...builtInUnits];
  const seen = new Set(options.map((o) => o.value.toLowerCase()));
  for (const unit of customUnits) {
    const code = unit.code.trim();
    const key = code.toLowerCase();
    if (!code || seen.has(key)) continue;
    seen.add(key);
    const labelText = unit.label.trim();
    options.push({
      value: code,
      label: labelText && labelText.toLowerCase() !== key ? `${labelText} (${code})` : code,
    });
  }
  return options;
}
