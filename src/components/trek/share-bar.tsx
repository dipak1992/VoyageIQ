"use client";

interface TrekShareBarProps {
  trekName: string;
  durationMin: number;
  durationMax: number;
  maxAltitude: number;
}

export function TrekShareBar({ trekName, durationMin, durationMax, maxAltitude }: TrekShareBarProps) {
  return (
    <div className="flex items-center justify-between mb-8 p-3 rounded-xl bg-slate-50 border border-slate-100">
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium text-slate-600">Share this trek:</span>
        <button
          onClick={() => {
            const text = `Check out the ${trekName} trek in Nepal! ${durationMin}-${durationMax} days, up to ${maxAltitude.toLocaleString()}m altitude 🏔️`;
            const url = typeof window !== "undefined" ? window.location.href : "";
            window.open(`https://wa.me/?text=${encodeURIComponent(text + " " + url)}`, "_blank");
          }}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white hover:bg-emerald-50 hover:border-emerald-200 transition-colors"
          title="Share on WhatsApp"
        >
          <span className="text-sm">💬</span>
        </button>
        <button
          onClick={() => {
            const text = `Planning the ${trekName} trek in Nepal! 🏔️`;
            const url = typeof window !== "undefined" ? window.location.href : "";
            window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`, "_blank");
          }}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white hover:bg-sky-50 hover:border-sky-200 transition-colors"
          title="Share on X"
        >
          <span className="text-sm">𝕏</span>
        </button>
        <button
          onClick={() => {
            const url = typeof window !== "undefined" ? window.location.href : "";
            navigator.clipboard?.writeText(url);
          }}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white hover:bg-violet-50 hover:border-violet-200 transition-colors"
          title="Copy link"
        >
          <span className="text-sm">🔗</span>
        </button>
      </div>
      <div className="flex items-center gap-3">
        <span className="text-xs text-slate-500">🔥 Popular this season</span>
      </div>
    </div>
  );
}
