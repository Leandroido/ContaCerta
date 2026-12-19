/**
 * Constantes de papéis RBAC, formas de pagamento padrão e re-exportações centrais de domínio.
 */
import type { PaymentMethod, WorkspaceRole } from '@/src/types/ledger';

export { BLUEPRINT_LIMITS } from '@/src/utils/blueprintLimits';
export {
  DEFAULT_BASIC_UNIT_ORDER,
  DEFAULT_BASIC_UNITS,
  DEFAULT_CATEGORY_NAMES,
  isValidKitPricingMode,
  KIT_PRICING_MODE_LABELS,
  MEASURE_UNITS,
  PRODUCT_UNITS,
  VALID_MEASURE_UNITS,
} from '@/src/utils/catalogDefaults';

/** E-mail bootstrap de contingência do administrador Master caso não haja variável de ambiente ou lista carregada. */
export const MASTER_USER_EMAIL = 'leandrocarvalhojulio@gmail.com';

/** Rótulos em português dos papéis de acesso da equipe na empresa. */
export const WORKSPACE_ROLE_LABELS: Record<WorkspaceRole, string> = {
  admin: 'Administrador',
  operator: 'Operador',
  viewer: 'Visualizador',
};

/** Indica se o papel informado possui permissão de escrita nos dados da empresa. */
export function canEditWorkspaceData(role: WorkspaceRole): boolean {
  return role === 'admin' || role === 'operator';
}

/** Indica se o papel informado corresponde ao perfil administrativo completo da empresa. */
export function isAdminRole(role: WorkspaceRole): boolean {
  return role === 'admin';
}

/** Rótulos de contingência para códigos padrão de pagamento caso a empresa ainda não tenha migrado para o banco. */
export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  dinheiro: 'Dinheiro',
  pix: 'Pix',
  cartao: 'Cartão',
  transferencia: 'Transferência',
  outro: 'Outro',
};

/** Formas de pagamento padrão semeadas na criação da empresa ou via importação manual. */
export const DEFAULT_PAYMENT_METHODS: ReadonlyArray<{ code: PaymentMethod; label: string; active: boolean }> = [
  { code: 'dinheiro', label: 'Dinheiro', active: true },
  { code: 'pix', label: 'Pix', active: true },
  { code: 'cartao', label: 'Cartão', active: true },
  { code: 'transferencia', label: 'Transferência', active: true },
  { code: 'outro', label: 'Outro', active: true },
];

/** Lista de códigos padrão de formas de pagamento. */
export const VALID_PAYMENT_METHODS: readonly PaymentMethod[] = DEFAULT_PAYMENT_METHODS.map((m) => m.code);
