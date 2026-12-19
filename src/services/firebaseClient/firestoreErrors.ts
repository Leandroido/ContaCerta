/**
 * Estruturação e registro auditável de erros de operações do Firestore.
 */
import type { User } from 'firebase/auth';
import { recordErrorLog } from '@/src/services/errorLogService';

/** Tipo da operação Firestore em que ocorreu falha de permissão ou consulta. */
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

/** Payload JSON padronizado exigido para diagnóstico de regras de segurança no Firestore. */
export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

/**
 * Monta erro JSON estruturado com contexto de autenticação e registra o evento no log local/nuvem.
 */
export function buildFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
  currentUser: User | null
): Error {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid,
      email: currentUser?.email,
      emailVerified: currentUser?.emailVerified,
      isAnonymous: currentUser?.isAnonymous,
      tenantId: currentUser?.tenantId,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  const serialized = JSON.stringify(errInfo);
  console.error('Firestore Error: ', serialized);
  recordErrorLog({
    source: 'firestore',
    operation: operationType,
    path,
    message: errInfo.error,
    details: error instanceof Error ? (error.stack ?? '') : '',
    ownerId: currentUser?.uid,
    userEmail: currentUser?.email,
  });
  return new Error(serialized);
}
