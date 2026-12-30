"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Mail, X, Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";

export function VerifyBanner({ mailDisabled }: { mailDisabled: boolean }) {
  const { user } = useAuth();
  const [show, setShow] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setShow(!!user && user.emailVerified === false);
  }, [user]);

  if (!show) return null;

  const resend = async () => {
    setSending(true);
    setFailed(false);
    try {
      const response = await fetch("/api/auth/resend-verification", { method: "POST" });
      if (!response.ok) throw Error();
      setSent(true);
    } catch {
      setFailed(true);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="bg-amber-50 border-b border-amber-200 px-4 py-2.5">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm text-amber-800">
          <Mail className="h-4 w-4 shrink-0" />
          <span>{mailDisabled ? "Email delivery is disabled in this demo." : "Please verify your email to unlock all features."}</span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {mailDisabled ? null : sent ? (
            <span role="status" className="text-sm text-emerald-800 font-medium">Resend requested</span>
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
          <button aria-label="Dismiss email verification reminder" onClick={() => setShow(false)}
            className="rounded p-1 text-amber-800 hover:text-amber-950 focus-visible:outline-2 focus-visible:outline-blue-700">
            <X className="h-4 w-4" />
          </button>
        </div>
        {failed && <p role="alert" className="text-sm text-red-800">Could not request a new link. Sign in again and retry.</p>}
      </div>
    </div>
  );
}
