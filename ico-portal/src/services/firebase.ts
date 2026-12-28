import { getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  getRedirectResult,
  sendEmailVerification,
  signOut,
  reload,
  type User,
} from 'firebase/auth';

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

type FirebasePublicConfig = {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
};

let authInstance: ReturnType<typeof getAuth> | null = null;
let authPromise: Promise<ReturnType<typeof getAuth>> | null = null;

async function getFirebaseAuth() {
  if (authInstance) return authInstance;
  if (!authPromise) {
    authPromise = fetch('/api/firebase-config', { headers: { 'X-Portal-Request': '1' } })
      .then(async (response) => {
        if (!response.ok) throw new Error('Firebase sign-in is not configured for this environment.');
        const config = await response.json() as FirebasePublicConfig;
        if (!config.apiKey || !config.projectId || !config.authDomain) {
          throw new Error('Firebase sign-in is not configured for this environment.');
        }
        const appName = 'sphinx-ico-portal';
        const app = getApps().find((item) => item.name === appName) ?? initializeApp(config, appName);
        authInstance = getAuth(app);
        return authInstance;
      }).catch((error) => {
        authPromise = null;
        throw error;
      });
  }
  return authPromise;
}

export const firebaseAuth = {
  get currentUser() {
    return authInstance?.currentUser ?? null;
  },
};

export async function beginGoogleSignIn(loginHint?: string) {
  const trimmed = loginHint?.trim();
  googleProvider.setCustomParameters(
    trimmed
      ? { prompt: 'select_account', login_hint: trimmed }
      : { prompt: 'select_account' }
  );
  return signInWithPopup(await getFirebaseAuth(), googleProvider);
}
export async function resolveGoogleRedirect() { return getRedirectResult(await getFirebaseAuth()); }
export async function sendVerificationEmail(user: User) { await sendEmailVerification(user); }
export async function refreshVerified(user: User) { await reload(user); return user.emailVerified; }
export async function firebaseIdToken(user: User) { return user.getIdToken(true); }
export async function firebaseSignOut() { await signOut(await getFirebaseAuth()); }
