"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { api } from "@/lib/api";
import { clearToken, getToken, setToken } from "@/lib/auth";
import type { AuthResponse, User } from "@/lib/types";

type RegisterPayload = {
  username: string;
  phone_number: string;
  display_name: string;
};

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  login: (username: string) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  verifyOtp: (phoneNumber: string, otp: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setLoading(false);
      return;
    }
    api<User>("/api/users/me")
      .then(setUser)
      .catch(() => clearToken())
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (username: string) => {
    const res = await api<AuthResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ username }),
    });
    setToken(res.token);
    setUser(res.user);
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }, []);

  const verifyOtp = useCallback(async (phoneNumber: string, otp: string) => {
    const res = await api<AuthResponse>("/api/auth/verify-otp", {
      method: "POST",
      body: JSON.stringify({ phone_number: phoneNumber, otp }),
    });
    setToken(res.token);
    setUser(res.user);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api("/api/auth/logout", { method: "POST" });
    } catch {
      /* session may already be gone */
    }
    const token = getToken();
    if (token) clearToken();
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const u = await api<User>("/api/users/me");
    setUser(u);
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, register, verifyOtp, logout, refreshUser }),
    [user, loading, login, register, verifyOtp, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}