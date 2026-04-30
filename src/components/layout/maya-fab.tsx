"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { X } from "lucide-react";

export function MayaFab() {
  const [tooltip, setTooltip] = useState(true);
  const pathname = usePathname();
  const isContextualPage =
    pathname?.startsWith("/trips/") ||
    pathname?.startsWith("/trip/") ||
    pathname?.startsWith("/trek/") ||
    pathname === "/nepal";

  // Maya should feel like contextual trip help, not a generic chatbot competing with ChatGPT.
  if (pathname === "/chat" || !isContextualPage) return null;

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-3">
      {/* Tooltip */}
      {tooltip && (
        <div className="relative flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 shadow-lg border animate-in fade-in slide-in-from-bottom-2 duration-300">
          <span className="text-sm font-medium text-slate-700">
            Need a trip reality check?
          </span>
          <button
            onClick={(e) => {
              e.preventDefault();
              setTooltip(false);
            }}
            className="text-slate-400 hover:text-slate-600"
          >
            <X className="h-3.5 w-3.5" />
          </button>
          {/* Arrow */}
          <div className="absolute -bottom-1.5 right-8 h-3 w-3 rotate-45 bg-white border-b border-r" />
        </div>
      )}

      {/* FAB */}
      <Link href={`/chat?prompt=${encodeURIComponent("What should I check before I book this trip?")}`}>
        <button
          className="group relative flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-pink-500 shadow-lg shadow-violet-500/25 transition-all hover:scale-110 hover:shadow-xl hover:shadow-violet-500/30 active:scale-95 overflow-hidden"
          aria-label="Chat with Maya"
        >
          {/* Lady customer care SVG avatar */}
          <svg
            viewBox="0 0 56 56"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="h-full w-full"
          >
            {/* Background circle already from button gradient */}
            {/* Body / uniform */}
            <ellipse cx="28" cy="50" rx="16" ry="10" fill="#7c3aed" opacity="0.9" />
            <rect x="18" y="36" width="20" height="16" rx="4" fill="#7c3aed" opacity="0.9" />
            {/* Collar / shirt detail */}
            <path d="M24 36 L28 42 L32 36" fill="#a78bfa" />
            {/* Neck */}
            <rect x="25" y="31" width="6" height="6" rx="3" fill="#fcd5b5" />
            {/* Head */}
            <ellipse cx="28" cy="24" rx="9" ry="10" fill="#fcd5b5" />
            {/* Hair */}
            <ellipse cx="28" cy="16" rx="9" ry="5" fill="#3b1f0a" />
            <path d="M19 19 Q16 26 18 32" stroke="#3b1f0a" strokeWidth="3" strokeLinecap="round" fill="none" />
            <path d="M37 19 Q40 26 38 32" stroke="#3b1f0a" strokeWidth="3" strokeLinecap="round" fill="none" />
            {/* Eyes */}
            <ellipse cx="24.5" cy="24" rx="1.3" ry="1.5" fill="#1e293b" />
            <ellipse cx="31.5" cy="24" rx="1.3" ry="1.5" fill="#1e293b" />
            {/* Eye shine */}
            <circle cx="25.1" cy="23.3" r="0.45" fill="white" />
            <circle cx="32.1" cy="23.3" r="0.45" fill="white" />
            {/* Smile */}
            <path d="M24.5 28 Q28 31 31.5 28" stroke="#c2623c" strokeWidth="1.2" strokeLinecap="round" fill="none" />
            {/* Headset — band */}
            <path d="M19 22 Q19 13 28 13 Q37 13 37 22" stroke="#1e293b" strokeWidth="2" fill="none" strokeLinecap="round" />
            {/* Headset — ear cups */}
            <rect x="17" y="21" width="4" height="6" rx="2" fill="#6d28d9" />
            <rect x="35" y="21" width="4" height="6" rx="2" fill="#6d28d9" />
            {/* Microphone arm */}
            <path d="M35 26 Q38 30 36 34" stroke="#1e293b" strokeWidth="1.5" fill="none" strokeLinecap="round" />
            <circle cx="35.5" cy="34.5" r="2" fill="#6d28d9" />
          </svg>

          {/* Online pulse dot */}
          <span className="absolute bottom-1 right-1 h-3 w-3 rounded-full border-2 border-white bg-emerald-400">
            <span className="absolute inset-0 animate-ping rounded-full bg-emerald-400 opacity-75" />
          </span>
        </button>
      </Link>
    </div>
  );
}
