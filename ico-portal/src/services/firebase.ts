import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  signInWithRedirect, getRedirectResult, sendEmailVerification, sendPasswordResetEmail,
  signOut, reload, type User } from 'firebase/auth';
import config from '../../../main/firebase-applet-config.json';

const app = initializeApp(config, 'sphinx-ico-portal');
export const firebaseAuth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export async function signInEmail(email: string, password: string) {
  return signInWithEmailAndPassword(firebaseAuth, email.trim(), password);
}
export async function registerEmail(email: string, password: string) {
  const credential = await createUserWithEmailAndPassword(firebaseAuth, email.trim(), password);
  await sendEmailVerification(credential.user, { url: `${window.location.origin}/login?verify=1`, handleCodeInApp: false });
  return credential.user;
}
export async function beginGoogleSignIn() { await signInWithRedirect(firebaseAuth, googleProvider); }
export async function resolveGoogleRedirect() { return getRedirectResult(firebaseAuth); }
export async function sendVerificationEmail(user: User) { await sendEmailVerification(user); }
export async function sendFirebasePasswordReset(email: string) {
  await sendPasswordResetEmail(firebaseAuth, email.trim(), { url: `${window.location.origin}/login?reset=1` });
}
export async function refreshVerified(user: User) { await reload(user); return user.emailVerified; }
export async function firebaseIdToken(user: User) { return user.getIdToken(true); }
export async function firebaseSignOut() { await signOut(firebaseAuth); }

