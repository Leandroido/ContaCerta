/**
 * Serviço de criação unitária e em lote de ingredientes com histórico de preços inicial.
 */
import { handleFirestoreError, OperationType } from '@/src/services/firebase';
import { commitChunkedOps, type LedgerBatchOp } from '@/src/services/firestoreMappers';
import { buildIngredientCreationPayload } from '@/src/services/ledger/ingredients/ingredientPayloadBuilders';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import type { Ingredient, IngredientInput, IngredientPriceHistoryEntry } from '@/src/types/ledger';
import { validateIngredientInput } from '@/src/utils/ledger';

/** Cria um novo ingrediente com registro inicial no histórico de preços. */
export async function createIngredientRecord(
  ctx: LedgerSessionCtx,
  input: IngredientInput
): Promise<string> {
  const check = validateIngredientInput(input);
  if (!check.valid) throw new Error(check.errors[0]);

  const basePath = `workspaces/${ctx.workspaceId}`;
  const built = buildIngredientCreationPayload(basePath, ctx.uid, check.sanitized, Date.now());

  try {
    await commitChunkedOps(built.ops);
    ctx.maps.ingredients.set(built.localIngredient.id, built.localIngredient);
    ctx.maps.ingredientPriceHistory.set(built.localHistory.id, built.localHistory);
    ctx.emitters.ingredients();
    ctx.emitters.ingredientPriceHistory();
    return built.localIngredient.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${basePath}/ingredients/${built.localIngredient.id}`);
  }
}

/** Cadastra até 50 ingredientes em lote com seu histórico de preços inicial. */
export async function createIngredientsBatchRecords(
  ctx: LedgerSessionCtx,
  inputs: IngredientInput[]
): Promise<string[]> {
  if (!inputs || inputs.length === 0) {
    throw new Error('Informe pelo menos um ingrediente para cadastrar.');
  }
  if (inputs.length > 50) {
    throw new Error('Cadastre no máximo 50 ingredientes por lote.');
  }

  const sanitizedList = inputs.map((input, idx) => {
    const check = validateIngredientInput(input);
    if (!check.valid) throw new Error(`Ingrediente ${idx + 1}: ${check.errors[0]}`);
    return check.sanitized;
  });

  const basePath = `workspaces/${ctx.workspaceId}`;
  const now = Date.now();
  const ops: LedgerBatchOp[] = [];
  const localIngredients: Ingredient[] = [];
  const localHistories: IngredientPriceHistoryEntry[] = [];

  for (const sanitized of sanitizedList) {
    const built = buildIngredientCreationPayload(basePath, ctx.uid, sanitized, now);
    ops.push(...built.ops);
    localIngredients.push(built.localIngredient);
    localHistories.push(built.localHistory);
  }

  try {
    await commitChunkedOps(ops);
    for (const ing of localIngredients) ctx.maps.ingredients.set(ing.id, ing);
    for (const hist of localHistories) ctx.maps.ingredientPriceHistory.set(hist.id, hist);
    ctx.emitters.ingredients();
    ctx.emitters.ingredientPriceHistory();
    return localIngredients.map((ing) => ing.id);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${basePath}/ingredients`);
  }
}
