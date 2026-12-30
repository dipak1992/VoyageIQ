"use client";

import { useState, useEffect } from "react";
import { Bell, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { subscribeToPush, isPushSupported, isPushSubscribed } from "@/lib/push";
import { useAuth } from "@/hooks/use-auth";

export function PushPrompt() {
  const { user } = useAuth();
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!user) return;
    if (!isPushSupported()) return;

    // Don't show if dismissed in last 14 days
    const dismissed = localStorage.getItem("push_dismiss");
    if (dismissed && Date.now() - Number(dismissed) < 14 * 86400000) return;

    // Don't show if already subscribed
    isPushSubscribed().then((subscribed) => {
      if (!subscribed) {
        // Show after a delay
        const timer = setTimeout(() => setShow(true), 12000);
        return () => clearTimeout(timer);
      }
    });
  }, [user]);

  const handleEnable = async () => {
    const permission = await Notification.requestPermission();
    if (permission === "granted") {
      await subscribeToPush();
    }
    setShow(false);
    localStorage.setItem("push_dismiss", String(Date.now()));
  };

  const handleDismiss = () => {
    setShow(false);
    localStorage.setItem("push_dismiss", String(Date.now()));
  };

  if (!show) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-sm animate-in slide-in-from-bottom-4 duration-500">
      <div className="rounded-2xl bg-white border border-slate-200 shadow-2xl p-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-violet-500">
            <Bell className="h-5 w-5 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-slate-900">Get trip reminders</p>
            <p className="text-xs text-slate-500 mt-0.5">
              We&apos;ll remind you about upcoming trips and share travel deals
            </p>
          </div>
          <button type="button" aria-label="Dismiss notifications prompt" onClick={handleDismiss} className="grid size-10 shrink-0 place-items-center rounded-lg text-slate-600 hover:bg-slate-100">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-3 flex gap-2">
          <Button
            onClick={handleEnable}
            size="sm"
            className="flex-1 bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-700 hover:to-violet-700 text-xs font-bold"
          >
            <Bell className="mr-1.5 h-3.5 w-3.5" />
            Enable Notifications
          </Button>
          <Button
            onClick={handleDismiss}
            size="sm"
            variant="outline"
            className="text-xs"
          >
            Not now
          </Button>
        </div>
      </div>
    </div>
  );
}
