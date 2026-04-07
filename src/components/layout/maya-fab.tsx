"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { MessageCircle, X } from "lucide-react";

export function MayaFab() {
  const [tooltip, setTooltip] = useState(true);
  const pathname = usePathname();

  // Hide on the chat page itself
  if (pathname === "/chat") return null;

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-3">
      {/* Tooltip */}
      {tooltip && (
        <div className="relative flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 shadow-lg border animate-in fade-in slide-in-from-bottom-2 duration-300">
          <span className="text-sm font-medium text-slate-700">
            Need help planning? Ask Maya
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
      <Link href="/chat">
        <button
          className="group flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-pink-500 text-white shadow-lg shadow-violet-500/25 transition-all hover:scale-110 hover:shadow-xl hover:shadow-violet-500/30 active:scale-95"
          aria-label="Chat with Maya"
        >
          <MessageCircle className="h-6 w-6 transition-transform group-hover:scale-110" />
        </button>
      </Link>
    </div>
  );
}
