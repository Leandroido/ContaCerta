import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore, serverTimestamp, setDoc } from 'firebase/firestore';
import firebaseConfig from '@/firebase-applet-config.json';
import { recordErrorLog, registerCloudErrorWriter } from '@/src/lib/errorLog';

const app = initializeApp(firebaseConfig);
const typedConfig = firebaseConfig as typeof firebaseConfig & { firestoreDatabaseId?: string };
const databaseId = typedConfig.firestoreDatabaseId || 'ai-studio-27a80cb7-cec9-4d3a-ba69-6160b511c655';

export const db = getFirestore(app, databaseId);
export const auth = getAuth(app);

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

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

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

export function createFirestoreError(error: unknown, operationType: OperationType, path: string | null): Error {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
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
    ownerId: auth.currentUser?.uid,
    userEmail: auth.currentUser?.email,
  });
  return new Error(serialized);
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  throw createFirestoreError(error, operationType, path);
}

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
