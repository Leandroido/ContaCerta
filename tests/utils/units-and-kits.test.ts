import { describe, expect, it } from 'vitest';
import {
  areUnitsCompatible,
  BLUEPRINT_LIMITS,
  buildDuplicateProductName,
  computeIngredientLineCost,
  computeKitPricingSummary,
  computeRecipeCostSummary,
  convertQuantityBetweenUnits,
  DEFAULT_BASIC_UNITS,
  formatUnitConversionSummary,
  getCompatibleUnits,
  hasWorkspaceBasicUnitsInDb,
  isValidKitPricingMode,
  isValidMeasureUnit,
  KIT_PRICING_MODE_LABELS,
  mergeUnitOptions,
  normalizeCustomUnitCode,
  PRODUCT_UNITS,
  validateCustomUnitInput,
  validateIngredientInput,
  validateKitLines,
  validateProductInput,
  validateRecipeLines,
  wouldCreateKitCycle,
  wouldCreateUnitConversionCycle,
} from '@/src/utils/ledger';
import type { CustomUnit, Ingredient, KitItem, Product } from '@/src/types/ledger';

describe('Conversão entre unidades, unidades personalizadas e proteção contra ciclos', () => {
  it('converte unidades nativas compatíveis (g<->kg, ml<->lt) e rejeita famílias incompatíveis', () => {
    expect(convertQuantityBetweenUnits(250, 'g', 'kg')).toBe(0.25);
    expect(convertQuantityBetweenUnits(1.5, 'lt', 'ml')).toBe(1500);
    expect(convertQuantityBetweenUnits(100, 'g', 'ml')).toBeNull();
    expect(areUnitsCompatible('g', 'kg')).toBe(true);
    expect(areUnitsCompatible('g', 'ml')).toBe(false);
  });

  it('converte quantidades entre unidades cadastradas em cadeia e bloqueia ciclos', () => {
    const customUnits: CustomUnit[] = [
      { id: 'u1', ownerId: 'owner', code: 'un', label: 'Unidade', createdAtMs: 1, updatedAtMs: 1 },
      {
        id: 'u2',
        ownerId: 'owner',
        code: 'dz',
        label: 'Dúzia',
        conversionQuantity: 12,
        conversionBaseUnit: 'un',
        createdAtMs: 1,
        updatedAtMs: 1,
      },
      {
        id: 'u3',
        ownerId: 'owner',
        code: 'cx',
        label: 'Caixa',
        conversionQuantity: 2,
        conversionBaseUnit: 'dz',
        createdAtMs: 1,
        updatedAtMs: 1,
      },
    ];

    expect(areUnitsCompatible('cx', 'un', customUnits)).toBe(true);
    expect(convertQuantityBetweenUnits(1.5, 'cx', 'un', customUnits)).toBe(36);
    expect(convertQuantityBetweenUnits(24, 'un', 'cx', customUnits)).toBe(1);
    expect(getCompatibleUnits('cx', customUnits)).toEqual(expect.arrayContaining(['un', 'dz', 'cx']));
    expect(formatUnitConversionSummary(customUnits[1])).toBe('1 dz = 12 un');

    expect(wouldCreateUnitConversionCycle('un', 'cx', customUnits)).toBe(true);
    expect(wouldCreateUnitConversionCycle('dz', 'dz', customUnits)).toBe(true);
    expect(wouldCreateUnitConversionCycle('pct', 'un', customUnits)).toBe(false);

    const invalidCycle = validateCustomUnitInput(
      { code: 'un', label: 'Unidade', conversionQuantity: 1, conversionBaseUnit: 'cx' },
      customUnits,
      'u1'
    );
    expect(invalidCycle.valid).toBe(false);
  });

  it('prioriza unidades básicas no banco, valida duplicidade e aceita Grama (g) e R$ 0,00', () => {
    expect(DEFAULT_BASIC_UNITS.map((u) => u.code)).toEqual([
      'un',
      'kit',
      'kg',
      'g',
      'ml',
      'lt',
      'cx',
      'pct',
      'm',
      'par',
    ]);
    expect(hasWorkspaceBasicUnitsInDb([])).toBe(false);
    expect(hasWorkspaceBasicUnitsInDb([{ code: 'bdj' }])).toBe(false);
    expect(hasWorkspaceBasicUnitsInDb([{ code: 'un' }])).toBe(true);

    expect(normalizeCustomUnitCode('  DZ ')).toBe('dz');
    expect(isValidMeasureUnit('bdj')).toBe(true);
    expect(isValidMeasureUnit('com espaco')).toBe(false);

    const dbUnits: CustomUnit[] = [
      { id: 'u-un', ownerId: 'u1', code: 'un', label: 'Unidade (Peça)', createdAtMs: 1, updatedAtMs: 1 },
      { id: 'u-kg', ownerId: 'u1', code: 'kg', label: 'Quilograma', createdAtMs: 1, updatedAtMs: 1 },
      { id: 'u-dz', ownerId: 'u1', code: 'dz', label: 'Dúzia', createdAtMs: 1, updatedAtMs: 1 },
    ];

    expect(mergeUnitOptions(PRODUCT_UNITS, dbUnits)).toEqual([
      { value: 'un', label: 'Unidade (Peça) (un)' },
      { value: 'kg', label: 'Quilograma (kg)' },
      { value: 'dz', label: 'Dúzia (dz)' },
    ]);

    expect(validateCustomUnitInput({ code: 'dz', label: 'Dúzia (12 un)' }, dbUnits).valid).toBe(false);
    expect(validateCustomUnitInput({ code: 'dz', label: 'Dúzia Especial' }, dbUnits, 'u-dz').valid).toBe(true);

    const zeroPriceGramProduct = validateProductInput({
      name: 'Queijo Parmesão Ralado',
      sku: 'QUE-G',
      category: 'Frios',
      unit: 'g',
      unitPriceCents: 0,
      active: true,
      showInSales: false,
    });
    expect(zeroPriceGramProduct.valid).toBe(true);
    expect(zeroPriceGramProduct.sanitized.unit).toBe('g');
    expect(zeroPriceGramProduct.sanitized.unitPriceCents).toBe(0);
    expect(zeroPriceGramProduct.sanitized.showInSales).toBe(false);
  });
});

describe('Receitas de produtos, custo de ingredientes e duplicação', () => {
  const ingFlour: Ingredient = {
    id: 'ing_flour',
    ownerId: 'u1',
    name: 'Farinha de Trigo',
    unit: 'kg',
    packageQuantity: 1,
    packagePriceCents: 1000,
    notes: 'Fornecedor A',
    createdAtMs: 1000,
    updatedAtMs: 1000,
  };

  const ingMilk: Ingredient = {
    id: 'ing_milk',
    ownerId: 'u1',
    name: 'Leite Integral',
    unit: 'lt',
    packageQuantity: 1,
    packagePriceCents: 800,
    notes: '',
    createdAtMs: 1000,
    updatedAtMs: 1000,
  };

  const ingMap = new Map<string, Ingredient>([
    [ingFlour.id, ingFlour],
    [ingMilk.id, ingMilk],
  ]);

  it('calcula custo de linha, custo do lote e custo unitário pelo rendimento da receita', () => {
    const line = computeIngredientLineCost(250, 'g', ingFlour);
    expect(line.compatible).toBe(true);
    expect(line.roundedCents).toBe(250);

    const incompatible = computeIngredientLineCost(250, 'ml', ingFlour);
    expect(incompatible.compatible).toBe(false);

    const summary = computeRecipeCostSummary(
      [
        { ingredientId: 'ing_flour', quantity: 250, unit: 'g' },
        { ingredientId: 'ing_milk', quantity: 500, unit: 'ml' },
      ],
      ingMap,
      2
    );
    expect(summary.hasIncompatibleUnits).toBe(false);
    expect(summary.batchCostCents).toBe(650);
    expect(summary.unitCostCents).toBe(325);

    expect(validateRecipeLines([{ ingredientId: 'ing_flour', quantity: 100, unit: 'ml' }], ingMap, 1).valid).toBe(false);
    expect(
      validateIngredientInput({ name: 'Açúcar', unit: 'kg', packageQuantity: 5, packagePriceCents: 2200, notes: '' })
        .valid
    ).toBe(true);
  });

  it('sanitiza recipeNotes/recipeCompleted e gera nomes únicos ao duplicar produtos', () => {
    const ok = validateProductInput({
      name: 'Bolo de Cenoura',
      sku: 'BOL-02',
      category: 'Confeitaria',
      unit: 'un',
      unitPriceCents: 4500,
      recipeYield: 2,
      recipeNotes: `  ${'A'.repeat(620)}  `,
      recipeCompleted: true,
      active: true,
    });
    expect(ok.valid).toBe(true);
    expect(ok.sanitized.recipeNotes).toHaveLength(BLUEPRINT_LIMITS.PRODUCT_RECIPE_NOTES_MAX);
    expect(ok.sanitized.recipeCompleted).toBe(true);

    expect(buildDuplicateProductName('Bolo de Chocolate', ['Bolo de Chocolate'])).toBe('Bolo de Chocolate (cópia)');
    expect(
      buildDuplicateProductName('Bolo de Chocolate (cópia)', ['Bolo de Chocolate', 'Bolo de Chocolate (cópia)'])
    ).toBe('Bolo de Chocolate (cópia 2)');

    const longName = 'P'.repeat(BLUEPRINT_LIMITS.PRODUCT_NAME_MAX);
    const truncated = buildDuplicateProductName(longName, [longName]);
    expect(truncated).toHaveLength(BLUEPRINT_LIMITS.PRODUCT_NAME_MAX);
    expect(truncated.endsWith(' (cópia)')).toBe(true);
  });
});

describe('Kits de produtos, modos soma/média, cascata e ingredientes extras', () => {
  const pCake: Product = {
    id: 'prod_cake',
    ownerId: 'u1',
    name: 'Bolo de Cenoura',
    sku: 'BOL-01',
    category: 'Confeitaria',
    unit: 'un',
    unitPriceCents: 4000,
    costPriceCents: 1600,
    active: true,
    createdAtMs: 1000,
    updatedAtMs: 1000,
  };

  const pCoffee: Product = {
    id: 'prod_coffee',
    ownerId: 'u1',
    name: 'Café Torrado 500g',
    sku: 'CAF-01',
    category: 'Mercearia',
    unit: 'pct',
    unitPriceCents: 2000,
    costPriceCents: 1000,
    active: true,
    createdAtMs: 1000,
    updatedAtMs: 1000,
  };

  const pJuiceNoCost: Product = {
    id: 'prod_juice',
    ownerId: 'u1',
    name: 'Suco Natural 1L',
    sku: 'SUC-01',
    category: 'Bebidas',
    unit: 'un',
    unitPriceCents: 1500,
    active: true,
    createdAtMs: 1000,
    updatedAtMs: 1000,
  };

  const pExistingKit: Product = {
    id: 'prod_kit_existing',
    ownerId: 'u1',
    name: 'Kit Lanche',
    sku: 'KIT-L',
    category: 'Kits',
    unit: 'kit',
    unitPriceCents: 6000,
    costPriceCents: 2600,
    isKit: true,
    kitPricingMode: 'sum',
    active: true,
    createdAtMs: 1000,
    updatedAtMs: 1000,
  };

  const prodsMap = new Map<string, Product>([
    [pCake.id, pCake],
    [pCoffee.id, pCoffee],
    [pJuiceNoCost.id, pJuiceNoCost],
    [pExistingKit.id, pExistingKit],
  ]);

  it('calcula custos do kit por soma, média e com ingredientes adicionados', () => {
    const sumSummary = computeKitPricingSummary(
      [
        { componentProductId: pCake.id, quantity: 1 },
        { componentProductId: pCoffee.id, quantity: 2 },
      ],
      prodsMap,
      'sum'
    );
    expect(sumSummary.costPriceCents).toBe(3600);
    expect(sumSummary.unitPriceCents).toBe(8000);
    expect(KIT_PRICING_MODE_LABELS.sum).toBe('Soma dos custos');
    expect(KIT_PRICING_MODE_LABELS.average).toBe('Média dos custos');

    const avgHalf = computeKitPricingSummary(
      [
        { componentProductId: pCake.id, quantity: 0.5 },
        { componentProductId: pCoffee.id, quantity: 0.5 },
      ],
      prodsMap,
      'average'
    );
    expect(avgHalf.averagePriceCents).toBe(1500);
    expect(avgHalf.costPriceCents).toBe(650);

    const ingBox: Ingredient = {
      id: 'ing_caixa',
      ownerId: 'u1',
      name: 'Caixa Kraft',
      unit: 'un',
      packageQuantity: 10,
      packagePriceCents: 3500,
      notes: '',
      createdAtMs: 1,
      updatedAtMs: 1,
    };
    const ingsMap = new Map([[ingBox.id, ingBox]]);

    const withExtraIng = computeKitPricingSummary(
      [
        { componentProductId: pCake.id, quantity: 1 },
        { componentProductId: pCoffee.id, quantity: 2 },
      ],
      prodsMap,
      'sum',
      [{ ingredientId: ingBox.id, quantity: 1, unit: 'un' }],
      ingsMap
    );
    expect(withExtraIng.productsCostCents).toBe(3600);
    expect(withExtraIng.ingredientsCostCents).toBe(350);
    expect(withExtraIng.costPriceCents).toBe(3950);

    const missingCost = computeKitPricingSummary(
      [
        { componentProductId: pCake.id, quantity: 1 },
        { componentProductId: pJuiceNoCost.id, quantity: 1 },
      ],
      prodsMap,
      'sum'
    );
    expect(missingCost.allComponentsHaveCost).toBe(false);
    expect(missingCost.costPriceCents).toBeUndefined();
  });

  it('valida regras do kit, aceita cascata válida e bloqueia referências circulares', () => {
    expect(isValidKitPricingMode('sum')).toBe(true);
    expect(isValidKitPricingMode('average')).toBe(true);
    expect(isValidKitPricingMode('multiplier')).toBe(false);

    expect(validateKitLines([], prodsMap).valid).toBe(false);
    expect(validateKitLines([{ componentProductId: pCake.id, quantity: 1 }], prodsMap).valid).toBe(true);
    expect(validateKitLines([{ componentProductId: 'kit_123', quantity: 2 }], prodsMap, 'kit_123').valid).toBe(false);

    const circularKitItems: Array<Pick<KitItem, 'kitProductId' | 'componentProductId'>> = [
      { kitProductId: pExistingKit.id, componentProductId: 'kit_b' },
      { kitProductId: 'kit_b', componentProductId: 'kit_parent' },
    ];
    expect(wouldCreateKitCycle('kit_parent', pExistingKit.id, circularKitItems)).toBe(true);
    expect(
      validateKitLines([{ componentProductId: pExistingKit.id, quantity: 1 }], prodsMap, 'kit_parent', circularKitItems)
        .valid
    ).toBe(false);
  });
});
