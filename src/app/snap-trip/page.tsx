"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/use-auth";
import posthog from "posthog-js";
import { useTrip } from "@/hooks/use-trip";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DestinationCard } from "@/components/results/destination-card";
import {
  Camera, Upload, Loader2, MapPin, Sparkles, ImageIcon,
  X, Lock, ArrowLeft, Compass, Bookmark, BookmarkCheck,
  CheckCircle2, AlertCircle, HelpCircle, Eye, Link2,
  ArrowRight, Calendar, DollarSign, Hotel, Zap, Mountain,
  Settings2,
} from "lucide-react";
import Link from "next/link";
import type { TripInputData } from "@/types/trip";
import { ShareExperiencePrompt } from "@/components/trip/share-experience-prompt";
import type { ImageAnalysis } from "@/app/api/trip/from-image/route";

interface Prefill {
  destinationCountry: string;
  specificDestination: string;
  days: number;
  budget: number;
  dailyBudget: number;
  travelerType: string;
  interests: string[];
  travelPace: string;
  season: string;
}

// ── Resize image client-side (cuts API latency ~60%) ─────────
async function resizeImage(file: File, maxDim = 1200): Promise<File> {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      let { width: w, height: h } = img;
      URL.revokeObjectURL(url);
      if (w <= maxDim && h <= maxDim) { resolve(file); return; }
      if (w > h) { h = Math.round((h / w) * maxDim); w = maxDim; }
      else { w = Math.round((w / h) * maxDim); h = maxDim; }
      const canvas = document.createElement("canvas");
      canvas.width = w; canvas.height = h;
      canvas.getContext("2d")!.drawImage(img, 0, 0, w, h);
      canvas.toBlob(
        (blob) => resolve(new File([blob!], file.name.replace(/\.[^.]+$/, ".jpg"), { type: "image/jpeg" })),
        "image/jpeg", 0.85
      );
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve(file); };
    img.src = url;
  });
}

// ── Client-side GPS extraction ────────────────────────────────
async function extractClientGps(file: File): Promise<{ lat: number; lng: number } | null> {
  try {
    const exifr = await import("exifr");
    const gps = await exifr.gps(file);
    return gps?.latitude && gps?.longitude ? { lat: gps.latitude, lng: gps.longitude } : null;
  } catch { return null; }
}

// ── Build TripInputData ───────────────────────────────────────
function buildTripInput(prefill: Prefill, analysis: ImageAnalysis, departureCity: string): TripInputData {
  return {
    budget: prefill.budget,
    currency: "USD",
    days: prefill.days,
    travelerType: prefill.travelerType as TripInputData["travelerType"],
    travelers: 1,
    interests: prefill.interests,
    travelPace: prefill.travelPace as TripInputData["travelPace"],
    season: prefill.season as TripInputData["season"],
    departureCity: departureCity.trim() || "New York",
    destinationCountry: prefill.destinationCountry,
    specificDestination: prefill.specificDestination || analysis.location.city,
    flexibility: "moderate",
    dietaryNeeds: [],
    accessibility: [],
  };
}

// ── Badges ────────────────────────────────────────────────────
function ConfidenceBadge({ level }: { level: "high" | "medium" | "low" }) {
  if (level === "high") return (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
      <CheckCircle2 className="h-3 w-3" /> High confidence
    </span>
  );
  if (level === "medium") return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
      <AlertCircle className="h-3 w-3" /> Medium confidence
    </span>
  );
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700">
      <HelpCircle className="h-3 w-3" /> Low confidence
    </span>
  );
}

function ImageTypeBadge({ type }: { type: ImageAnalysis["imageType"] }) {
  const map: Record<string, { label: string; emoji: string; color: string }> = {
    real_photo:   { label: "Real Photo",   emoji: "📸", color: "bg-blue-100 text-blue-700" },
    screenshot:   { label: "Screenshot",   emoji: "🤳", color: "bg-violet-100 text-violet-700" },
    ai_generated: { label: "AI Generated", emoji: "🎨", color: "bg-pink-100 text-pink-700" },
    illustration: { label: "Illustration", emoji: "🖼️", color: "bg-orange-100 text-orange-700" },
    map:          { label: "Map",          emoji: "🗺️", color: "bg-slate-100 text-slate-700" },
  };
  const { label, emoji, color } = map[type] ?? map.real_photo;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${color}`}>
      {emoji} {label}
    </span>
  );
}

// ── Read landing-page handoff synchronously (prevents upload flash) ──
function readHandoff() {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem("snapTripHandoff");
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (data.timestamp && Date.now() - data.timestamp > 10 * 60 * 1000) {
      sessionStorage.removeItem("snapTripHandoff");
      return null;
    }
    return data as {
      analysis: ImageAnalysis;
      prefill: Prefill;
      previewDataUrl?: string;
      gpsConfirmed?: boolean;
      departureCity?: string;
    };
  } catch { return null; }
}

// ── Main page ─────────────────────────────────────────────────
export default function SnapTripPage() {
  const { user, loading: authLoading } = useAuth();
  const fileRef = useRef<HTMLInputElement>(null);
  // Read handoff ONCE synchronously so first render already has state — zero flash
  const [_handoff] = useState(() => {
    const h = readHandoff();
    if (h) sessionStorage.removeItem("snapTripHandoff");
    return h;
  });

  // Input mode
  const [inputMode, setInputMode] = useState<"photo" | "url">("photo");
  const [urlInput, setUrlInput] = useState("");
  const [urlAnalyzing, setUrlAnalyzing] = useState(false);

  // Photo state
  const [preview, setPreview] = useState<string | null>(_handoff?.previewDataUrl ?? null);
  const [file, setFile] = useState<File | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

  // GPS state — detected CLIENT-SIDE immediately on file select
  const [clientGps, setClientGps] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsDetecting, setGpsDetecting] = useState(false);
  const [gpsConfirmed, setGpsConfirmed] = useState(_handoff?.gpsConfirmed ?? false);

  // Analysis result — pre-populated from handoff for zero-flash
  const [analysis, setAnalysis] = useState<ImageAnalysis | null>(_handoff?.analysis ?? null);
  const [prefill, setPrefill] = useState<Prefill | null>(_handoff?.prefill ?? null);
  const [ogPreview, setOgPreview] = useState<{ title?: string; imageUrl?: string; siteName?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [departureCity, setDepartureCity] = useState(_handoff?.departureCity ?? "");
  const [showVisualClues, setShowVisualClues] = useState(false);

  // Trip state — pre-generation runs in background; user explicitly views results
  const { trip, loading: generating, error: tripError, stage, generateTrip, reset } = useTrip();
  const [tripReady, setTripReady] = useState(false);        // trip generated, not yet viewed
  const [viewingTrip, setViewingTrip] = useState(false);    // user clicked "View Trip"
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showAuthPrompt, setShowAuthPrompt] = useState(false);

  // When trip finishes generating:
  //  · Logged-in users → auto-reveal the full trip
  //  · Logged-out users → stay on analysis page with blurry preview inline
  useEffect(() => {
    if (trip && !tripReady && !viewingTrip) {
      setTripReady(true);
      if (user) setViewingTrip(true);
    }
  }, [trip, user]); // eslint-disable-line react-hooks/exhaustive-deps

  // Post-signup: user just authenticated — if we already have analysis, either
  // show the existing trip immediately or re-trigger generation
  useEffect(() => {
    if (!user) return;
    if (trip) { setViewingTrip(true); return; } // trip already done → show it
    if (analysis && prefill && !generating) {
      generateTrip(buildTripInput(prefill, analysis, departureCity));
    }
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── File select — extract GPS immediately, resize before upload ──
  const handleFileSelect = useCallback(async (f: File) => {
    if (!f.type.startsWith("image/")) { setError("Please upload an image file (JPG, PNG, WebP)"); return; }
    if (f.size > 10 * 1024 * 1024) { setError("Image must be under 10MB"); return; }

    setPreview(URL.createObjectURL(f));
    setFile(f);
    setAnalysis(null); setPrefill(null); setError(null);
    setClientGps(null); setGpsConfirmed(false);
    reset(); setSelectedSlug(null); setSaved(false);
    setTripReady(false); setViewingTrip(false); setShowVisualClues(false);

    // Client-side GPS extraction — instant feedback before user hits Analyze
    setGpsDetecting(true);
    const gps = await extractClientGps(f);
    setClientGps(gps);
    setGpsDetecting(false);
  }, [reset]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const f = e.dataTransfer.files[0];
    if (f?.type.startsWith("image/")) handleFileSelect(f);
  }, [handleFileSelect]);

  // ── Analyze photo ─────────────────────────────────────────────
  const handleAnalyzePhoto = async () => {
    if (!file) return;
    setAnalyzing(true); setError(null);
    posthog.capture("snap_trip_upload", { file_size_mb: +(file.size / 1024 / 1024).toFixed(2) });

    try {
      // Resize client-side before upload
      const resized = await resizeImage(file);
      const formData = new FormData();
      formData.append("image", resized);

      const res = await fetch("/api/trip/from-image", { method: "POST", body: formData });
      if (!res.ok) throw new Error((await res.json()).error || "Failed to analyze image");

      const data = await res.json();
      setAnalysis(data.analysis);
      setPrefill(data.prefill);
      setGpsConfirmed(!!data.gpsConfirmed);

      // Auto-generate trip immediately — blurry preview for logged-out, full for logged-in
      if (data.prefill) {
        generateTrip(buildTripInput(data.prefill, data.analysis, departureCity));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setAnalyzing(false);
    }
  };

  // ── Analyze URL ───────────────────────────────────────────────
  const handleAnalyzeUrl = async () => {
    if (!urlInput.trim()) return;
    setUrlAnalyzing(true); setError(null);
    posthog.capture("snap_trip_url", { url: urlInput.trim() });

    try {
      const res = await fetch("/api/trip/from-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: urlInput.trim() }),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Failed to analyze URL");

      const data = await res.json();
      setAnalysis(data.analysis);
      setPrefill(data.prefill);
      setGpsConfirmed(!!data.gpsConfirmed);
      if (data.ogData) setOgPreview(data.ogData);

      // Auto-generate trip immediately
      if (data.prefill) {
        generateTrip(buildTripInput(data.prefill, data.analysis, departureCity));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setUrlAnalyzing(false);
    }
  };

  // When settings change after generation, re-generate the trip
  const handleSettingsChange = (newPrefill: Prefill) => {
    setPrefill(newPrefill);
    setTripReady(false);
    setViewingTrip(false); // Fall back to analysis view while regenerating
    reset();
    generateTrip(buildTripInput(newPrefill, analysis!, departureCity));
  };

  const handleSwitchLocation = (alt: { city: string; country: string }) => {
    if (!analysis || !prefill) return;
    const updated = { ...analysis, location: { ...analysis.location, city: alt.city, country: alt.country }, confidence: "high" as const, altLocations: [] };
    setAnalysis(updated);
    const newPrefill = { ...prefill, destinationCountry: alt.country, specificDestination: alt.city };
    handleSettingsChange(newPrefill);
  };

  const handleSaveTrip = async () => {
    if (!trip?.id || saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/trip/save", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tripId: trip.id }) });
      if (res.ok) setSaved((await res.json()).saved);
    } catch { /* silent */ } finally { setSaving(false); }
  };

  const clearAll = () => {
    setFile(null); setPreview(null); setUrlInput("");
    setAnalysis(null); setPrefill(null); setOgPreview(null); setError(null);
    setClientGps(null); setGpsDetecting(false); setGpsConfirmed(false);
    reset(); setSelectedSlug(null); setSaved(false);
    setTripReady(false); setViewingTrip(false); setShowVisualClues(false);
  };

  // Auto-generate trip from handoff on first mount (no user click needed)
  useEffect(() => {
    if (_handoff?.prefill && _handoff?.analysis) {
      generateTrip(buildTripInput(_handoff.prefill, _handoff.analysis, _handoff.departureCity || ""));
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Legacy: post-login resume from localStorage (old flow)
  useEffect(() => {
    if (user && !analysis) {
      const stored = localStorage.getItem("snapTripPrefill");
      if (stored) {
        try {
          const data = JSON.parse(stored);
          setAnalysis(data.analysis); setPrefill(data.prefill);
          if (data.departureCity) setDepartureCity(data.departureCity);
          localStorage.removeItem("snapTripPrefill");
          if (data.prefill) generateTrip(buildTripInput(data.prefill, data.analysis, data.departureCity || ""));
        } catch { localStorage.removeItem("snapTripPrefill"); }
      }
    }
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  if (authLoading) return (
    <div className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );

  // ── Trip results ──────────────────────────────────────────────
  if (trip && viewingTrip && !selectedSlug) return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <Button variant="ghost" onClick={() => { setViewingTrip(false); clearAll(); }} className="mb-4">
        <ArrowLeft className="mr-2 h-4 w-4" /> Try another photo
      </Button>

      {/* Trip header */}
      <div className="mb-6 flex items-start justify-between flex-wrap gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 text-emerald-700 px-2.5 py-0.5 text-xs font-semibold mb-2">
            <CheckCircle2 className="h-3 w-3" /> Ready
          </div>
          <h2 className="text-2xl font-bold text-slate-900">
            Your {analysis?.location.city}, {analysis?.location.country} Trip
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            {prefill?.days} days · {prefill?.travelerType} · ${prefill?.budget.toLocaleString()} budget
          </p>
        </div>
      </div>

      {/* Customize your trip — collapsible */}
      {prefill && analysis && (
        <details className="mb-6 rounded-xl border border-slate-200 bg-white overflow-hidden group">
          <summary className="flex items-center justify-between p-4 cursor-pointer hover:bg-slate-50 transition-colors list-none">
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-violet-600" />
              <span className="font-semibold text-sm text-slate-900">Customize your trip</span>
              <span className="text-xs text-slate-500">· change days, budget, pace & regenerate</span>
            </div>
            <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-open:rotate-90" />
          </summary>
          <div className="border-t border-slate-100 p-4 space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Days</label>
                <select value={prefill.days}
                  onChange={(e) => { const d = Number(e.target.value); handleSettingsChange({ ...prefill, days: d, budget: d * (prefill.dailyBudget || 150) }); }}
                  className="w-full rounded-md border px-3 py-2 text-sm">
                  {[2,3,4,5,6,7,8,9,10,12,14].map(d => <option key={d} value={d}>{d} days</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Budget (USD)</label>
                <input type="number" value={prefill.budget}
                  onChange={(e) => handleSettingsChange({ ...prefill, budget: Number(e.target.value) })}
                  className="w-full rounded-md border px-3 py-2 text-sm" />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Traveler</label>
                <select value={prefill.travelerType}
                  onChange={(e) => handleSettingsChange({ ...prefill, travelerType: e.target.value })}
                  className="w-full rounded-md border px-3 py-2 text-sm">
                  <option value="solo">Solo</option>
                  <option value="couple">Couple</option>
                  <option value="family">Family</option>
                  <option value="friends">Friends</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Pace</label>
                <select value={prefill.travelPace}
                  onChange={(e) => handleSettingsChange({ ...prefill, travelPace: e.target.value })}
                  className="w-full rounded-md border px-3 py-2 text-sm">
                  <option value="relaxed">Relaxed</option>
                  <option value="moderate">Moderate</option>
                  <option value="packed">Packed</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Season</label>
                <select value={prefill.season}
                  onChange={(e) => handleSettingsChange({ ...prefill, season: e.target.value })}
                  className="w-full rounded-md border px-3 py-2 text-sm">
                  <option value="spring">Spring</option>
                  <option value="summer">Summer</option>
                  <option value="fall">Fall</option>
                  <option value="winter">Winter</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Departure City</label>
                <input type="text" value={departureCity}
                  onChange={(e) => setDepartureCity(e.target.value)}
                  placeholder="e.g. New York"
                  className="w-full rounded-md border px-3 py-2 text-sm" />
              </div>
            </div>
            <p className="text-xs text-slate-500">Any change will regenerate your trip with the new settings.</p>
          </div>
        </details>
      )}

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {trip.destinations.map((dest) => (
          <DestinationCard key={dest.destinationSlug} destination={dest} onSelect={setSelectedSlug} />
        ))}
      </div>
      <ShareExperiencePrompt tripId={trip.id} destinationName={analysis?.location.country ?? undefined} sessionKey="share_prompt_snap" />

      {/* Sticky upgrade nudge */}
      <div className="mt-8 rounded-2xl border border-violet-200 bg-gradient-to-r from-violet-50 to-pink-50 p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="text-center sm:text-left">
          <p className="font-semibold text-slate-900 text-sm">✅ You&apos;ve used your free trip</p>
          <p className="text-xs text-slate-500 mt-0.5">Upgrade to Pro for unlimited AI trips, PDF exports, and priority generation.</p>
        </div>
        <Link href="/pricing" className="shrink-0">
          <Button size="sm" className="bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-700 hover:to-pink-700 text-white text-xs font-semibold px-5">
            Upgrade to Pro <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
          </Button>
        </Link>
      </div>
    </div>
  );

  // ── Destination detail ────────────────────────────────────────
  if (trip && viewingTrip && selectedSlug) {
    const dest = trip.destinations.find((d) => d.destinationSlug === selectedSlug);
    if (dest) return (
      <div className="mx-auto max-w-4xl px-4 py-8">
        {/* Top nav */}
        <div className="mb-6 flex items-center justify-between">
          <Button variant="ghost" onClick={() => setSelectedSlug(null)} className="text-slate-600">
            <ArrowLeft className="mr-2 h-4 w-4" /> Back to results
          </Button>
          <Button
            variant={saved ? "default" : "outline"}
            onClick={handleSaveTrip}
            disabled={saving}
            className={saved ? "bg-emerald-600 hover:bg-emerald-700" : ""}
          >
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : saved ? <BookmarkCheck className="mr-2 h-4 w-4" /> : <Bookmark className="mr-2 h-4 w-4" />}
            {saved ? "Saved!" : "Save Trip"}
          </Button>
        </div>

        {/* Hero card */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 to-slate-800 mb-8 shadow-2xl">
          <div className="absolute inset-0 bg-gradient-to-br from-violet-900/40 to-pink-900/20" />
          <div className="relative p-8 sm:p-10">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-white/60 text-sm mb-2">
                  <MapPin className="h-3.5 w-3.5" /> {dest.country}
                </div>
                <h1 className="text-3xl sm:text-4xl font-extrabold text-white mb-2">{dest.name}</h1>
                <p className="text-white/70 leading-relaxed max-w-xl text-sm sm:text-base">{dest.explanation}</p>
              </div>
              {/* Score badge */}
              {dest.scores && (
                <div className="flex-shrink-0 rounded-2xl bg-white/10 backdrop-blur border border-white/20 p-4 text-center min-w-[90px]">
                  <div className="text-3xl font-black text-white">{dest.scores.tripFitScore}</div>
                  <div className="text-xs text-white/60 mt-1">Trip Fit</div>
                </div>
              )}
            </div>
            {/* Stats strip */}
            <div className="mt-6 flex flex-wrap gap-3">
              {[
                { icon: "📅", label: `${dest.daysAllocated} days` },
                { icon: "💰", label: `~$${dest.estimatedTotal.realistic.toLocaleString()}` },
                { icon: "🎯", label: `${dest.itinerary.reduce((s, d) => s + d.items.length, 0)} activities` },
              ].map((s) => (
                <div key={s.label} className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-white">
                  <span>{s.icon}</span> {s.label}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Nepal upsell */}
        {dest.destinationSlug?.startsWith("nepal-") && (
          <div className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <div className="flex-1">
              <p className="font-semibold text-emerald-900 text-sm">🏔️ Unlock the full Himalayan Treks experience</p>
              <p className="text-emerald-700 text-xs mt-1">Pro includes AI-personalized itinerary, full budget breakdown, Kathmandu add-on, and 4 alternative treks.</p>
            </div>
            <Link href="/pricing" className="shrink-0"><Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">Upgrade to Pro</Button></Link>
          </div>
        )}

        {/* Day-by-day itinerary */}
        <div className="space-y-4">
          {dest.itinerary.map((day) => (
            <div key={day.dayNumber} className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
              {/* Day header */}
              <div className="flex items-center gap-3 px-5 py-3 bg-slate-50 border-b border-slate-100">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-600 text-white text-xs font-bold flex-shrink-0">
                  {day.dayNumber}
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">{day.theme}</h3>
                  {day.summary && <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{day.summary}</p>}
                </div>
              </div>
              {/* Items */}
              <div className="divide-y divide-slate-50">
                {day.items.map((item, idx) => (
                  <div key={idx} className="flex items-start gap-3 px-5 py-3 hover:bg-slate-50/50 transition-colors">
                    <span className="shrink-0 text-xs font-mono text-slate-400 w-20 pt-0.5">{item.timeSlot}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-semibold text-sm text-slate-900">{item.title}</span>
                        <span className="shrink-0 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">${item.estimatedCost}</span>
                      </div>
                      {item.tip && <p className="text-xs text-slate-500 mt-1 flex items-start gap-1"><span>💡</span> {item.tip}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
        {!saved && (
          <div className="sticky bottom-0 mt-6 -mx-4 border-t bg-background/95 backdrop-blur px-4 py-4">
            <div className="mx-auto flex max-w-5xl items-center justify-between">
              <div><p className="font-semibold">Like this itinerary?</p><p className="text-sm text-muted-foreground">Save it to My Trips</p></div>
              <Button onClick={handleSaveTrip} disabled={saving} size="lg">
                {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Bookmark className="mr-2 h-4 w-4" />} Save This Trip
              </Button>
            </div>
          </div>
        )}
        {saved && (
          <div className="mt-6 rounded-lg bg-emerald-50 border border-emerald-200 p-4 text-center">
            <div className="flex items-center justify-center gap-2 text-emerald-700"><BookmarkCheck className="h-5 w-5" /><span className="font-semibold">Trip saved!</span></div>
            <p className="mt-1 text-sm text-emerald-600">Find it in <a href="/trips" className="underline font-medium">My Trips</a></p>
          </div>
        )}
      </div>
    );
  }

  // ── Upload + analysis flow ────────────────────────────────────
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">

      {/* Header */}
      <div className="mb-8 text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-pink-500 text-white">
          <Camera className="h-8 w-8" />
        </div>
        <h1 className="text-3xl font-bold">Snap Trip</h1>
        <p className="mt-2 text-muted-foreground">
          Upload a photo or paste any link — AI detects the destination instantly
        </p>
      </div>

      {/* Input mode tabs */}
      {!analysis && (
        <div className="mb-6 flex rounded-xl border bg-muted/40 p-1">
          <button
            onClick={() => setInputMode("photo")}
            className={`flex-1 flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition-all ${inputMode === "photo" ? "bg-white shadow text-slate-900" : "text-muted-foreground hover:text-slate-700"}`}
          >
            <Camera className="h-4 w-4" /> Upload Photo
          </button>
          <button
            onClick={() => setInputMode("url")}
            className={`flex-1 flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition-all ${inputMode === "url" ? "bg-white shadow text-slate-900" : "text-muted-foreground hover:text-slate-700"}`}
          >
            <Link2 className="h-4 w-4" /> Paste Link
          </button>
        </div>
      )}

      {/* ── PHOTO MODE ─────────────────────────────────────── */}
      {inputMode === "photo" && !analysis && (
        <>
          {!preview ? (
            <Card
              className="border-2 border-dashed hover:border-primary/50 transition-colors cursor-pointer"
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
            >
              <CardContent className="flex flex-col items-center justify-center p-12">
                <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
                  <Upload className="h-8 w-8 text-muted-foreground" />
                </div>
                <h3 className="text-lg font-semibold">Drop any travel image here</h3>
                <p className="mt-1 text-sm text-muted-foreground text-center">or click to browse · JPG, PNG, WebP · Max 10MB</p>
                <div className="mt-4 grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                  {["Instagram/TikTok screenshots", "Vacation photos", "AI-generated images", "Pinterest / blog screenshots"].map(t => (
                    <div key={t} className="flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />{t}</div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              <Card className="overflow-hidden">
                <div className="relative">
                  <img src={preview} alt="Uploaded" className="w-full max-h-96 object-cover" />
                  <Button variant="secondary" size="icon" className="absolute top-3 right-3 h-8 w-8 rounded-full" onClick={clearAll}>
                    <X className="h-4 w-4" />
                  </Button>
                  {/* GPS detected badge — shown immediately before even hitting Analyze */}
                  {gpsDetecting && (
                    <div className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-black/50 px-3 py-1 text-xs text-white backdrop-blur">
                      <Loader2 className="h-3 w-3 animate-spin" /> Checking GPS...
                    </div>
                  )}
                  {!gpsDetecting && clientGps && (
                    <div className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-emerald-600/90 px-3 py-1 text-xs font-semibold text-white backdrop-blur">
                      <CheckCircle2 className="h-3 w-3" /> GPS detected — location will be exact
                    </div>
                  )}
                  {!gpsDetecting && !clientGps && preview && (
                    <div className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-black/50 px-3 py-1 text-xs text-white/80 backdrop-blur">
                      <Eye className="h-3 w-3" /> AI will detect from visual content
                    </div>
                  )}
                </div>
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <ImageIcon className="h-4 w-4" />
                    <span className="truncate">{file?.name}</span>
                    <span className="ml-auto shrink-0">{file ? (file.size / 1024 / 1024).toFixed(1) + " MB" : ""}</span>
                  </div>
                </CardContent>
              </Card>
              {error && <div className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}
              <Button onClick={handleAnalyzePhoto} disabled={analyzing} size="lg"
                className="w-full bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-700 hover:to-pink-700">
                {analyzing ? <><Loader2 className="mr-2 h-5 w-5 animate-spin" />Detecting destination...</>
                  : <><Sparkles className="mr-2 h-5 w-5" />Detect Location & Plan Trip</>}
              </Button>
            </div>
          )}
          <input ref={fileRef} type="file" accept="image/*" className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFileSelect(f); }} />
        </>
      )}

      {/* ── URL MODE ───────────────────────────────────────── */}
      {inputMode === "url" && !analysis && (
        <div className="space-y-4">
          <Card>
            <CardContent className="p-5 space-y-4">
              <div className="space-y-1">
                <label className="text-sm font-semibold text-slate-700">Paste any travel link</label>
                <input
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleAnalyzeUrl()}
                  placeholder="https://maps.google.com/... or Instagram/TikTok/Pinterest URL"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs text-slate-500">
                {[
                  { icon: "🗺️", label: "Google Maps links" },
                  { icon: "📸", label: "Instagram posts" },
                  { icon: "🎵", label: "TikTok travel videos" },
                  { icon: "📌", label: "Pinterest pins" },
                ].map(({ icon, label }) => (
                  <div key={label} className="flex items-center gap-1.5">
                    <span>{icon}</span><span>{label}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
          {error && <div className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}
          <Button onClick={handleAnalyzeUrl} disabled={urlAnalyzing || !urlInput.trim()} size="lg"
            className="w-full bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-700 hover:to-pink-700">
            {urlAnalyzing ? <><Loader2 className="mr-2 h-5 w-5 animate-spin" />Analyzing link...</>
              : <><Sparkles className="mr-2 h-5 w-5" />Detect Location from Link</>}
          </Button>
        </div>
      )}

      {/* ── ANALYSIS RESULT ────────────────────────────────── */}
      {analysis && prefill && (
        <div className="space-y-6">

          {/* Detection card */}
          <Card className="overflow-hidden">
            {/* Image preview (photo or OG image) */}
            {(preview || ogPreview?.imageUrl) && (
              <div className="relative">
                <img
                  src={preview ?? ogPreview!.imageUrl}
                  alt="Location preview"
                  className="w-full max-h-64 object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 p-5 text-white">
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 shrink-0" />
                      <span className="font-bold text-lg leading-tight">
                        {analysis.location.city}{analysis.location.city !== analysis.location.country ? `, ${analysis.location.country}` : ""}
                      </span>
                    </div>
                    {gpsConfirmed
                      ? <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2.5 py-0.5 text-xs font-bold text-white"><CheckCircle2 className="h-3 w-3" /> GPS Confirmed</span>
                      : <ConfidenceBadge level={analysis.confidence} />}
                  </div>
                  {analysis.location.landmark && <p className="text-sm text-white/80 ml-6">📍 {analysis.location.landmark}</p>}
                  {analysis.location.region && analysis.location.region !== analysis.location.city && (
                    <p className="text-xs text-white/60 ml-6 mt-0.5">{analysis.location.region}</p>
                  )}
                </div>
                <div className="absolute top-3 left-3"><ImageTypeBadge type={analysis.imageType} /></div>
              </div>
            )}

            {/* No image (URL mode without OG image) */}
            {!preview && !ogPreview?.imageUrl && (
              <div className="bg-gradient-to-r from-violet-50 to-pink-50 px-5 py-4 border-b">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-violet-600" />
                    <span className="font-bold text-lg text-slate-900">
                      {analysis.location.city}{analysis.location.city !== analysis.location.country ? `, ${analysis.location.country}` : ""}
                    </span>
                  </div>
                  {gpsConfirmed
                    ? <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2.5 py-0.5 text-xs font-bold text-white"><CheckCircle2 className="h-3 w-3" /> GPS Confirmed</span>
                    : <ConfidenceBadge level={analysis.confidence} />}
                </div>
                {analysis.location.landmark && <p className="text-sm text-slate-500 mt-1 ml-6">📍 {analysis.location.landmark}</p>}
              </div>
            )}

            <CardContent className="p-5 space-y-4">
              <p className="text-sm text-muted-foreground leading-relaxed">{analysis.description}</p>

              {/* Activities + vibe */}
              <div className="flex flex-wrap gap-2">
                <Badge variant="outline">🎯 {analysis.vibe}</Badge>
                <Badge variant="outline">👥 {analysis.bestFor}</Badge>
                {analysis.activities.slice(0, 4).map((a, i) => <Badge key={i} variant="secondary">{a}</Badge>)}
              </div>

              {/* Trip at a glance — conversion hook */}
              {prefill && (
                <div className="rounded-xl bg-gradient-to-br from-violet-50 to-pink-50 border border-violet-100 p-4">
                  <p className="text-xs font-semibold text-violet-700 mb-3 flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5" /> Your trip at a glance
                  </p>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="flex items-center gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-100">
                        <Calendar className="h-4 w-4 text-violet-600" />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-slate-900">{prefill.days} days</div>
                        <div className="text-[10px] text-slate-500">Duration</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100">
                        <DollarSign className="h-4 w-4 text-emerald-600" />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-slate-900">${prefill.budget.toLocaleString()}</div>
                        <div className="text-[10px] text-slate-500">Est. budget</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100">
                        <Zap className="h-4 w-4 text-amber-600" />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-slate-900">{prefill.days * 3}+</div>
                        <div className="text-[10px] text-slate-500">Activities</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-100">
                        <Hotel className="h-4 w-4 text-blue-600" />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-slate-900">{prefill.days - 1}</div>
                        <div className="text-[10px] text-slate-500">Hotel nights</div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Alt locations */}
              {analysis.altLocations && analysis.altLocations.length > 0 && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                  <p className="text-xs font-semibold text-amber-700 mb-2">⚠️ Not quite right? It could also be:</p>
                  <div className="flex flex-wrap gap-2">
                    {analysis.altLocations.map((alt, i) => (
                      <button key={i} onClick={() => handleSwitchLocation(alt)}
                        className="flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-blue-400 hover:bg-blue-50 transition-colors">
                        <MapPin className="h-3 w-3 text-amber-500" />
                        {alt.city}, {alt.country}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* ── Generating progress (shown while trip builds) ───── */}
          {generating && !trip && (() => {
            const STAGES = [
              { key: "analyzing",  label: "Analyzing destination & vibe" },
              { key: "finding",    label: "Finding hotels & top activities" },
              { key: "building",   label: "Building day-by-day itinerary" },
              { key: "enriching",  label: "Calculating budget breakdown" },
            ] as const;
            const currentIdx = STAGES.findIndex(s => s.key === stage);
            return (
              <Card className="overflow-hidden border-violet-200">
                <CardContent className="p-6">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-pink-500">
                      <Loader2 className="h-5 w-5 text-white animate-spin" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900">Building your {analysis.location.city} trip</h3>
                      <p className="text-xs text-slate-500">
                        {stage === "analyzing" && "Reading destination details…"}
                        {stage === "finding"   && "Searching hotels & activities…"}
                        {stage === "building"  && "Writing your itinerary…"}
                        {stage === "enriching" && "Finalising budget & tips…"}
                        {!stage               && "Starting up…"}
                      </p>
                    </div>
                  </div>
                  <div className="space-y-2.5">
                    {STAGES.map((s, i) => {
                      const done   = currentIdx > i;
                      const active = currentIdx === i;
                      return (
                        <div key={s.key} className="flex items-center gap-2.5 text-sm">
                          {done ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-500 flex-shrink-0" />
                          ) : active ? (
                            <Loader2 className="h-4 w-4 text-violet-500 animate-spin flex-shrink-0" />
                          ) : (
                            <div className="h-4 w-4 rounded-full border-2 border-slate-200 flex-shrink-0" />
                          )}
                          <span className={done ? "text-slate-600 line-through decoration-emerald-400" : active ? "text-slate-900 font-semibold" : "text-slate-400"}>
                            {s.label}
                          </span>
                          {done && <CheckCircle2 className="h-3 w-3 text-emerald-400 ml-auto flex-shrink-0" />}
                        </div>
                      );
                    })}
                  </div>
                  {/* Animated progress bar */}
                  <div className="mt-4 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-violet-500 to-pink-500 transition-all duration-700"
                      style={{ width: `${currentIdx < 0 ? 5 : ((currentIdx + 1) / STAGES.length) * 100}%` }}
                    />
                  </div>
                </CardContent>
              </Card>
            );
          })()}

          {/* ── Error state ─────────────────────────────────────── */}
          {(error || tripError) && !generating && (
            <Card className="border-red-200 bg-red-50">
              <CardContent className="p-4 flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-red-500 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="text-sm font-semibold text-red-900">Couldn&apos;t build your trip</p>
                  <p className="text-xs text-red-700 mt-1">{error || tripError}</p>
                  {prefill && analysis && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="mt-3 border-red-300 text-red-700 hover:bg-red-100"
                      onClick={() => generateTrip(buildTripInput(prefill, analysis, departureCity))}
                    >
                      Try again
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* ── Blurry Preview + Signup Gate (logged-out only) ─── */}
          {trip && !user && (
            <div className="relative rounded-2xl border-2 border-violet-200 bg-white overflow-hidden shadow-xl">
              {/* Header — clearly visible */}
              <div className="relative bg-gradient-to-r from-violet-600 to-pink-600 p-5 text-white">
                <div className="flex items-center gap-2 mb-1">
                  <Sparkles className="h-4 w-4" />
                  <span className="text-xs font-semibold uppercase tracking-wider opacity-90">Your trip is ready</span>
                </div>
                <h3 className="text-2xl font-bold">Your {analysis.location.city} Trip</h3>
                <p className="text-sm text-white/90 mt-1">
                  {prefill.days} days · {prefill.travelerType} · ${prefill.budget.toLocaleString()} budget
                </p>
                {trip.destinations[0] && (
                  <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-white/20 backdrop-blur px-3 py-1 text-xs">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {trip.destinations[0].itinerary.length} day-by-day activities planned
                  </div>
                )}
              </div>

              {/* Blurry itinerary content */}
              <div className="relative">
                <div className="p-5 space-y-4 select-none pointer-events-none" aria-hidden="true">
                  {trip.destinations[0]?.itinerary.slice(0, 4).map((day) => (
                    <div key={day.dayNumber} className="rounded-xl border border-slate-100 p-4">
                      <div className="flex items-baseline gap-2 mb-2">
                        <span className="text-xs font-semibold text-violet-600">Day {day.dayNumber}</span>
                        <span className="text-sm font-bold text-slate-900">{day.theme}</span>
                      </div>
                      <div className="space-y-2">
                        {day.items.slice(0, 3).map((item, i) => (
                          <div key={i} className="flex items-start gap-2 blur-sm">
                            <span className="text-xs font-mono text-slate-400 w-16 flex-shrink-0">{item.timeSlot}</span>
                            <div className="flex-1 min-w-0">
                              <div className="text-sm font-medium text-slate-800">{item.title}</div>
                              {item.tip && <div className="text-xs text-slate-500 truncate">{item.tip}</div>}
                            </div>
                            <span className="text-xs font-semibold text-slate-600">${item.estimatedCost}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Locked overlay with "first trip free" CTA */}
                <div className="absolute inset-0 bg-gradient-to-t from-white via-white/95 to-transparent flex items-end justify-center pb-6 pt-20">
                  <div className="mx-4 w-full max-w-sm rounded-2xl border border-violet-200 bg-white p-6 text-center shadow-2xl">
                    <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">
                      🎁 Your first trip is on us
                    </div>
                    <h4 className="font-bold text-slate-900 text-lg mt-2">See your full {analysis.location.city} plan</h4>
                    <p className="text-sm text-slate-600 mt-1">
                      Create a free account — unlock all {trip.destinations[0]?.itinerary.length || 7} days, hotel picks, restaurant recs, and full budget breakdown. <span className="font-semibold text-violet-700">First trip completely free.</span>
                    </p>
                    <div className="mt-4 space-y-2">
                      <Button
                        size="lg"
                        className="w-full bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-700 hover:to-pink-700 shadow-lg"
                        onClick={() => {
                          try {
                            sessionStorage.setItem("snapTripHandoff", JSON.stringify({
                              analysis, prefill,
                              previewDataUrl: preview,
                              departureCity,
                              gpsConfirmed,
                              timestamp: Date.now(),
                            }));
                          } catch { /* ignore */ }
                          setShowAuthPrompt(true);
                        }}
                      >
                        <Sparkles className="mr-2 h-4 w-4" />
                        Get My Free Trip Plan
                      </Button>
                      <p className="text-[11px] text-slate-400">No credit card · Free forever for your first trip</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom stat strip */}
              <div className="border-t border-slate-100 grid grid-cols-3 gap-0">
                <div className="p-3 text-center border-r border-slate-100">
                  <div className="text-lg font-bold text-slate-900">{trip.destinations[0]?.itinerary.length || 0}</div>
                  <div className="text-[10px] text-slate-500 uppercase tracking-wider">Days</div>
                </div>
                <div className="p-3 text-center border-r border-slate-100">
                  <div className="text-lg font-bold text-slate-900">${prefill.budget.toLocaleString()}</div>
                  <div className="text-[10px] text-slate-500 uppercase tracking-wider">Total</div>
                </div>
                <div className="p-3 text-center">
                  <div className="text-lg font-bold text-slate-900">
                    {trip.destinations[0]?.itinerary.reduce((sum, d) => sum + d.items.length, 0) || 0}
                  </div>
                  <div className="text-[10px] text-slate-500 uppercase tracking-wider">Activities</div>
                </div>
              </div>
            </div>
          )}

          {/* ── Hook cards: Nepal + Preferences ────────────────── */}
          <div className="grid gap-4 sm:grid-cols-2">
            {/* Himalayan Treks hook */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 to-emerald-900 p-5 text-white">
              <div className="absolute -top-6 -right-6 h-24 w-24 rounded-full bg-emerald-500/20 blur-2xl" />
              <Mountain className="h-7 w-7 text-emerald-400 mb-3" />
              <h4 className="font-bold text-base mb-1">Planning a Himalayan trek?</h4>
              <p className="text-xs text-white/70 mb-4 leading-relaxed">
                EBC, Annapurna, Langtang — real permit costs, altitude data, and teahouse routes built in.
              </p>
              <Link href="/plan/Nepal">
                <Button size="sm" className="bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold">
                  Plan My Trek <ArrowRight className="ml-1.5 h-3 w-3" />
                </Button>
              </Link>
            </div>

            {/* Preferences hook */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-violet-900 to-pink-900 p-5 text-white">
              <div className="absolute -top-6 -right-6 h-24 w-24 rounded-full bg-violet-500/20 blur-2xl" />
              <Settings2 className="h-7 w-7 text-violet-400 mb-3" />
              <h4 className="font-bold text-base mb-1">Want a more personal plan?</h4>
              <p className="text-xs text-white/70 mb-4 leading-relaxed">
                Tell us your travel style, pace, and budget — AI tailors every recommendation just for you.
              </p>
              <Link href="/auth/signup?redirect=/snap-trip">
                <Button size="sm" className="bg-violet-500 hover:bg-violet-600 text-white text-xs font-semibold">
                  Personalize My Trip <ArrowRight className="ml-1.5 h-3 w-3" />
                </Button>
              </Link>
            </div>
          </div>

          <Button variant="ghost" onClick={clearAll} className="w-full">
            <X className="mr-2 h-4 w-4" /> Try a Different Image or Link
          </Button>
        </div>
      )}

      {/* Auth gate — shown when logged-out user clicks unlock */}
      {showAuthPrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <Card className="w-full max-w-md">
            <CardContent className="p-6 text-center space-y-4">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-violet-100 to-pink-100">
                <Lock className="h-7 w-7 text-violet-600" />
              </div>
              <h2 className="text-xl font-bold">Unlock your full trip</h2>
              <p className="text-sm text-muted-foreground">
                Your <strong>{analysis?.location.city}, {analysis?.location.country}</strong> trip is ready.
                Create a free account to see every day, activity, and cost — plus save and customize.
              </p>
              <div className="space-y-2 pt-2">
                <Link href="/auth/signup?redirect=/snap-trip" className="block">
                  <Button className="w-full bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-700 hover:to-pink-700" size="lg">
                    <Sparkles className="mr-2 h-4 w-4" /> Sign Up Free to Unlock
                  </Button>
                </Link>
                <Link href="/auth/login?redirect=/snap-trip" className="block">
                  <Button variant="outline" className="w-full" size="lg">Already have an account? Log In</Button>
                </Link>
              </div>
              <p className="text-[11px] text-slate-400">Free forever · No credit card required</p>
              <button onClick={() => setShowAuthPrompt(false)} className="text-xs text-muted-foreground hover:text-foreground transition-colors">Cancel</button>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
