import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '@/services/api';
import { clearSession, saveSession } from '@/lib/session';
import type { User } from '@/types';

type Ctx = {
  user: User | null;
  token: string | null;
  login: (u: string, p: string) => Promise<void>;
  loginWithPin: (pin: string) => Promise<void>;
  logout: () => Promise<void>;
  applySession: (data: any) => void;
};
const AuthCtx = createContext<Ctx>({ user: null, token: null, login: async () => {}, loginWithPin: async () => {}, logout: async () => {}, applySession: () => {} });

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(localStorage.getItem('token'));
  const [user, setUser] = useState<User | null>(() => {
    const raw = localStorage.getItem('user');
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      clearSession();
      return null;
    }
  });

  const applySession = (data: any) => {
    saveSession(data);
    setToken(data.access_token);
    setUser(data.user);
  };

  const login = async (username: string, password: string) => {
    const { data } = await api.post('/auth/login', { username, password });
    applySession(data);
  };

  const loginWithPin = async (pin: string) => {
    const { data } = await api.post('/auth/login-pin', { pin });
    applySession(data);
  };

  const logout = async () => {
    const refreshToken = localStorage.getItem('refresh_token');
    clearSession();
    setToken(null);
    setUser(null);
    try {
      await api.post('/auth/logout', { refreshToken });
    } catch {
      // The local session is already cleared.
    }
  };

  useEffect(() => {
    if (token && !user) {
      api.get('/auth/me').then((r) => setUser(r.data)).catch(() => logout());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return <AuthCtx.Provider value={{ user, token, login, loginWithPin, logout, applySession }}>{children}</AuthCtx.Provider>;
};

export const useAuth = () => useContext(AuthCtx);
