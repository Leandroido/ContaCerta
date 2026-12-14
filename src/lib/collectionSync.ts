export const FIRESTORE_PAGE_SIZE = 500;
export const FIRESTORE_MAX_PAGES = 100;

/**
 * Merges a live page-1 snapshot into a map while removing items that were
 * present in the previous page-1 snapshot but deleted from Firestore.
 */
export function mergeCollectionPage<T extends { id: string }>(
  target: Map<string, T>,
  pageItems: T[],
  previousPageIds: Set<string>
): Set<string> {
  const nextPageIds = new Set<string>();
  for (const item of pageItems) {
    nextPageIds.add(item.id);
    target.set(item.id, item);
  }
  for (const oldId of previousPageIds) {
    if (!nextPageIds.has(oldId)) {
      target.delete(oldId);
    }
  }
  return nextPageIds;
}

export function upsertCollectionItems<T extends { id: string }>(
  target: Map<string, T>,
  items: T[]
): void {
  for (const item of items) {
    target.set(item.id, item);
  }
}

export function pruneCollectionItems(
  target: Map<string, unknown>,
  idsToRemove: Iterable<string>
): void {
  for (const id of idsToRemove) {
    target.delete(id);
  }
}
