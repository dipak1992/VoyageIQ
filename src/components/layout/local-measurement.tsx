"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { localEnabled, consented, attachGuest, bind, forget, view } from "@/lib/measurement/browser";

export function LocalMeasurement() {
  const { user, loading } = useAuth();
  const path = usePathname();
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(false);
  const [link, setLink] = useState(false);
  useEffect(() => {
    if (loading || !localEnabled()) return;
    let current = true;
    void Promise.resolve(bind(user?.id)).then(() => {
      if (current) {
        setLink(false);
        setVisible(true);
        setEnabled(consented());
        view(path);
      }
    });
    return () => {
      current = false;
      attachGuest(false);
    };
  }, [loading, user?.id, path]);
  if (!visible) return null;
  return (
    <aside aria-label="Local measurement" className="bg-slate-100 p-2 text-center text-sm text-slate-950">
      Local test only. Optional activity counts stay in this tab. No network delivery.{" "}
      {enabled ? (
        <>
          {!user && ["/auth/login", "/auth/signup"].includes(path) && (
            <label>
              <input
                type="checkbox"
                checked={link}
                onChange={(e) => {
                  setLink(e.target.checked);
                  attachGuest(e.target.checked);
                }}
              />
              Include this tab’s guest activity with my next sign-in{" "}
            </label>
          )}
          <button
            className="underline"
            onClick={() => {
              forget();
              setLink(false);
              setEnabled(false);
            }}
          >
            Withdraw measurement consent
          </button>
        </>
      ) : (
        <>
          <button
            className="underline"
            onClick={async () => {
              await bind(user?.id, true);
              setEnabled(consented());
              view(path);
            }}
          >
            Allow local measurement
          </button>
          {" · "}
          <button
            className="underline"
            onClick={() => {
              forget();
              setVisible(false);
            }}
          >
            Decline
          </button>
        </>
      )}
    </aside>
  );
}
