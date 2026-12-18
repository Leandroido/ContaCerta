/**
 * Validadores de linhas de kits e detecção de referências circulares entre kits.
 */
import type { KitItem, KitItemInput, Product } from '@/src/types/ledger';
import { BLUEPRINT_LIMITS } from '@/src/utils/constants';

/** Detecta via busca em largura se adicionar um componente criaria ciclo entre kits. */
export function wouldCreateKitCycle(
  kitProductId: string | undefined,
  candidateComponentId: string,
  allKitItems: ReadonlyArray<Pick<KitItem, 'kitProductId' | 'componentProductId'>>
): boolean {
  if (!kitProductId || !candidateComponentId) return false;
  if (candidateComponentId === kitProductId) return true;

  const childrenByKit = new Map<string, string[]>();
  for (const item of allKitItems) {
    const list = childrenByKit.get(item.kitProductId) ?? [];
    list.push(item.componentProductId);
    childrenByKit.set(item.kitProductId, list);
  }

  const queue: string[] = [candidateComponentId];
  const visited = new Set<string>();

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    if (currentId === kitProductId) return true;
    if (visited.has(currentId)) continue;
    visited.add(currentId);
    const children = childrenByKit.get(currentId);
    if (children) {
      for (const childId of children) {
        if (!visited.has(childId)) queue.push(childId);
      }
    }
  }

  return false;
}

/** Valida composição, duplicidade, quantidades e ausência de ciclos nas linhas de um kit. */
export function validateKitLines(
  lines: KitItemInput[],
  productsById: Map<string, Product>,
  kitProductId?: string,
  allKitItems: ReadonlyArray<Pick<KitItem, 'kitProductId' | 'componentProductId'>> = []
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (lines.length === 0) {
    errors.push('Adicione os produtos que compõem o kit.');
  } else if (lines.length > BLUEPRINT_LIMITS.KIT_MAX_ITEMS) {
    errors.push(`Máximo de ${BLUEPRINT_LIMITS.KIT_MAX_ITEMS} produtos diferentes por kit.`);
  }

  const seenIds = new Set<string>();

  for (const line of lines) {
    if (!line.componentProductId || !BLUEPRINT_LIMITS.ID_PATTERN.test(line.componentProductId)) {
      errors.push('Selecione um produto válido em todas as linhas do kit.');
      break;
    }
    if (kitProductId && line.componentProductId === kitProductId) {
      errors.push('Um kit não pode conter a si mesmo.');
      break;
    }
    if (seenIds.has(line.componentProductId)) {
      errors.push('Não repita o mesmo produto no kit; ajuste a quantidade na linha correspondente.');
      break;
    }
    seenIds.add(line.componentProductId);

    const comp = productsById.get(line.componentProductId);
    if (!comp) {
      errors.push('Um dos produtos selecionados no kit não foi encontrado.');
      break;
    }
    if (comp.isKit && kitProductId && wouldCreateKitCycle(kitProductId, line.componentProductId, allKitItems)) {
      errors.push(`"${comp.name}" cria uma referência circular com este kit.`);
      break;
    }
    if (!Number.isFinite(line.quantity) || line.quantity <= 0 || line.quantity > BLUEPRINT_LIMITS.SALE_QTY_MAX) {
      errors.push(`Informe uma quantidade válida para "${comp.name}".`);
      break;
    }
  }

  return { valid: errors.length === 0, errors };
}
