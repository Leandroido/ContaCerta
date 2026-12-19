/**
 * Configuração, instâncias principais (Auth/Firestore) e diagnósticos do Firebase para o ContaCerta.
 */
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, serverTimestamp, setDoc } from 'firebase/firestore';
import { registerCloudErrorWriter } from '@/src/services/errorLogService';
import { initializeFirebaseAppAndDb } from '@/src/services/firebaseClient/firebaseConfig';
import {
  buildFirestoreError,
  OperationType,
  type FirestoreErrorInfo,
} from '@/src/services/firebaseClient/firestoreErrors';

const { app, db } = initializeFirebaseAppAndDb();
const auth = getAuth(app);

export { db, auth, OperationType };
export type { FirestoreErrorInfo };

registerCloudErrorWriter(async (entry) => {
  if (!auth.currentUser?.emailVerified) return;
  if (auth.currentUser.uid !== entry.ownerId) return;
  await setDoc(doc(db, 'workspaces', entry.workspaceId, 'errorLogs', entry.id), {
    ownerId: entry.ownerId,
    userEmail: entry.userEmail,
    source: entry.source,
    operation: entry.operation,
    path: entry.path,
    message: entry.message,
    details: entry.details,
    buildId: entry.buildId,
    createdAt: serverTimestamp(),
  });
});

export const googleProvider = new GoogleAuthProvider();

export const SCOPES = ['https://www.googleapis.com/auth/gmail.send'];
export const gmailProvider = new GoogleAuthProvider();
for (const scope of SCOPES) {
  gmailProvider.addScope(scope);
}

/** Constrói um `Error` padronizado com metadados de autenticação e caminho do Firestore. */
export function createFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): Error {
  return buildFirestoreError(error, operationType, path, auth.currentUser);
}

/** Registra e relança erro estruturado para falhas de leitura ou escrita no Firestore. */
export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  throw createFirestoreError(error, operationType, path);
}

/** Valida conectividade ativa com o servidor Firestore após autenticação. */
export async function testConnection(): Promise<void> {
  if (!auth.currentUser) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Verifique sua configuração do Firebase: o cliente está offline.');
    }
  }
}
