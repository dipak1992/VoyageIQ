"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

type Member = { user: { id: string; email: string }; role: string };

export function TripAccess({ tripId }: { tripId: string }) {
  const [members, setMembers] = useState<Member[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function request(method: "GET" | "POST" | "DELETE", params?: object) {
    setBusy(true);
    setMessage("");
    try {
      if (params) {
        const res = await fetch("/api/trip/collaborate", {
          method, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...params, tripId }),
        });
        if (!res.ok) {
          setMessage((await res.json()).error || "Access could not be changed.");
          return;
        }
      }
      const res = await fetch(`/api/trip/collaborate?tripId=${encodeURIComponent(tripId)}`, { cache: "no-store" });
      if (!res.ok) throw Error();
      setMembers((await res.json()).collaborators);
      if (params) setMessage("Access updated.");
    } catch {
      setMessage("Could not confirm current access. Reopen the list to check.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="snap-container py-3 text-sm" onToggle={e => { if (e.currentTarget.open) void request("GET"); }}>
      <summary className="cursor-pointer font-semibold">Travel partners and access</summary>
      <p className="my-3">Pro owners can give a verified account immediate access to this itinerary and notes. Your budget stays private.
        Editors can change itinerary items and add notes. No email is sent.</p>
      <form className="flex flex-wrap items-end gap-3" onSubmit={event => {
        event.preventDefault();
        void request("POST", Object.fromEntries(new FormData(event.currentTarget)));
      }}>
        <label className="min-w-0 max-w-full">Email<input required type="email" name="email" className="block w-full min-w-0 max-w-full rounded border p-2" /></label>
        <label className="min-w-0 max-w-full">Access<select name="role" className="block w-full min-w-0 max-w-full rounded border p-2">
          <option value="viewer">Viewer</option><option value="editor">Editor</option>
        </select></label>
        <Button disabled={busy} type="submit">Grant or update access</Button>
      </form>
      {members.map(({ role, user }) => (
        <div key={user.id} className="mt-3 flex flex-wrap items-center gap-2 break-all">
          {user.email} · {role}
          <Button disabled={busy} variant="outline" size="sm" onClick={() => request("DELETE", { userId: user.id })}>Remove access</Button>
        </div>
      ))}
      <p role="status">{busy ? "Checking access…" : message}</p>
    </details>
  );
}
