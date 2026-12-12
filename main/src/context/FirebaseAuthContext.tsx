import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'foundersphinx@gmail.com';

interface FirebaseAuthContextValue {
  authReady: boolean;
  user: User | null;
  isAdmin: boolean;
  isBootstrappedAdmin: boolean;
  adminChecking: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  clearAuthError: () => void;
}

const FirebaseAuthContext = createContext<FirebaseAuthContextValue | null>(null);

export function FirebaseAuthProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isBootstrappedAdmin, setIsBootstrappedAdmin] = useState(false);
  const [adminChecking, setAdminChecking] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      if (!active) return;
      setUser(nextUser);
      setAuthError(null);

      if (!nextUser || !nextUser.emailVerified) {
        setIsBootstrappedAdmin(false);
        setIsAdmin(false);
        setAdminChecking(false);
        setAuthReady(true);
        return;
      }

      const superAdmin = nextUser.email === BOOTSTRAPPED_ADMIN_EMAIL;
      setIsBootstrappedAdmin(superAdmin);

      if (superAdmin) {
        setIsAdmin(true);
        setAdminChecking(false);
        setAuthReady(true);
        return;
      }

      setAdminChecking(true);
      const path = `admins/${nextUser.uid}`;
      try {
        const snap = await getDoc(doc(db, 'admins', nextUser.uid));
        if (!active) return;
        setIsAdmin(snap.exists());
      } catch (err) {
        if (!active) return;
        setIsAdmin(false);
        handleFirestoreError(err, OperationType.GET, path);
      } finally {
        if (active) {
          setAdminChecking(false);
          setAuthReady(true);
        }
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const signInWithGoogle = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to complete Google sign-in.';
      if (!message.includes('popup-closed-by-user')) {
        setAuthError(message);
      }
    }
  };

  const signOutUser = async () => {
    setAuthError(null);
    await signOut(auth);
  };

  return (
    <FirebaseAuthContext.Provider
      value={{
        authReady,
        user,
        isAdmin,
        isBootstrappedAdmin,
        adminChecking,
        authError,
        signInWithGoogle,
        signOutUser,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
    </FirebaseAuthContext.Provider>
  );
}

export function useFirebaseAuth() {
  const ctx = useContext(FirebaseAuthContext);
  if (!ctx) {
    throw new Error('useFirebaseAuth must be used within a FirebaseAuthProvider');
  }
  return ctx;
}
