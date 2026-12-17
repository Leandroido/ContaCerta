/**
 * Fachada de compatibilidade do livro-razão (`ledgerService`).
 * Reexporta os serviços modularizados por domínio em `src/services/ledger/`.
 */
export * from './ledger/ledgerSyncService';
export * from './ledger/catalogService';
export * from './ledger/productRecipeService';
export * from './ledger/salesLedgerService';
