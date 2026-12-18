/**
 * Fachada de compatibilidade para validadores e cálculos de custo/preço de domínio.
 * Reexporta os módulos especializados em `src/utils/validators/`.
 */
export * from './validators/commonValidators';
export * from './validators/categoryValidators';
export * from './validators/paymentMethodValidators';
export * from './validators/recipeCostCalculator';
export * from './validators/kitPricingCalculator';
export * from './validators/productValidators';
export * from './validators/ingredientValidators';
export * from './validators/recipeValidators';
export * from './validators/kitValidators';
export * from './validators/customerValidators';
export * from './validators/saleValidators';
export * from './validators/paymentValidators';
