/**
 * Validadores e resolvedores de rótulos para formas de pagamento dinâmicas da empresa.
 */
import type {
  PaymentMethod,
  WorkspacePaymentMethod,
  WorkspacePaymentMethodInput,
} from '@/src/types/ledger';
import {
  BLUEPRINT_LIMITS,
  DEFAULT_PAYMENT_METHODS,
  PAYMENT_METHOD_LABELS,
} from '@/src/utils/constants';

/** Normaliza um nome ou sigla livre para um código seguro de forma de pagamento (ex.: `vale_refeicao`). */
export function normalizePaymentMethodCode(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[\s./]+/g, '_')
    .replace(/[^a-z0-9_-]/g, '')
    .replace(/^[_-]+|[_-]+$/g, '')
    .slice(0, BLUEPRINT_LIMITS.PAYMENT_METHOD_CODE_MAX);
}

/** Verifica se o código de forma de pagamento atende ao contrato do Firestore. */
export function isValidPaymentMethodCode(code: string): boolean {
  if (typeof code !== 'string') return false;
  const trimmed = code.trim();
  return (
    trimmed.length >= 1 &&
    trimmed.length <= BLUEPRINT_LIMITS.PAYMENT_METHOD_CODE_MAX &&
    BLUEPRINT_LIMITS.PAYMENT_METHOD_CODE_PATTERN.test(trimmed)
  );
}

/** Valida cadastro ou edição de uma forma de pagamento dinâmica no banco da empresa. */
export function validatePaymentMethodInput(
  input: WorkspacePaymentMethodInput,
  existingMethods: ReadonlyArray<WorkspacePaymentMethod> = [],
  ignoreMethodId?: string
): { valid: boolean; errors: string[]; sanitized: { code: string; label: string; active: boolean } } {
  const errors: string[] = [];
  const label = (input.label ?? '').trim().slice(0, BLUEPRINT_LIMITS.PAYMENT_METHOD_LABEL_MAX);
  const rawCode = (input.code ?? '').trim() || label;
  const code = normalizePaymentMethodCode(rawCode);
  const active = input.active !== false;

  if (!label) {
    errors.push('Informe o nome da forma de pagamento (ex.: Pix, Cartão de Crédito).');
  }
  if (!isValidPaymentMethodCode(code)) {
    errors.push('Informe um código válido usando letras minúsculas, números, _ ou -.');
  }
  if (code && existingMethods.some((m) => m.id !== ignoreMethodId && m.code.trim().toLowerCase() === code)) {
    errors.push(`Já existe uma forma de pagamento com o código "${code}".`);
  }
  if (
    label &&
    existingMethods.some((m) => m.id !== ignoreMethodId && m.label.trim().toLowerCase() === label.toLowerCase())
  ) {
    errors.push(`A forma de pagamento "${label}" já está cadastrada.`);
  }

  return { valid: errors.length === 0, errors, sanitized: { code, label, active } };
}

/** Mescla formas de pagamento do banco com contingência padrão caso o catálogo ainda não tenha sido importado. */
export function mergePaymentMethodOptions(
  dbMethods: ReadonlyArray<WorkspacePaymentMethod> = [],
  includeInactive: boolean = false
): Array<{ code: PaymentMethod; label: string; active: boolean }> {
  if (dbMethods.length > 0) {
    return dbMethods
      .filter((m) => includeInactive || m.active)
      .map((m) => ({ code: m.code, label: m.label, active: m.active }))
      .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
  }
  return DEFAULT_PAYMENT_METHODS.map((m) => ({ ...m }));
}

/** Resolve o rótulo amigável de uma forma de pagamento priorizando os registros editáveis do banco. */
export function getPaymentMethodLabel(
  code: string,
  dbMethods: ReadonlyArray<Pick<WorkspacePaymentMethod, 'code' | 'label'>> = []
): string {
  const normalized = (code ?? '').trim().toLowerCase();
  if (!normalized) return 'Outro';
  const fromDb = dbMethods.find((m) => m.code.trim().toLowerCase() === normalized);
  if (fromDb && fromDb.label.trim()) {
    return fromDb.label.trim();
  }
  return PAYMENT_METHOD_LABELS[normalized] ?? code;
}
