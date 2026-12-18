/**
 * Fachada de compatibilidade do livro-razão (`ledgerService`).
 * Reexporta os serviços modularizados por domínio em `src/services/ledger/`.
 */
export * from './ledger/ledgerTypes';
export * from './ledger/ledgerSubscriptions';
export * from './ledger/ledgerQueries';
export * from './ledger/kitCostCascade';
export * from './ledger/productService';
export * from './ledger/productKitService';
export * from './ledger/ingredientService';
export * from './ledger/customUnitService';
export * from './ledger/categoryService';
export * from './ledger/paymentMethodService';
export * from './ledger/catalogSeedService';
export * from './ledger/customerService';
export * from './ledger/salesService';
export * from './ledger/paymentService';
export * from './ledger/sampleSeedService';
export * from './ledger/backupRestoreService';
