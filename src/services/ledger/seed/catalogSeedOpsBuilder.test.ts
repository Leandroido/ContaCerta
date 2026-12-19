import { beforeEach, describe, expect, it, vi } from 'vitest';

const firestoreMocks = vi.hoisted(() => {
  let seq = 0;
  return {
    resetSeq: () => {
      seq = 0;
    },
    collection: vi.fn((_db: unknown, basePath: string, name: string) => ({ path: `${basePath}/${name}` })),
    doc: vi.fn((col: { path: string }) => {
      seq += 1;
      return { id: `doc-${seq}`, path: `${col.path}/doc-${seq}` };
    }),
    serverTimestamp: vi.fn(() => '__TS__'),
  };
});

vi.mock('firebase/firestore', () => ({
  collection: firestoreMocks.collection,
  doc: firestoreMocks.doc,
  serverTimestamp: firestoreMocks.serverTimestamp,
}));

vi.mock('@/src/services/firebase', () => ({ db: {} }));

import { buildMissingCatalogOps } from './catalogSeedOpsBuilder';

describe('catalogSeedOpsBuilder', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    firestoreMocks.resetSeq();
  });

  it('gera ops apenas para categorias, unidades e formas ainda ausentes', () => {
    const result = buildMissingCatalogOps({
      basePath: 'workspaces/ws-1',
      uid: 'u-1',
      existingCatNames: new Set(['doces']),
      existingUnitCodes: new Set(['un']),
      existingMethodCodes: new Set(['pix']),
      candidateCategories: new Set(['Doces', 'Bebidas']),
      candidateUnits: new Map([
        ['un', { code: 'un', label: 'Unidade' }],
        ['dz', { code: 'dz', label: 'Dúzia' }],
      ]),
      now: 1234,
    });

    expect(result.newCategories.map((c) => c.name)).toEqual(['Bebidas']);
    expect(result.newUnits.map((u) => u.code)).toEqual(['dz']);
    expect(result.newMethods.some((m) => m.code === 'pix')).toBe(false);
    expect(result.ops.length).toBe(
      result.newCategories.length + result.newUnits.length + result.newMethods.length
    );
  });
});
