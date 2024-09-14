import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useRef,
} from 'react';
import { getAuth, onAuthStateChanged, signOut } from 'firebase/auth';
import { auth } from './firebase';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);
  const inactivityTimeout = useRef(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        const editors = import.meta.env.VITE_EDITORS.split(',');
        if (editors.includes(currentUser.email)) {
          setRole('editor');
        } else {
          setRole('viewer');
        }
        startInactivityTimer();
      } else {
        clearInactivityTimer();
        setRole(null);
      }
    });

    return () => unsubscribe();
  }, []);

  const startInactivityTimer = () => {
    clearInactivityTimer();
    inactivityTimeout.current = setTimeout(() => {
      logout();
    }, 3600000); // 1 hora em milissegundos
  };

  const clearInactivityTimer = () => {
    if (inactivityTimeout.current) {
      clearTimeout(inactivityTimeout.current);
    }
  };

  const resetInactivityTimer = () => {
    if (user) {
      startInactivityTimer();
    }
  };

  const logout = async () => {
    await signOut(auth);
  };

  useEffect(() => {
    const events = ['click', 'mousemove', 'keydown', 'scroll', 'touchstart'];
    const resetTimer = () => resetInactivityTimer();

    events.forEach((event) => {
      window.addEventListener(event, resetTimer);
    });

    return () => {
      events.forEach((event) => {
        window.removeEventListener(event, resetTimer);
      });
    };
  }, [user]);

  return (
    <AuthContext.Provider value={{ user, role, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  return useContext(AuthContext);
};
