/**
 * Funções puras de chave de deduplicação e controle de tarefas em voo para produtos/kits.
 */
import type {
  KitItemInput,
  KitPricingMode,
  ProductInput,
  RecipeItemInput,
} from '@/src/types/ledger';

/** Gera chave determinística para deduplicar criação simultânea de produto simples. */
export function buildProductDedupeKey(input: ProductInput): string {
  return `prod:${input.name.trim().toLowerCase()}:${(input.sku || '').trim().toLowerCase()}:${input.unitPriceCents}:${input.costPriceCents ?? 'nocost'}`;
}

/** Gera chave determinística para deduplicar criação simultânea de produto com receita. */
export function buildRecipeProductDedupeKey(opts: {
  productId?: string;
  product: ProductInput;
  recipeItems: RecipeItemInput[];
  recipeYield: number;
}): string | null {
  if (opts.productId) return null;
  const itemsSig = opts.recipeItems
    .map((i) => `${i.ingredientId}_${i.quantity}_${i.unit}`)
    .sort()
    .join(';');
  return `recipe:${opts.product.name.trim().toLowerCase()}:${(opts.product.sku || '').trim().toLowerCase()}:${opts.product.unitPriceCents}:${opts.recipeYield}:${itemsSig}`;
}

/** Gera chave determinística para deduplicar criação simultânea de kit. */
export function buildKitProductDedupeKey(opts: {
  productId?: string;
  name: string;
  sku: string;
  pricingMode: KitPricingMode;
  unitPriceCents: number;
  items: KitItemInput[];
  ingredientItems?: RecipeItemInput[];
}): string | null {
  if (opts.productId) return null;
  const kitSig = opts.items
    .map((i) => `${i.componentProductId}_${i.quantity}`)
    .sort()
    .join(';');
  const ingSig = (opts.ingredientItems || [])
    .map((i) => `${i.ingredientId}_${i.quantity}_${i.unit}`)
    .sort()
    .join(';');
  return `kit:${opts.name.trim().toLowerCase()}:${(opts.sku || '').trim().toLowerCase()}:${opts.pricingMode}:${opts.unitPriceCents}:${kitSig}:${ingSig}`;
}

/** Reaproveita uma Promise em voo com a mesma chave por uma janela curta para evitar duplicações. */
export function runDeduplicatedTask(
  inFlightMap: Map<string, Promise<string>>,
  dedupeKey: string | null,
  runner: () => Promise<string>,
  cleanupDelayMs = 3000
): Promise<string> {
  if (!dedupeKey) return runner();
  const existing = inFlightMap.get(dedupeKey);
  if (existing) return existing;

  const task = runner();
  inFlightMap.set(dedupeKey, task);
  task.then(
    () => {
      setTimeout(() => {
        if (inFlightMap.get(dedupeKey) === task) inFlightMap.delete(dedupeKey);
      }, cleanupDelayMs);
    },
    () => {
      if (inFlightMap.get(dedupeKey) === task) inFlightMap.delete(dedupeKey);
    }
  );
  return task;
}
