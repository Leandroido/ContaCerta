/**
 * Valores padrão de catálogos (categorias, unidades de medida e regras de preço de kits).
 */
import type { KitPricingMode, MeasureUnit, UnitOption } from '@/src/types/ledger';

/** Categorias iniciais sugeridas para novas empresas no momento da criação no banco. */
export const DEFAULT_CATEGORY_NAMES: readonly string[] = ['Geral', 'Kits'];

/** Unidades de medida básicas semeadas no banco na criação da empresa ou via importação manual. */
export const DEFAULT_BASIC_UNITS: ReadonlyArray<{ code: string; label: string }> = [
  { code: 'un', label: 'Unidade' },
  { code: 'kit', label: 'Kit' },
  { code: 'kg', label: 'Quilograma' },
  { code: 'g', label: 'Grama' },
  { code: 'ml', label: 'Mililitro' },
  { code: 'lt', label: 'Litro' },
  { code: 'cx', label: 'Caixa' },
  { code: 'pct', label: 'Pacote' },
  { code: 'm', label: 'Metro' },
  { code: 'par', label: 'Par' },
];

/** Ordem de exibição canônica para as unidades básicas cadastradas. */
export const DEFAULT_BASIC_UNIT_ORDER = new Map<string, number>(
  DEFAULT_BASIC_UNITS.map((u, idx) => [u.code.toLowerCase(), idx])
);

/** Unidades de produto padrão usadas como contingência caso o catálogo ainda não tenha sido importado. */
export const PRODUCT_UNITS: ReadonlyArray<UnitOption> = [
  { value: 'un', label: 'Unidade (un)' },
  { value: 'kit', label: 'Kit (kit)' },
  { value: 'kg', label: 'Quilograma (kg)' },
  { value: 'g', label: 'Grama (g)' },
  { value: 'cx', label: 'Caixa (cx)' },
  { value: 'pct', label: 'Pacote (pct)' },
  { value: 'lt', label: 'Litro (lt)' },
  { value: 'm', label: 'Metro (m)' },
  { value: 'par', label: 'Par (par)' },
];

/** Rótulos legíveis dos modos de apuração de custo em kits. */
export const KIT_PRICING_MODE_LABELS: Record<KitPricingMode, string> = {
  sum: 'Soma dos custos',
  average: 'Média dos custos',
};

/** Valida se o modo informado corresponde a um modo aceito de precificação de kit. */
export function isValidKitPricingMode(mode: unknown): mode is KitPricingMode {
  return mode === 'sum' || mode === 'average';
}

/** Unidades de medida de insumos padrão usadas como contingência antes da importação para o banco. */
export const MEASURE_UNITS: ReadonlyArray<UnitOption> = [
  { value: 'g', label: 'Grama (g)' },
  { value: 'kg', label: 'Quilograma (kg)' },
  { value: 'ml', label: 'Mililitro (ml)' },
  { value: 'lt', label: 'Litro (lt)' },
  { value: 'un', label: 'Unidade (un)' },
  { value: 'pct', label: 'Pacote (pct)' },
  { value: 'cx', label: 'Caixa (cx)' },
  { value: 'm', label: 'Metro (m)' },
  { value: 'par', label: 'Par (par)' },
];

/** Lista imutável das siglas padrão aceitas como unidade de medida. */
export const VALID_MEASURE_UNITS: readonly MeasureUnit[] = MEASURE_UNITS.map((u) => u.value);
