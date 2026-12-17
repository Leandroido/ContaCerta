/**
 * Configuração e inicialização do Firebase (Auth e Firestore) para o ContaCerta.
 */
import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { recordErrorLog, registerCloudErrorWriter } from '@/src/services/errorLogService';

/** Estrutura esperada no arquivo local `firebase-applet-config.json`. */
interface FirebaseAppletConfigFile {
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
  firestoreDatabaseId?: string;
}

const configModules = import.meta.glob<{ default: FirebaseAppletConfigFile }>(
  '/firebase-applet-config.json',
  { eager: true }
);
const fileConfig: FirebaseAppletConfigFile =
  configModules['/firebase-applet-config.json']?.default ?? {};

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || fileConfig.apiKey || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || fileConfig.authDomain || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || fileConfig.projectId || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || fileConfig.storageBucket || '',
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || fileConfig.messagingSenderId || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || fileConfig.appId || '',
};

const app = initializeApp(firebaseConfig);
const databaseId =
  import.meta.env.VITE_FIREBASE_DATABASE_ID ||
  fileConfig.firestoreDatabaseId ||
  'ai-studio-27a80cb7-cec9-4d3a-ba69-6160b511c655';

function createFirestoreInstance() {
  if (typeof window === 'undefined') {
    return getFirestore(app, databaseId);
  }
  try {
    return initializeFirestore(
      app,
      {
        localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
        experimentalForceLongPolling: true,
      },
      databaseId
    );
  } catch {
    try {
      return initializeFirestore(
        app,
        {
          experimentalForceLongPolling: true,
        },
        databaseId
      );
    } catch {
      return getFirestore(app, databaseId);
    }
  }
}

export const db = createFirestoreInstance();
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

export function createFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): Error {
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

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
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
