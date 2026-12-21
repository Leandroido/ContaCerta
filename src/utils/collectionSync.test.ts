import { describe, expect, it } from 'vitest';
import {
  FIRESTORE_MAX_PAGES,
  FIRESTORE_PAGE_SIZE,
  FIRESTORE_RECENT_LIMIT,
  mergeCollectionPage,
  pruneCollectionItems,
  upsertCollectionItems,
} from '@/src/utils/collectionSync';

describe('collectionSync', () => {
  it('expõe limites de paginação esperados', () => {
    expect(FIRESTORE_PAGE_SIZE).toBe(500);
    expect(FIRESTORE_MAX_PAGES).toBe(10);
    expect(FIRESTORE_RECENT_LIMIT).toBe(50);
  });

  it('mescla página substituindo itens removidos da página anterior', () => {
    const target = new Map<string, { id: string; name: string }>([
      ['a', { id: 'a', name: 'Antigo A' }],
      ['b', { id: 'b', name: 'Remover B' }],
      ['c', { id: 'c', name: 'Outra página' }],
    ]);

    const nextIds = mergeCollectionPage(
      target,
      [
        { id: 'a', name: 'Novo A' },
        { id: 'd', name: 'Novo D' },
      ],
      new Set(['a', 'b'])
    );

    expect(Array.from(nextIds)).toEqual(['a', 'd']);
    expect(target.get('a')?.name).toBe('Novo A');
    expect(target.has('b')).toBe(false);
    expect(target.get('c')?.name).toBe('Outra página');
    expect(target.get('d')?.name).toBe('Novo D');
  });

  it('insere/atualiza e remove itens por ID', () => {
    const target = new Map<string, { id: string; v: number }>();
    upsertCollectionItems(target, [
      { id: '1', v: 10 },
      { id: '2', v: 20 },
    ]);
    upsertCollectionItems(target, [{ id: '1', v: 15 }]);
    expect(target.get('1')?.v).toBe(15);
    expect(target.size).toBe(2);

    pruneCollectionItems(target, ['2', 'inexistente']);
    expect(Array.from(target.keys())).toEqual(['1']);
  });
});
