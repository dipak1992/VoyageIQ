"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";

export interface UserPlan {
  isPremium: boolean;
  plan: "free" | "pro" | "per_trip";
  loading: boolean;
}

/**
 * Fetches the current user's subscription plan from /api/user/plan.
 * Returns { isPremium, plan, loading }.
 * For logged-out users, returns free defaults instantly.
 */
export function useUserPlan(): UserPlan {
  const { user } = useAuth();
  const [isPremium, setIsPremium] = useState(false);
  const [plan, setPlan] = useState<"free" | "pro" | "per_trip">("free");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setIsPremium(false);
      setPlan("free");
      setLoading(false);
      return;
    }

    let cancelled = false;
    try {
      const cached = sessionStorage.getItem("snaptrip_plan");
      if (cached) {
        const data = JSON.parse(cached);
        setIsPremium(!!data.isPremium);
        setPlan(data.plan || "free");
        setLoading(false);
      } else {
        setLoading(true);
      }
    } catch {
      setLoading(true);
    }
    (async () => {
      try {
        const res = await fetch("/api/user/plan");
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (cancelled) return;
        setIsPremium(!!data.isPremium);
        setPlan(data.plan || "free");
        sessionStorage.setItem("snaptrip_plan", JSON.stringify(data));
      } catch {
        if (!cancelled) {
          setIsPremium(false);
          setPlan("free");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [user]);

  return { isPremium, plan, loading };
}
