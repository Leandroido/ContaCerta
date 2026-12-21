export const FIRESTORE_PAGE_SIZE = 500;
export const FIRESTORE_MAX_PAGES = 10;
export const FIRESTORE_RECENT_LIMIT = 50;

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
