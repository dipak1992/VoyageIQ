"use client";
import { authentication, forget } from "@/lib/measurement/browser";

import { useState, useEffect, useCallback, createContext, useContext } from "react";
import type { ReactNode } from "react";
import React, { useRef, useMemo } from "react";
import { drafts, clearTravelerData, announceSessionChange, sessionEvent } from "@/lib/browser-privacy";
import { clearTools, read, scope, write } from "@/lib/tools/tab";
import { unsubscribeFromPush } from "@/lib/push";

interface User {
  id: string;
  email: string;
  name: string;
  emailVerified?: boolean;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  verifiedSession: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string, name: string, referralCode?: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

// A cookie can arrive before the browser loses a successful auth response.
// Resume only the submitted identity, through the same verified session.
async function credentialResponse(path:string, payload:{email:string;password:string;name?:string;referralCode?:string}) {
  const send=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify(payload)}).catch(()=>null);
  if(send && !send.ok) {
    const error=await send.json();
    throw new Error(error.error || "Please try signing in again.");
  }
  const data=await send?.json().catch(()=>null);
  if(data?.user?.id) return data;
  const session=await fetch("/api/auth/me",{cache:"no-store"});
  const current=session.ok ? await session.json() : null;
  if(!current?.user?.id || current.user.email.toLowerCase()!==payload.email.trim().toLowerCase())
    throw new Error("Sign-in could not be confirmed. Reconnect and try again.");
  return current;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const revision = useRef(0);
  const sessionChannel = useRef<BroadcastChannel | null>(null);

  const persistUser = useCallback(async (nextUser: User | null) => {
    revision.current++;
    // Carry only an explicit guest sign-in handoff within this tab.
    const pending = nextUser && user===null && location.pathname.startsWith("/auth/") &&
      new URLSearchParams(location.search).get("redirect")==="/snap-trip" && drafts.get("guestSignup");
    const returning = nextUser && user===null && typeof location!=="undefined" && location.pathname.startsWith("/auth/") &&
      new URLSearchParams(location.search).get("redirect")==="/plan/check";
    const check = returning && read("check","guest");
    const transfer = check && (check.pending==="save" || check.pending==="plan") ? check : undefined;
    const handoff = returning && !transfer && read("planner","guest");
    clearTravelerData();
    clearTools();
    if (pending) drafts.set("snapTripHandoff", pending);
    const current=revision.current;
    const owner=nextUser && (handoff || transfer) && await scope(nextUser.id);
    if(current!==revision.current) return;
    announceSessionChange(sessionChannel.current);
    if(owner && transfer) write("check",owner,transfer);
    if(owner && handoff) {
      drafts.set("calculatorReturn","1");
      write("planner",owner,handoff);
      write(handoff.tool==="family"?"family":"trip",owner,handoff);
    }
    // Logout owns the hard navigation home. Until it commits, protected pages
    // must clear private content without racing it with their sign-in redirect.
    setLoading(nextUser === null);
    setUser(nextUser);
  }, [user]);

  useEffect(() => {
    const controller = new AbortController();
    const start = revision.current;
    clearTravelerData();
    fetch("/api/auth/me", { cache: "no-store", signal: controller.signal })
      .then(async res => {
        if (res.ok) return res.json();
        if (res.status !== 401) return null;
        // Finish the guest response stream. The status alone determines signed-out state.
        await res.text().catch(() => null);
        return { user: null };
      })
      .catch(() => null)
      .then(data => {
        if (controller.signal.aborted || start !== revision.current) return;
        setUser(data?.user?.id ? { ...data.user, emailVerified: data.emailVerified } : data?.user===null ? null : undefined);
        setLoading(false);
      });

    function invalidate() {
      forget();
      document.documentElement.style.visibility = "hidden";
      clearTravelerData();
      clearTools();
      window.location.reload();
    }
    function storage(event: StorageEvent) {
      if (event.key === sessionEvent) invalidate();
    }
    function restored(event: PageTransitionEvent) {
      if (event.persisted) invalidate();
    }
    const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(sessionEvent);
    sessionChannel.current = channel;
    if (channel) channel.onmessage = invalidate;
    window.addEventListener("storage", storage);
    window.addEventListener("pageshow", restored);
    return () => {
      controller.abort();
      channel?.close();
      window.removeEventListener("storage", storage);
      window.removeEventListener("pageshow", restored);
    };
  }, []);

  // Recheck cookie changes made outside this React tree, including OAuth sign-in.
  useEffect(() => {
    if (loading) return;
    const controller = new AbortController();
    const start = revision.current;
    async function recheck() {
      if (document.hidden) return;
      const response = await fetch("/api/auth/me", { cache: "no-store", signal: controller.signal }).catch(() => null);
      if (!response || (!response.ok && response.status !== 401)) return;
      const data = await response.json().catch(() => null);
      if (controller.signal.aborted || start !== revision.current || data?.user?.id === user?.id) return;
      forget();
      document.documentElement.style.visibility = "hidden";
      clearTravelerData();
      clearTools();
      window.location.reload();
    }
    document.addEventListener("visibilitychange", recheck);
    return () => {
      controller.abort();
      document.removeEventListener("visibilitychange", recheck);
    };
  }, [user, loading]);

  const login = useCallback(async (email: string, password: string) => {
    const data=await credentialResponse("/api/auth/login",{email,password});
    authentication(false);
    await persistUser({ ...data.user, emailVerified: data.emailVerified });
  }, [persistUser]);

  const signup = useCallback(
    async (email: string, password: string, name: string, referralCode?: string) => {
      const data=await credentialResponse("/api/auth/register",{email,password,name,...(referralCode?{referralCode}:{})});
      authentication(true);
      await persistUser({ ...data.user, emailVerified: data.emailVerified });
    },
    [persistUser]
  );

  const logout = useCallback(async () => {
    await Promise.race([unsubscribeFromPush(), new Promise(resolve => setTimeout(resolve, 1500))]);
    const result = await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    if (!result?.ok) {
      window.alert("Sign-out could not be confirmed. Reconnect and try again before leaving this device.");
      return;
    }
    forget();
    await persistUser(null);
    window.location.replace("/");
  }, [persistUser]);

  const value = useMemo(() => ({ user:user??null, loading, verifiedSession:user!==undefined, login, signup, logout }), [user, loading, login, signup, logout]);
  return (
    <AuthContext.Provider value={value}>
      <React.Fragment key={user?.id ?? "guest"}>{children}</React.Fragment>
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
