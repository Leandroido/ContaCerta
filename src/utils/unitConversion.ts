/** Barrel de utilitários de unidades de medida, validação, opções e conversões. */
export {
  formatUnitConversionSummary,
  hasWorkspaceBasicUnitsInDb,
  isValidMeasureUnit,
  normalizeCustomUnitCode,
  type CustomUnitConversionSpec,
} from '@/src/utils/units/unitBasics';
export {
  validateCustomUnitInput,
  wouldCreateUnitConversionCycle,
} from '@/src/utils/units/unitValidation';
export { mergeUnitOptions } from '@/src/utils/units/unitOptions';
export {
  areUnitsCompatible,
  convertQuantityBetweenUnits,
  getCompatibleUnits,
} from '@/src/utils/units/unitMath';
