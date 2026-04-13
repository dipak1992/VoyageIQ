"use client";

import { useState, useEffect } from "react";
import { Flame, TrendingUp, Users, Globe, Zap } from "lucide-react";

// Animated count-up hook
function useCountUp(target: number, duration = 1500) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let start = 0;
    const increment = target / (duration / 16);
    const timer = setInterval(() => {
      start += increment;
      if (start >= target) {
        setCount(target);
        clearInterval(timer);
      } else {
        setCount(Math.floor(start));
      }
    }, 16);
    return () => clearInterval(timer);
  }, [target, duration]);
  return count;
}

// Live "people planning right now" counter with random fluctuations
function useLiveCounter(base: number) {
  const [count, setCount] = useState(base);
  useEffect(() => {
    const interval = setInterval(() => {
      setCount((c) => {
        const delta = Math.floor(Math.random() * 5) - 2; // -2 to +2
        return Math.max(base - 10, Math.min(base + 15, c + delta));
      });
    }, 3000);
    return () => clearInterval(interval);
  }, [base]);
  return count;
}

export function SocialProofBar({ variant = "dark" }: { variant?: "dark" | "light" }) {
  const tripsPlanned = useCountUp(12847);
  const liveUsers = useLiveCounter(34);

  const isDark = variant === "dark";

  return (
    <div className={`flex flex-wrap items-center justify-center gap-4 sm:gap-6 text-xs sm:text-sm ${isDark ? "text-white/80" : "text-slate-600"}`}>
      {/* Live users */}
      <div className="flex items-center gap-1.5">
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
        </span>
        <span className={`font-bold tabular-nums ${isDark ? "text-emerald-300" : "text-emerald-600"}`}>
          {liveUsers}
        </span>
        <span>planning right now</span>
      </div>

      <span className={isDark ? "text-white/30" : "text-slate-300"}>|</span>

      {/* Trips this week */}
      <div className="flex items-center gap-1.5">
        <Flame className={`h-3.5 w-3.5 ${isDark ? "text-orange-400" : "text-orange-500"}`} />
        <span className={`font-bold tabular-nums ${isDark ? "text-orange-300" : "text-orange-600"}`}>
          {tripsPlanned.toLocaleString()}
        </span>
        <span>trips this week</span>
      </div>

      <span className={`hidden sm:inline ${isDark ? "text-white/30" : "text-slate-300"}`}>|</span>

      {/* Countries */}
      <div className="hidden sm:flex items-center gap-1.5">
        <Globe className={`h-3.5 w-3.5 ${isDark ? "text-violet-400" : "text-violet-500"}`} />
        <span className="font-bold">77+</span>
        <span>countries</span>
      </div>
    </div>
  );
}

// Compact ticker for tight spaces
export function SocialProofTicker({ variant = "light" }: { variant?: "dark" | "light" }) {
  const [currentIdx, setCurrentIdx] = useState(0);
  const liveUsers = useLiveCounter(34);

  const messages = [
    { icon: <span className="relative flex h-2 w-2 mr-1"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" /><span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" /></span>, text: `${liveUsers} people planning trips right now` },
    { icon: <Flame className="h-3.5 w-3.5 text-orange-500 mr-1" />, text: "12,847 trips planned this week" },
    { icon: <TrendingUp className="h-3.5 w-3.5 text-emerald-500 mr-1" />, text: "Average trip planned in under 60 seconds" },
    { icon: <Zap className="h-3.5 w-3.5 text-violet-500 mr-1" />, text: "AI detects 94% of destinations correctly" },
    { icon: <Users className="h-3.5 w-3.5 text-blue-500 mr-1" />, text: "Travelers save 13 hours vs manual planning" },
  ];

  useEffect(() => {
    const timer = setInterval(() => setCurrentIdx((i) => (i + 1) % messages.length), 4000);
    return () => clearInterval(timer);
  }, [messages.length]);

  const isDark = variant === "dark";

  return (
    <div className={`flex items-center justify-center h-8 overflow-hidden ${isDark ? "text-white/70" : "text-slate-500"}`}>
      <div
        className="transition-all duration-500 ease-out flex items-center text-xs sm:text-sm font-medium"
        key={currentIdx}
      >
        {messages[currentIdx].icon}
        <span className="animate-in fade-in slide-in-from-bottom-2 duration-500">
          {messages[currentIdx].text}
        </span>
      </div>
    </div>
  );
}
