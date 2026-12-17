import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../services/api';

export interface User {
  email: string;
  name: string;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, pass: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const TOKEN_KEY = 'gafinan_token';
const USER_KEY = 'gafinan_user';

const SESSION_CACHE_KEYS = [
  'financontrol_accounts',
  'financontrol_credit_cards',
  'financontrol_transactions',
  'financontrol_categories',
  'financontrol_imputation_types',
  'financontrol_datemode',
  'ga_finan_bank_reconciliation',
];

const purgeSessionCache = () => {
  for (const key of SESSION_CACHE_KEYS) {
    try {
      localStorage.removeItem(key);
    } catch {}
  }
};

const safeSetAuthStorage = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Si el almacenamiento local está lleno, purgar la caché de datos y reintentar
    purgeSessionCache();
    try {
      localStorage.setItem(key, value);
    } catch (retryErr) {
      console.warn(`No se pudo guardar ${key} en localStorage:`, retryErr);
    }
  }
};

function decodeLocalToken(token: string | null): { valid: boolean; user?: User } {
  if (!token) return { valid: false };
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return { valid: false };
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const decoded = JSON.parse(atob(base64));
    if (decoded.exp && decoded.exp < Date.now()) {
      return { valid: false };
    }
    if (decoded.email) {
      const userName = String(decoded.email).split('@')[0];
      const formattedName = userName.charAt(0).toUpperCase() + userName.slice(1);
      return {
        valid: true,
        user: { email: decoded.email, name: formattedName },
      };
    }
    return { valid: true };
  } catch {
    return { valid: false };
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialToken = localStorage.getItem(TOKEN_KEY);
  const localTokenInfo = decodeLocalToken(initialToken);

  const [user, setUser] = useState<User | null>(() => {
    if (!localTokenInfo.valid) return null;
    try {
      const saved = localStorage.getItem(USER_KEY);
      if (saved) return JSON.parse(saved);
    } catch {}
    return localTokenInfo.user || null;
  });
  const [token, setToken] = useState<string | null>(() => (localTokenInfo.valid ? initialToken : null));
  // Renderizar de inmediato sin bloquear la UI si ya existe una sesión local vigente
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Check token validity in background on startup
  useEffect(() => {
    async function verifySession() {
      const savedToken = localStorage.getItem(TOKEN_KEY);
      if (!savedToken) {
        setIsLoading(false);
        return;
      }

      const localCheck = decodeLocalToken(savedToken);
      if (!localCheck.valid) {
        logout();
        setIsLoading(false);
        return;
      }

      try {
        const res = await api.auth.verify(savedToken);
        if (res.success && res.user) {
          setUser(res.user);
          safeSetAuthStorage(USER_KEY, JSON.stringify(res.user));
        } else {
          logout();
        }
      } catch (err: any) {
        const msg = String(err?.message || '');
        if (msg.includes('401') || msg.toLowerCase().includes('inválido') || msg.toLowerCase().includes('expirado')) {
          console.warn('Sesión no válida o expirada:', err);
          logout();
        } else {
          console.warn('No se pudo verificar sesión en red (usando sesión local en caché):', err);
        }
      } finally {
        setIsLoading(false);
      }
    }

    verifySession();
  }, []);

  const login = async (email: string, pass: string) => {
    const res = await api.auth.login(email, pass);
    if (res.success && res.token) {
      purgeSessionCache();
      setToken(res.token);
      setUser(res.user);
      safeSetAuthStorage(TOKEN_KEY, res.token);
      safeSetAuthStorage(USER_KEY, JSON.stringify(res.user));
    }
  };

  const logout = () => {
    try {
      api.auth.logout().catch(() => {});
    } finally {
      setToken(null);
      setUser(null);
      try {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
      } catch {}
      purgeSessionCache();
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!token && !!user,
        isLoading,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe ser usado dentro de un AuthProvider');
  }
  return context;
}
