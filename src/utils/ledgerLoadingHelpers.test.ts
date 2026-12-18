import { describe, expect, it } from 'vitest';
import { FIRESTORE_PAGE_SIZE } from '@/src/utils/collectionSync';
import {
  computeHasLargeHistory,
  createDefaultLoadedFlags,
  isCoreLedgerLoading,
  isOverviewLedgerLoading,
} from '@/src/utils/ledgerLoadingHelpers';

describe('ledgerLoadingHelpers', () => {
  it('cria flags iniciais com apenas ingredientPriceHistory carregada sob demanda', () => {
    const flags = createDefaultLoadedFlags();
    expect(flags.ingredientPriceHistory).toBe(true);
    expect(flags.products).toBe(false);
    expect(flags.sales).toBe(false);
    expect(flags.ingredients).toBe(false);
  });

  it('calcula corretamente isCoreLedgerLoading com e sem catálogos de produção', () => {
    const baseFlags = {
      ...createDefaultLoadedFlags(),
      products: true,
      categories: true,
      customUnits: true,
      paymentMethods: true,
      customers: true,
      sales: true,
      saleItems: true,
      payments: true,
    };

    expect(isCoreLedgerLoading(null, 'ws_1', baseFlags, true)).toBe(false);
    expect(isCoreLedgerLoading('u1', null, baseFlags, true)).toBe(false);
    expect(isCoreLedgerLoading('u1', 'ws_1', baseFlags, false)).toBe(false);
    expect(isCoreLedgerLoading('u1', 'ws_1', baseFlags, true)).toBe(true);

    const allLoaded = { ...baseFlags, ingredients: true, recipeItems: true, kitItems: true };
    expect(isCoreLedgerLoading('u1', 'ws_1', allLoaded, true)).toBe(false);
  });

  it('calcula corretamente isOverviewLedgerLoading para as coleções financeiras principais', () => {
    const flags = createDefaultLoadedFlags();
    expect(isOverviewLedgerLoading('u1', 'ws_1', flags)).toBe(true);

    const overviewLoaded = {
      ...flags,
      customers: true,
      sales: true,
      saleItems: true,
      payments: true,
    };
    expect(isOverviewLedgerLoading('u1', 'ws_1', overviewLoaded)).toBe(false);
  });

  it('identifica histórico extenso quando alguma coleção atinge o tamanho de página do Firestore', () => {
    expect(computeHasLargeHistory([[], [1, 2]])).toBe(false);
    const fullPage = Array.from({ length: FIRESTORE_PAGE_SIZE }, (_, idx) => idx);
    expect(computeHasLargeHistory([[], fullPage])).toBe(true);
  });
});
