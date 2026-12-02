import { initializeApp } from 'firebase/app';
import {
  Auth,
  browserLocalPersistence,
  browserPopupRedirectResolver,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
  inMemoryPersistence,
  setPersistence,
  User,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;

function createPersistentAuth(): Auth {
  if (typeof window === 'undefined') {
    return getAuth(app);
  }
  try {
    return initializeAuth(app, {
      persistence: [indexedDBLocalPersistence, browserLocalPersistence, inMemoryPersistence],
      popupRedirectResolver: browserPopupRedirectResolver,
    });
  } catch {
    return getAuth(app);
  }
}

export const auth = createPersistentAuth();
export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({ prompt: 'select_account' });

export function getFirebaseUserDisplayName(user: User): string {
  return (
    user.displayName?.trim() ||
    user.email?.split('@')[0]?.trim() ||
    `Player_${user.uid.slice(0, 6)}`
  );
}

export function isPopupFallbackErrorCode(code: string): boolean {
  return (
    code === 'auth/popup-blocked' ||
    code === 'auth/operation-not-supported-in-this-environment' ||
    code === 'auth/web-storage-unsupported'
  );
}

export async function completeGoogleRedirectSignIn(): Promise<{
  user: User | null;
  errorCode: string | null;
}> {
  if (typeof window === 'undefined') return { user: null, errorCode: null };
  try {
    const result = await getRedirectResult(auth);
    return { user: result?.user ?? null, errorCode: null };
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || 'auth/redirect-failed';
    return { user: null, errorCode: code };
  }
}

let persistencePromise: Promise<void> | null = null;

/**
 * Ensures Firebase Auth persistence is configured with durable storage across
 * page reloads and cross-tab sessions (IndexedDB -> localStorage -> in-memory fallback).
 */
export function ensureAuthPersistence(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (!persistencePromise) {
    persistencePromise = setPersistence(auth, indexedDBLocalPersistence)
      .catch(() => setPersistence(auth, browserLocalPersistence))
      .catch(() => setPersistence(auth, inMemoryPersistence))
      .then(() => undefined);
  }
  return persistencePromise;
}

/**
 * Awaits initial Firebase Auth hydration so reload checks do not treat a
 * still-hydrating persisted user as logged out.
 */
export async function waitForAuthReady(): Promise<User | null> {
  try {
    const readyFn = (auth as { authStateReady?: () => Promise<void> }).authStateReady;
    if (typeof readyFn === 'function') {
      await readyFn.call(auth);
    }
  } catch {
    // ignore hydration wait failures
  }
  return auth.currentUser;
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

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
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
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;

export async function testFirestoreConnection(): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
