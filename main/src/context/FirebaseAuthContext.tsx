import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import {
  clearHardenedSessionToken,
  setHardenedSessionToken,
  subscribeHardenedSessionLost,
} from '../lib/hardenedAuthSession';
import {
  hardenedAuthService,
  type HardenedAuthStatus,
} from '../services/hardenedAuthService';

interface FirebaseAuthContextValue {
  authReady: boolean;
  user: User | null;
  hardenedReady: boolean;
  hardenedStatus: HardenedAuthStatus | null;
  isOwner: boolean;
  authError: string | null;
  authErrorCode: string | null;
  clearAuthError: () => void;
  refreshHardenedStatus: (overrideUser?: User | null) => Promise<void>;
  setSessionUnlocked: (token: string) => Promise<void>;
  signInWithGoogle: (loginHint?: string) => Promise<void>;
  signInWithGoogleRedirect: (loginHint?: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  refreshVerification: () => Promise<boolean>;
  lockSession: () => Promise<void>;
  signOutUser: () => Promise<void>;
}

const FirebaseAuthContext = createContext<FirebaseAuthContextValue | null>(null);

function getFirebaseErrorCode(err: unknown): string | null {
  if (err && typeof err === 'object' && 'code' in err && typeof err.code === 'string') {
    return err.code;
  }
  return null;
}

function configureGoogleProvider(loginHint?: string) {
  const trimmedHint = loginHint?.trim();
  googleProvider.setCustomParameters(
    trimmedHint
      ? { prompt: 'select_account', login_hint: trimmedHint }
      : { prompt: 'select_account' }
  );
}

export function FirebaseAuthProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [hardenedReady, setHardenedReady] = useState(false);
  const [hardenedStatus, setHardenedStatus] = useState<HardenedAuthStatus | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authErrorCode, setAuthErrorCode] = useState<string | null>(null);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
    setAuthErrorCode(null);
  }, []);

  const refreshHardenedStatus = useCallback(async (overrideUser?: User | null) => {
    const target = overrideUser === undefined ? auth.currentUser : overrideUser;
    if (!target || !target.emailVerified) {
      setHardenedStatus(null);
      setHardenedReady(true);
      return;
    }
    try {
      const status = await hardenedAuthService.getStatus(target);
      setHardenedStatus(status);
      setAuthError(null);
      setAuthErrorCode(null);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to reach authentication service.');
      setAuthErrorCode(null);
      setHardenedStatus(null);
    } finally {
      setHardenedReady(true);
    }
  }, []);

  useEffect(() => {
    return subscribeHardenedSessionLost(() => {
      setHardenedStatus((prev) => (prev ? { ...prev, sessionValid: false } : null));
    });
  }, []);

  useEffect(() => {
    let active = true;
    // Complete any pending Google sign-in redirect flow (used when popups are blocked).
    void getRedirectResult(auth).catch((err: unknown) => {
      if (!active) return;
      const code = getFirebaseErrorCode(err);
      setAuthErrorCode(code);
      setAuthError(err instanceof Error ? err.message : 'Google sign-in could not be completed.');
    });

    const unsubscribe = onAuthStateChanged(auth, async (next) => {
      if (!active) return;
      setUser(next);
      if (next) {
        setAuthError(null);
        setAuthErrorCode(null);
      }
      if (!next) {
        clearHardenedSessionToken();
        setHardenedStatus(null);
        setHardenedReady(true);
        setAuthReady(true);
        return;
      }
      setAuthReady(true);
      if (!next.emailVerified) {
        setHardenedStatus(null);
        setHardenedReady(true);
        return;
      }
      setHardenedReady(false);
      await refreshHardenedStatus(next);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [refreshHardenedStatus]);

  const setSessionUnlocked = async (token: string) => {
    setHardenedSessionToken(token);
    await refreshHardenedStatus();
  };

  const signInWithGoogleRedirect = async (loginHint?: string) => {
    clearAuthError();
    configureGoogleProvider(loginHint);
    try {
      await signInWithRedirect(auth, googleProvider);
    } catch (err) {
      setAuthErrorCode(getFirebaseErrorCode(err));
      setAuthError(err instanceof Error ? err.message : 'Google sign-in could not be completed.');
    }
  };

  const signInWithGoogle = async (loginHint?: string) => {
    clearAuthError();
    configureGoogleProvider(loginHint);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = getFirebaseErrorCode(err);
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment'
      ) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          setAuthErrorCode(getFirebaseErrorCode(redirectErr) ?? code);
          setAuthError(
            redirectErr instanceof Error
              ? redirectErr.message
              : 'Google sign-in could not be completed.'
          );
          return;
        }
      }
      setAuthErrorCode(code);
      setAuthError(err instanceof Error ? err.message : 'Google sign-in could not be completed.');
    }
  };

  const resetPassword = async (email: string) => {
    clearAuthError();
    await sendPasswordResetEmail(auth, email.trim());
  };

  const resendVerification = async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
  };

  const refreshVerification = async () => {
    if (!auth.currentUser) return false;
    await reload(auth.currentUser);
    const verified = auth.currentUser.emailVerified;
    if (verified) {
      await auth.currentUser.getIdToken(true);
      await refreshHardenedStatus(auth.currentUser);
    }
    return verified;
  };

  const lockSession = async () => {
    const current = auth.currentUser;
    if (current) {
      try {
        await hardenedAuthService.logout(current);
      } catch {
        // Always clear local memory token
      }
    }
    clearHardenedSessionToken();
    setHardenedStatus((prev) => (prev ? { ...prev, sessionValid: false } : null));
  };

  const signOutUser = async () => {
    await lockSession();
    await signOut(auth);
  };

  return (
    <FirebaseAuthContext.Provider
      value={{
        authReady,
        user,
        hardenedReady,
        hardenedStatus,
        isOwner: Boolean(hardenedStatus?.isOwner),
        authError,
        authErrorCode,
        clearAuthError,
        refreshHardenedStatus,
        setSessionUnlocked,
        signInWithGoogle,
        signInWithGoogleRedirect,
        resetPassword,
        resendVerification,
        refreshVerification,
        lockSession,
        signOutUser,
      }}
    >
      {children}
    </FirebaseAuthContext.Provider>
  );
}

export function useFirebaseAuth() {
  const ctx = useContext(FirebaseAuthContext);
  if (!ctx) throw new Error('useFirebaseAuth must be used inside FirebaseAuthProvider');
  return ctx;
}
