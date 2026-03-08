import { useState, useEffect, useCallback } from 'react';
import { authApi } from '@/api/client';

interface AuthState {
  loading: boolean;
  authenticated: boolean;
  role: 'user' | 'admin' | null;
  email?: string;
}

export function useAuth() {
  const [state, setState] = useState<AuthState>({ loading: true, authenticated: false, role: null });

  const check = useCallback(async () => {
    try {
      const res = await authApi.me();
      setState({ loading: false, authenticated: res.authenticated, role: res.role as any, email: res.email });
    } catch {
      setState({ loading: false, authenticated: false, role: null });
    }
  }, []);

  useEffect(() => { check(); }, [check]);

  const login = async (email: string, password: string) => {
    await authApi.login(email, password);
    await check();
  };

  const signup = async (email: string, password: string) => {
    await authApi.signup(email, password);
  };

  const verifyOtp = async (email: string, otp: string) => {
    await authApi.verifyOtp(email, otp);
  };

  const logout = async () => {
    await authApi.logout();
    setState({ loading: false, authenticated: false, role: null });
  };

  return { ...state, login, signup, verifyOtp, logout, refetch: check };
}
