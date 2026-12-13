import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getRedirectResult, onAuthStateChanged, signInWithRedirect, signOut, User } from 'firebase/auth';
import { auth, googleProvider } from '../firebase';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'foundersphinx@gmail.com';
interface BlogMfaSetup { secret: string; otpauthUrl: string; expiresIn: number }
interface FirebaseAuthContextValue {
  authReady: boolean; user: User | null; isAdmin: boolean; isBootstrappedAdmin: boolean;
  adminChecking: boolean; authError: string | null; signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>; completeTotp: (code: string) => Promise<void>;
  bootstrapPrimaryBlogAdmin: (setupToken: string) => Promise<BlogMfaSetup>;
  refreshAdminAccess: () => Promise<void>;
  beginTotpEnrollment: (setupToken: string) => Promise<BlogMfaSetup>;
  activateTotpEnrollment: (code: string) => Promise<string[]>; clearAuthError: () => void;
}
const FirebaseAuthContext = createContext<FirebaseAuthContextValue | null>(null);

async function authenticatedRequest(path: string, current: User, body?: unknown) {
  const token = await current.getIdToken();
  const response = await fetch(path, {
    method: body === undefined ? 'GET' : 'POST', credentials: 'same-origin',
    headers: { Authorization: `Bearer ${token}`, 'X-Portal-Request': '1', ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof data.error === 'string' ? data.error : 'Unable to verify blog administrator access.');
  return data;
}

export function FirebaseAuthProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isBootstrappedAdmin, setIsBootstrappedAdmin] = useState(false);
  const [adminChecking, setAdminChecking] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const checkAdmin = useCallback(async (current: User) => {
    const data = await authenticatedRequest('/api/admin/blog/me', current);
    setIsAdmin(data?.user?.uid === current.uid);
    setIsBootstrappedAdmin(Boolean(data?.isPrimaryAdmin));
    setAuthError(null);
  }, []);

  useEffect(() => {
    let active = true;
    void getRedirectResult(auth).catch((err: unknown) => {
      if (active) setAuthError(err instanceof Error ? err.message : 'Google sign-in could not be completed.');
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (next) => {
      if (!active) return;
      setUser(next); setIsAdmin(false); setIsBootstrappedAdmin(false); setAuthError(null);
      if (!next || !next.emailVerified) { setAdminChecking(false); setAuthReady(true); return; }
      setAdminChecking(true);
      try { await checkAdmin(next); }
      catch (err) { if (active) setAuthError(err instanceof Error ? err.message : 'Unable to verify administrator access.'); }
      finally { if (active) { setAdminChecking(false); setAuthReady(true); } }
    });
    return () => { active = false; unsubscribe(); };
  }, [checkAdmin]);

  const signInWithGoogle = async () => {
    setAuthError(null);
    try { await signInWithRedirect(auth, googleProvider); }
    catch (err) { setAuthError(err instanceof Error ? err.message : 'Unable to start Google sign-in.'); }
  };
  const completeTotp = async (code: string) => {
    if (!user) throw new Error('Sign in with Google first.');
    await authenticatedRequest('/api/admin/blog/mfa/verify', user, { code });
    await checkAdmin(user);
  };
  const bootstrapPrimaryBlogAdmin = async (setupToken: string) => {
    if (!user) throw new Error('Sign in with Google first.');
    return await authenticatedRequest('/api/admin/blog/bootstrap-primary', user, { setupToken }) as BlogMfaSetup;
  };
  const refreshAdminAccess = async () => {
    if (!user) throw new Error('Sign in with Google first.');
    await checkAdmin(user);
  };
  const beginTotpEnrollment = async (setupToken: string) => {
    if (!user) throw new Error('Sign in with Google first.');
    return await authenticatedRequest('/api/admin/blog/mfa/enroll/start', user, { setupToken }) as BlogMfaSetup;
  };
  const activateTotpEnrollment = async (code: string) => {
    if (!user) throw new Error('Sign in with Google first.');
    const result = await authenticatedRequest('/api/admin/blog/mfa/enroll/activate', user, { code }) as { recoveryCodes: string[] };
    return result.recoveryCodes;
  };
  const signOutUser = async () => {
    setAuthError(null);
    if (user) {
      try { await fetch('/api/admin/blog/mfa/logout', { method: 'POST', credentials: 'same-origin', headers: { Authorization: `Bearer ${await user.getIdToken()}`, 'X-Portal-Request': '1', 'X-CSRF-Token': decodeURIComponent(document.cookie.split(';').map((part) => part.trim()).find((part) => part.startsWith('admin_mfa_csrf='))?.slice('admin_mfa_csrf='.length) || '') } }); } catch { /* local sign-out still revokes the client session */ }
    }
    await signOut(auth);
  };

  return <FirebaseAuthContext.Provider value={{ authReady, user, isAdmin, isBootstrappedAdmin, adminChecking, authError, signInWithGoogle, signOutUser, completeTotp, bootstrapPrimaryBlogAdmin, refreshAdminAccess, beginTotpEnrollment, activateTotpEnrollment, clearAuthError: () => setAuthError(null) }}>{children}</FirebaseAuthContext.Provider>;
}

export function useFirebaseAuth() {
  const context = useContext(FirebaseAuthContext);
  if (!context) throw new Error('useFirebaseAuth must be used within a FirebaseAuthProvider');
  return context;
}
