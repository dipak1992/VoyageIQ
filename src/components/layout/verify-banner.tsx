"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Mail, X, Loader2 } from "lucide-react";

export function VerifyBanner() {
  const [show, setShow] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.user && data.emailVerified === false) setShow(true);
      })
      .catch(() => {});
  }, []);

  if (!show) return null;

  const resend = async () => {
    setSending(true);
    try {
      await fetch("/api/auth/resend-verification", { method: "POST" });
      setSent(true);
    } catch {
      // silently fail
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="bg-amber-50 border-b border-amber-200 px-4 py-2.5">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm text-amber-800">
          <Mail className="h-4 w-4 shrink-0" />
          <span>Please verify your email to unlock all features.</span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {sent ? (
            <span className="text-sm text-emerald-600 font-medium">Sent!</span>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              onClick={resend}
              disabled={sending}
              className="text-amber-800 hover:text-amber-900 h-7 text-xs"
            >
              {sending ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : null}
              Resend
            </Button>
          )}
          <button onClick={() => setShow(false)} className="text-amber-600 hover:text-amber-800">
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
