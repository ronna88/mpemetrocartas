import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth } from './firebase';

const INACTIVITY_LIMIT_MS = 60 * 60 * 1000;
const ACTIVITY_EVENTS = ['click', 'mousemove', 'keydown', 'scroll', 'touchstart'];

const EDITORS = (import.meta.env.VITE_EDITORS ?? '')
  .split(',')
  .map((email) => email.trim().toLowerCase())
  .filter(Boolean);

/**
 * Display role only: real permissions must be enforced by Firestore/Storage rules.
 * @param {string | null | undefined} email
 * @returns {'editor' | 'viewer'}
 */
const roleFor = (email) => (EDITORS.includes((email ?? '').toLowerCase()) ? 'editor' : 'viewer');

const AuthContext = createContext({ user: null, role: null, loading: true, logout: async () => {} });

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const timer = useRef(null);

  const logout = useCallback(() => signOut(auth), []);

  useEffect(
    () =>
      onAuthStateChanged(auth, (currentUser) => {
        setUser(currentUser);
        setLoading(false);
      }),
    []
  );

  useEffect(() => {
    if (!user) return undefined;
    const restart = () => {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        logout().catch((error) => console.error('Erro no logout por inatividade:', error));
      }, INACTIVITY_LIMIT_MS);
    };
    restart();
    ACTIVITY_EVENTS.forEach((name) => window.addEventListener(name, restart, { passive: true }));
    return () => {
      clearTimeout(timer.current);
      ACTIVITY_EVENTS.forEach((name) => window.removeEventListener(name, restart));
    };
  }, [user, logout]);

  const value = useMemo(
    () => ({ user, role: user ? roleFor(user.email) : null, loading, logout }),
    [user, loading, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
