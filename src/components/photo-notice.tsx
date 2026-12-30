"use client";
import { useSyntheticTravel } from "./synthetic-travel";
import type { RefObject } from "react";

export function PhotoNotice({ choice }: { choice: RefObject<HTMLInputElement | null> }) {
  if (useSyntheticTravel()) return (
    <p className="my-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
      Use a sample image only. This demo sends a resized copy to staging for a synthetic destination
      suggestion. Live image recognition and GPS lookup are disabled.
    </p>
  );
  return (
    <div className="my-4 rounded-xl border border-slate-200 bg-white p-4 text-left text-sm leading-5 text-slate-700">
      Choosing Find this place sends a resized copy to OpenAI and, when enabled, Google Cloud Vision.
      Crop out people, tickets and private text first. Location guesses can be wrong.
      <label className="mt-3 flex items-start gap-2 font-medium">
        <input type="checkbox" ref={choice} className="mt-1 shrink-0" autoComplete="off" />
        Use this photo’s GPS if available. Send coordinates to OpenStreetMap’s Nominatim to look up the area.
      </label>
    </div>
  );
}
