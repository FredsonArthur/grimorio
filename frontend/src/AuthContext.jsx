import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from './api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let ativo = true;

    api('/auth/me')
      .then((data) => {
        if (ativo) setUser(data.user);
      })
      .catch(() => {
        if (ativo) setUser(null);
      })
      .finally(() => {
        if (ativo) setLoading(false);
      });

    return () => {
      ativo = false;
    };
  }, []);

  useEffect(() => {
    const onUnauthorized = () => {
      setUser(null);
      setLoading(false);
      const publicPaths = ['/login', '/cadastro', '/verificar-email', '/esqueci-senha', '/redefinir-senha'];
      if (!publicPaths.includes(window.location.pathname)) {
        window.location.replace('/login');
      }
    };

    window.addEventListener('auth:unauthorized', onUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', onUnauthorized);
  }, []);

  const login = useCallback(async (email, password) => {
    const data = await api('/auth/login', { method: 'POST', body: { email, password } });
    setUser(data.user);
  }, []);

  // O cadastro não loga: a pessoa precisa confirmar o e-mail antes de entrar
  const register = useCallback(async (name, email, password) => {
    return api('/auth/register', { method: 'POST', body: { name, email, password } });
  }, []);

  const logout = useCallback(async () => {
    try {
      await api('/auth/logout', { method: 'POST' });
    } finally {
      setUser(null);
    }
  }, []);

  const deleteAccount = useCallback(async (password) => {
    await api('/auth/me', { method: 'DELETE', body: { password } });
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, deleteAccount }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
