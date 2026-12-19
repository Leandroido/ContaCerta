/**
 * Resolução de configuração e inicialização resiliente do app Firebase e do Firestore.
 */
import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';

/** Estrutura esperada no arquivo local `firebase-applet-config.json`. */
export interface FirebaseAppletConfigFile {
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

/** Resolve as credenciais públicas do projeto Firebase priorizando variáveis `VITE_`. */
export function resolveFirebaseOptions(fileOverride?: FirebaseAppletConfigFile) {
  const fileConfig: FirebaseAppletConfigFile =
    fileOverride ?? configModules['/firebase-applet-config.json']?.default ?? {};

  const firebaseConfig = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY || fileConfig.apiKey || '',
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || fileConfig.authDomain || '',
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || fileConfig.projectId || '',
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || fileConfig.storageBucket || '',
    messagingSenderId:
      import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || fileConfig.messagingSenderId || '',
    appId: import.meta.env.VITE_FIREBASE_APP_ID || fileConfig.appId || '',
  };

  const databaseId =
    import.meta.env.VITE_FIREBASE_DATABASE_ID ||
    fileConfig.firestoreDatabaseId ||
    'ai-studio-27a80cb7-cec9-4d3a-ba69-6160b511c655';

  return { firebaseConfig, databaseId };
}

/** Inicializa o Firestore com cache offline multi-aba e fallback para long polling quando necessário. */
export function createFirestoreInstance(app: FirebaseApp, databaseId: string): Firestore {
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
      return initializeFirestore(app, { experimentalForceLongPolling: true }, databaseId);
    } catch {
      return getFirestore(app, databaseId);
    }
  }
}

/** Inicializa `FirebaseApp` e `Firestore` com a configuração resolvida do ambiente. */
export function initializeFirebaseAppAndDb() {
  const { firebaseConfig, databaseId } = resolveFirebaseOptions();
  const app = initializeApp(firebaseConfig);
  const db = createFirestoreInstance(app, databaseId);
  return { app, db };
}
