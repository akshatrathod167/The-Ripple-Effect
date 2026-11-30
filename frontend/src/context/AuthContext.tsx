import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi, usersApi } from '../api/services';
import { registerAuthExpiredHandler } from '../api/client';
import { tokenStorage } from '../api/tokenStorage';
import type { LoginRequest, UserOut } from '../types/api';

interface AuthContextValue {
  user: UserOut | null;
  loading: boolean;
  isAuthenticated: boolean;
  login: (credentials: LoginRequest, remember: boolean) => Promise<UserOut>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<UserOut | null>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserOut | null>(null);
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    tokenStorage.clear();
    setUser(null);
  }, []);

  const refreshUser = useCallback(async (): Promise<UserOut | null> => {
    const token = tokenStorage.getAccessToken();
    if (!token) {
      setUser(null);
      return null;
    }
    try {
      const me = await usersApi.getMe();
      setUser(me);
      return me;
    } catch {
      clearSession();
      return null;
    }
  }, [clearSession]);

  useEffect(() => {
    registerAuthExpiredHandler(clearSession);
    refreshUser().finally(() => setLoading(false));
  }, [clearSession, refreshUser]);

  const login = useCallback(async (credentials: LoginRequest, remember: boolean): Promise<UserOut> => {
    tokenStorage.clear();
    const tokens = await authApi.login(credentials);
    tokenStorage.setTokens(tokens.access_token, tokens.refresh_token, remember);
    const me = await usersApi.getMe();
    setUser(me);
    return me;
  }, []);

  const logout = useCallback(async () => {
    try {
      if (tokenStorage.getAccessToken()) {
        await authApi.logout();
      }
    } catch {
      // Stateless JWT logout; always discard local tokens even if server call fails
    } finally {
      clearSession();
    }
  }, [clearSession]);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        login,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
