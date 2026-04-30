"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import {
  ChevronUp,
  ChevronDown,
  MapPin,
  Clock,
  DollarSign,
  Star,
  Utensils,
  Bed,
  Share2,
  Bookmark,
  BookmarkCheck,
  X,
  Sparkles,
} from "lucide-react";
import type { TripResponse } from "@/types/trip";

interface ReelsViewProps {
  trip: TripResponse;
  preview?: string | null;
  onClose: () => void;
  onShare?: () => void;
  onSave?: () => void;
  saved?: boolean;
}

const GRADIENT_PALETTES = [
  "from-violet-900 via-indigo-900 to-slate-900",
  "from-emerald-900 via-teal-900 to-slate-900",
  "from-rose-900 via-pink-900 to-slate-900",
  "from-amber-900 via-orange-900 to-slate-900",
  "from-sky-900 via-cyan-900 to-slate-900",
  "from-fuchsia-900 via-purple-900 to-slate-900",
  "from-lime-900 via-green-900 to-slate-900",
];

export function ReelsView({ trip, preview, onClose, onShare, onSave, saved }: ReelsViewProps) {
  const dest = trip.destinations[0];
  const days = dest?.itinerary ?? [];
  const totalCards = days.length + 1; // +1 for intro card
  const [currentIndex, setCurrentIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const touchStartY = useRef<number>(0);
  const touchStartTime = useRef<number>(0);

  const goTo = useCallback((idx: number) => {
    setCurrentIndex(Math.max(0, Math.min(idx, totalCards - 1)));
  }, [totalCards]);

  // Keyboard nav
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "ArrowDown" || e.key === "j") goTo(currentIndex + 1);
      if (e.key === "ArrowUp" || e.key === "k") goTo(currentIndex - 1);
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [currentIndex, goTo, onClose]);

  // Touch swipe
  const onTouchStart = (e: React.TouchEvent) => {
    touchStartY.current = e.touches[0].clientY;
    touchStartTime.current = Date.now();
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const deltaY = touchStartY.current - e.changedTouches[0].clientY;
    const elapsed = Date.now() - touchStartTime.current;
    if (Math.abs(deltaY) > 50 && elapsed < 500) {
      if (deltaY > 0) goTo(currentIndex + 1);
      else goTo(currentIndex - 1);
    }
  };

  // Wheel
  const wheelTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onWheel = (e: React.WheelEvent) => {
    if (wheelTimeout.current) return;
    if (Math.abs(e.deltaY) > 30) {
      if (e.deltaY > 0) goTo(currentIndex + 1);
      else goTo(currentIndex - 1);
      wheelTimeout.current = setTimeout(() => { wheelTimeout.current = null; }, 600);
    }
  };

  if (!dest) return null;

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-50 bg-black overflow-hidden"
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      onWheel={onWheel}
    >
      {/* Close button */}
      <button
        onClick={onClose}
        className="absolute top-4 left-4 z-50 flex h-10 w-10 items-center justify-center rounded-full bg-black/40 backdrop-blur text-white hover:bg-black/60 transition-colors"
      >
        <X className="h-5 w-5" />
      </button>

      {/* Side actions */}
      <div className="absolute right-4 top-1/2 -translate-y-1/2 z-50 flex flex-col gap-4">
        {onShare && (
          <button onClick={onShare} className="flex flex-col items-center gap-1">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20 backdrop-blur text-white">
              <Share2 className="h-5 w-5" />
            </div>
            <span className="text-[10px] text-white/80">Share</span>
          </button>
        )}
        {onSave && (
          <button onClick={onSave} className="flex flex-col items-center gap-1">
            <div className={`flex h-10 w-10 items-center justify-center rounded-full backdrop-blur text-white ${saved ? "bg-emerald-500/80" : "bg-white/20"}`}>
              {saved ? <BookmarkCheck className="h-5 w-5" /> : <Bookmark className="h-5 w-5" />}
            </div>
            <span className="text-[10px] text-white/80">{saved ? "Saved" : "Save"}</span>
          </button>
        )}
      </div>

      {/* Navigation indicators — 24px minimum tap target */}
      <div className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 z-50 flex flex-col items-center gap-0">
        {Array.from({ length: totalCards }).map((_, i) => (
          <button
            key={i}
            onClick={() => goTo(i)}
            className="flex items-center justify-center w-6 h-6"
          >
            <span
              className={`block rounded-full transition-all duration-300 ${
                i === currentIndex
                  ? "h-5 w-1.5 bg-white"
                  : "h-1.5 w-1.5 bg-white/40"
              }`}
            />
          </button>
        ))}
      </div>

      {/* Nav arrows */}
      {currentIndex > 0 && (
        <button
          onClick={() => goTo(currentIndex - 1)}
          className="absolute top-6 left-1/2 -translate-x-1/2 z-50 text-white/50 hover:text-white animate-bounce hidden sm:block"
        >
          <ChevronUp className="h-6 w-6" />
        </button>
      )}
      {currentIndex < totalCards - 1 && (
        <button
          onClick={() => goTo(currentIndex + 1)}
          className="absolute bottom-6 left-1/2 -translate-x-1/2 z-50 text-white/50 hover:text-white animate-bounce hidden sm:block"
        >
          <ChevronDown className="h-6 w-6" />
        </button>
      )}

      {/* Cards container */}
      <div
        className="h-full transition-transform duration-500 ease-out"
        style={{ transform: `translateY(-${currentIndex * 100}%)` }}
      >
        {/* Intro Card */}
        <div className="h-full w-full flex items-center justify-center relative">
          {preview ? (
            <>
              <img src={preview} alt={dest.name} className="absolute inset-0 w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/50 to-black/30" />
            </>
          ) : (
            <div className={`absolute inset-0 bg-gradient-to-br ${GRADIENT_PALETTES[0]}`} />
          )}
          <div className="relative z-10 text-center px-8 max-w-lg">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 backdrop-blur px-4 py-1.5 text-xs font-semibold text-white mb-6">
              <Sparkles className="h-3.5 w-3.5" />
              AI-Generated Trip
            </div>
            <h1 className="text-4xl sm:text-5xl font-extrabold text-white mb-3 leading-tight">
              {dest.name}
            </h1>
            <p className="text-white/70 text-sm flex items-center justify-center gap-1.5 mb-4">
              <MapPin className="h-4 w-4" />
              {dest.country}
            </p>
            <div className="flex items-center justify-center gap-6 text-white/80 text-sm">
              <span className="flex items-center gap-1.5">
                <Clock className="h-4 w-4" />
                {dest.daysAllocated} days
              </span>
              <span className="flex items-center gap-1.5">
                <DollarSign className="h-4 w-4" />
                ${dest.estimatedTotal.realistic.toLocaleString()}
              </span>
            </div>
            <p className="mt-6 text-white/60 text-xs">Swipe up to explore each day</p>
            <ChevronDown className="mx-auto mt-2 h-5 w-5 text-white/40 animate-bounce" />
          </div>
        </div>

        {/* Day Cards */}
        {days.map((day, dayIdx) => (
          <div key={day.dayNumber} className="h-full w-full relative flex items-center justify-center">
            <div className={`absolute inset-0 bg-gradient-to-br ${GRADIENT_PALETTES[(dayIdx + 1) % GRADIENT_PALETTES.length]}`} />
            <div className="relative z-10 w-full max-w-lg mx-auto px-6 py-12 h-full flex flex-col justify-center">
              {/* Day header */}
              <div className="mb-6">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 backdrop-blur px-3 py-1 text-xs font-bold text-white/90 mb-3">
                  Day {day.dayNumber} of {days.length}
                </span>
                <h2 className="text-3xl font-extrabold text-white mb-1">{day.theme}</h2>
                <p className="text-white/60 text-sm">{day.summary}</p>
              </div>

              {/* Activities */}
              <div className="space-y-3 flex-1 overflow-y-auto max-h-[50vh] scrollbar-hide">
                {day.items.map((item, i) => (
                  <div
                    key={i}
                    className="rounded-xl bg-white/10 backdrop-blur-sm border border-white/10 p-3"
                  >
                    <div className="flex items-start gap-3">
                      <div className="shrink-0 mt-0.5">
                        {item.type === "meal" ? (
                          <Utensils className="h-4 w-4 text-orange-400" />
                        ) : item.type === "rest" ? (
                          <Bed className="h-4 w-4 text-blue-400" />
                        ) : (
                          <Star className="h-4 w-4 text-amber-400" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-white text-sm truncate">{item.title}</span>
                          {item.estimatedCost > 0 && (
                            <span className="text-xs font-bold text-emerald-400 shrink-0">${item.estimatedCost}</span>
                          )}
                        </div>
                        <p className="text-xs text-white/50 mt-0.5">{item.timeSlot}</p>
                        {item.description && (
                          <p className="text-xs text-white/40 mt-1 line-clamp-2">{item.description}</p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Day cost */}
              <div className="mt-4 rounded-xl bg-white/10 backdrop-blur px-4 py-3 flex items-center justify-between">
                <span className="text-sm text-white/70">Day {day.dayNumber} estimated cost</span>
                <span className="font-bold text-white">
                  ${day.items.reduce((s, it) => s + (it.estimatedCost || 0), 0)}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
