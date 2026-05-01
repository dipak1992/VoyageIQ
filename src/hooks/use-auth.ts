"use client";

import { useState, useEffect, useCallback, createContext, useContext } from "react";
import type { ReactNode } from "react";
import React from "react";

interface User {
  id: string;
  email: string;
  name: string;
  emailVerified?: boolean;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string, name: string, referralCode?: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      const cached = window.localStorage.getItem("snaptrip_user");
      return cached ? JSON.parse(cached) as User : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(() => {
    if (typeof window === "undefined") return true;
    return !window.localStorage.getItem("snaptrip_user");
  });

  const persistUser = useCallback((nextUser: User | null) => {
    setUser(nextUser);
    if (typeof window === "undefined") return;
    try {
      if (nextUser) window.localStorage.setItem("snaptrip_user", JSON.stringify(nextUser));
      else window.localStorage.removeItem("snaptrip_user");
    } catch {
      // localStorage can be unavailable in private browsing; auth still works in memory.
    }
  }, []);

  // Validate cached auth in the background. Cached users let repeat visits and redirects
  // paint immediately, while this request quietly corrects expired sessions.
  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user) {
          persistUser({ ...data.user, emailVerified: data.emailVerified });
        } else {
          persistUser(null);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [persistUser]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || "Login failed");
    }

    const data = await res.json();
    persistUser({ ...data.user, emailVerified: data.emailVerified });
  }, [persistUser]);

  const signup = useCallback(
    async (email: string, password: string, name: string, referralCode?: string) => {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, name, ...(referralCode ? { referralCode } : {}) }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Signup failed");
      }

      const data = await res.json();
      persistUser({ ...data.user, emailVerified: data.emailVerified });
    },
    [persistUser]
  );

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    persistUser(null);
  }, [persistUser]);

  return React.createElement(
    AuthContext.Provider,
    { value: { user, loading, login, signup, logout } },
    children
  );
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
