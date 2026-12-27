import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithRedirect,
  getRedirectResult,
  sendEmailVerification,
  signOut,
  reload,
  type User,
} from 'firebase/auth';
import config from '../../../main/firebase-applet-config.json';

const app = initializeApp(config, 'sphinx-ico-portal');
export const firebaseAuth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export async function beginGoogleSignIn(loginHint?: string) {
  const trimmed = loginHint?.trim();
  googleProvider.setCustomParameters(
    trimmed
      ? { prompt: 'select_account', login_hint: trimmed }
      : { prompt: 'select_account' }
  );
  await signInWithRedirect(firebaseAuth, googleProvider);
}
export async function resolveGoogleRedirect() { return getRedirectResult(firebaseAuth); }
export async function sendVerificationEmail(user: User) { await sendEmailVerification(user); }
export async function refreshVerified(user: User) { await reload(user); return user.emailVerified; }
export async function firebaseIdToken(user: User) { return user.getIdToken(true); }
export async function firebaseSignOut() { await signOut(firebaseAuth); }
