/**
 * Configuração e inicialização do Firebase (Auth e Firestore) para o ContaCerta.
 *
 * Segurança e boas práticas para GitHub:
 * - Este módulo carrega as credenciais públicas de cliente prioritariamente de variáveis
 *   de ambiente (`VITE_FIREBASE_*`) ou do arquivo local `firebase-applet-config.json`
 *   (ignorado pelo `.gitignore` para evitar envio de chaves em repositórios públicos).
 * - Nenhum segredo privado de servidor (como chaves de API privadas ou senhas) deve
 *   ser armazenado neste arquivo.
 */
import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { recordErrorLog, registerCloudErrorWriter } from '@/src/lib/errorLog';

/** Estrutura esperada no arquivo local `firebase-applet-config.json`. */
interface FirebaseAppletConfigFile {
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
  measurementId?: string;
  firestoreDatabaseId?: string;
}

// Importação opcional via Vite glob: permite que o build funcione mesmo quando o arquivo JSON local não existir (ex.: clone limpo do GitHub).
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
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || fileConfig.measurementId || '',
};

const app = initializeApp(firebaseConfig);
const databaseId =
  import.meta.env.VITE_FIREBASE_DATABASE_ID ||
  fileConfig.firestoreDatabaseId ||
  'ai-studio-27a80cb7-cec9-4d3a-ba69-6160b511c655';

/**
 * Inicializa o Firestore no navegador com `experimentalForceLongPolling: true` para evitar
 * quedas e avisos de transporte no stream WebChannel (`RPC 'Listen' stream transport errored`)
 * atrás de proxies, iframes e redes instáveis.
 */
function createFirestoreInstance() {
  if (typeof window === 'undefined') {
    return getFirestore(app, databaseId);
  }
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

/** Instância principal do Firestore vinculada ao banco da aplicação. */
export const db = createFirestoreInstance();

/** Instância principal do Firebase Authentication. */
export const auth = getAuth(app);

// Registra o gravador remoto de logs de erro na subcoleção `errorLogs` da empresa ativa.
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

/** Provedor padrão de autenticação Google. */
export const googleProvider = new GoogleAuthProvider();

/** Escopos OAuth adicionais solicitados apenas quando o usuário opta por enviar convite via Gmail. */
export const SCOPES = ['https://www.googleapis.com/auth/gmail.send'];
export const gmailProvider = new GoogleAuthProvider();
for (const scope of SCOPES) {
  gmailProvider.addScope(scope);
}

/** Tipos de operação rastreados nos relatórios estruturados de erro do Firestore. */
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

/** Contexto estruturado anexado a falhas de leitura/escrita no Firestore. */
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
 * Monta e registra um erro detalhado de operação no Firestore, preservando o contexto
 * do usuário autenticado e gravando o evento no log de diagnóstico local/nuvem.
 */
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

/** Registra o erro estruturado do Firestore e interrompe o fluxo atual lançando exceção. */
export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  throw createFirestoreError(error, operationType, path);
}

/**
 * Verifica a conectividade ativa com o servidor do Firestore na inicialização
 * para identificar rapidamente estados offline ou falhas de configuração.
 */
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
