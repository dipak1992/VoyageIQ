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
  ArrowRight,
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

// ── Main page ─────────────────────────────────────────────────
export default function SnapTripPage() {
  const { user, loading: authLoading } = useAuth();
  const fileRef = useRef<HTMLInputElement>(null);

  // Input mode
  const [inputMode, setInputMode] = useState<"photo" | "url">("photo");
  const [urlInput, setUrlInput] = useState("");
  const [urlAnalyzing, setUrlAnalyzing] = useState(false);

  // Photo state
  const [preview, setPreview] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

  // GPS state — detected CLIENT-SIDE immediately on file select
  const [clientGps, setClientGps] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsDetecting, setGpsDetecting] = useState(false);
  const [gpsConfirmed, setGpsConfirmed] = useState(false);

  // Analysis result
  const [analysis, setAnalysis] = useState<ImageAnalysis | null>(null);
  const [prefill, setPrefill] = useState<Prefill | null>(null);
  const [ogPreview, setOgPreview] = useState<{ title?: string; imageUrl?: string; siteName?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [departureCity, setDepartureCity] = useState("");
  const [showVisualClues, setShowVisualClues] = useState(false);

  // Trip state — pre-generation runs in background; user explicitly views results
  const { trip, loading: generating, error: tripError, generateTrip, reset } = useTrip();
  const [tripReady, setTripReady] = useState(false);        // trip generated, not yet viewed
  const [viewingTrip, setViewingTrip] = useState(false);    // user clicked "View Trip"
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showAuthPrompt, setShowAuthPrompt] = useState(false);

  // When trip finishes generating, mark ready (but don't auto-navigate)
  useEffect(() => {
    if (trip && !tripReady && !viewingTrip) {
      setTripReady(true);
    }
  }, [trip]); // eslint-disable-line react-hooks/exhaustive-deps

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

      // Pre-generate trip in background while user reviews analysis
      if (data.prefill && user) {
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

      if (data.prefill && user) {
        generateTrip(buildTripInput(data.prefill, data.analysis, departureCity));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setUrlAnalyzing(false);
    }
  };

  // ── Generate / view trip ──────────────────────────────────────
  const handleGenerateOrView = () => {
    if (!prefill || !analysis) return;

    if (!user) {
      localStorage.setItem("snapTripPrefill", JSON.stringify({ analysis, prefill, departureCity }));
      setShowAuthPrompt(true);
      return;
    }

    if (trip) {
      // Trip already ready — just show it
      setViewingTrip(true);
      return;
    }

    // Not yet started (e.g. settings changed) — generate now
    generateTrip(buildTripInput(prefill, analysis, departureCity));
  };

  // When settings change after pre-generation, re-generate
  const handleSettingsChange = (newPrefill: Prefill) => {
    setPrefill(newPrefill);
    setTripReady(false);
    reset();
    if (user) {
      generateTrip(buildTripInput(newPrefill, analysis!, departureCity));
    }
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

  // Resume after login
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
      <Button variant="ghost" onClick={() => setViewingTrip(false)} className="mb-4">
        <ArrowLeft className="mr-2 h-4 w-4" /> Back to Analysis
      </Button>
      <div className="mb-6">
        <h2 className="text-2xl font-bold">Your {analysis?.location.city}, {analysis?.location.country} Trip</h2>
        <p className="text-muted-foreground">{prefill?.days} days · ${prefill?.budget.toLocaleString()} budget</p>
      </div>
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {trip.destinations.map((dest) => (
          <DestinationCard key={dest.destinationSlug} destination={dest} onSelect={setSelectedSlug} />
        ))}
      </div>
      <ShareExperiencePrompt tripId={trip.id} destinationName={analysis?.location.country ?? undefined} sessionKey="share_prompt_snap" />
    </div>
  );

  // ── Destination detail ────────────────────────────────────────
  if (trip && viewingTrip && selectedSlug) {
    const dest = trip.destinations.find((d) => d.destinationSlug === selectedSlug);
    if (dest) return (
      <div className="mx-auto max-w-5xl px-4 py-8">
        <div className="mb-4 flex items-center justify-between">
          <Button variant="ghost" onClick={() => setSelectedSlug(null)}>
            <ArrowLeft className="mr-2 h-4 w-4" /> Back to results
          </Button>
          <Button variant={saved ? "default" : "outline"} onClick={handleSaveTrip} disabled={saving}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : saved ? <BookmarkCheck className="mr-2 h-4 w-4" /> : <Bookmark className="mr-2 h-4 w-4" />}
            {saved ? "Saved" : "Save This Trip"}
          </Button>
        </div>
        <h1 className="text-3xl font-bold mb-1">{dest.name}</h1>
        <p className="text-muted-foreground mb-6">{dest.country} · {dest.daysAllocated} days · ~${dest.estimatedTotal.realistic.toLocaleString()}</p>
        <p className="mb-6 text-muted-foreground leading-relaxed">{dest.explanation}</p>
        {dest.destinationSlug?.startsWith("nepal-") && (
          <div className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <div className="flex-1">
              <p className="font-semibold text-emerald-900 text-sm">Unlock the full Nepal experience</p>
              <p className="text-emerald-700 text-xs mt-1">Pro includes AI-personalized itinerary, full budget breakdown, Kathmandu add-on, and 4 alternative treks.</p>
            </div>
            <Link href="/pricing" className="shrink-0"><Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">Upgrade to Pro</Button></Link>
          </div>
        )}
        <div className="space-y-4">
          {dest.itinerary.map((day) => (
            <Card key={day.dayNumber}><CardContent className="p-5">
              <h3 className="font-semibold">Day {day.dayNumber}: {day.theme}</h3>
              <p className="text-sm text-muted-foreground mb-3">{day.summary}</p>
              <div className="space-y-2">
                {day.items.map((item, idx) => (
                  <div key={idx} className="flex items-start gap-3 text-sm">
                    <span className="shrink-0 text-xs text-muted-foreground w-24">{item.timeSlot}</span>
                    <div>
                      <span className="font-medium">{item.title}</span>
                      <span className="text-muted-foreground"> — ${item.estimatedCost}</span>
                      {item.tip && <p className="text-xs text-muted-foreground mt-0.5">💡 {item.tip}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent></Card>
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

              {/* Detected text from image */}
              {analysis.detectedText?.length > 0 && (
                <div className="rounded-lg bg-slate-50 border p-3">
                  <p className="text-xs font-semibold text-slate-500 mb-1.5">📝 Text detected in image</p>
                  <div className="flex flex-wrap gap-1.5">
                    {analysis.detectedText.map((t, i) => (
                      <span key={i} className="rounded bg-white border border-slate-200 px-2 py-0.5 text-xs text-slate-600 font-mono">{t}</span>
                    ))}
                  </div>
                </div>
              )}

              {/* Activities + vibe */}
              <div className="flex flex-wrap gap-2">
                <Badge variant="outline">🎯 {analysis.vibe}</Badge>
                <Badge variant="outline">👥 {analysis.bestFor}</Badge>
                {analysis.activities.slice(0, 4).map((a, i) => <Badge key={i} variant="secondary">{a}</Badge>)}
              </div>

              {/* Visual clues */}
              {analysis.visualClues?.length > 0 && (
                <button onClick={() => setShowVisualClues(v => !v)}
                  className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors">
                  <Eye className="h-3.5 w-3.5" />
                  {showVisualClues ? "Hide" : "Show"} how AI identified this location
                </button>
              )}
              {showVisualClues && analysis.visualClues?.length > 0 && (
                <ul className="space-y-1 rounded-lg bg-slate-50 p-3">
                  {analysis.visualClues.map((clue, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs text-slate-600">
                      <span className="text-emerald-500 shrink-0 mt-0.5">✓</span>{clue}
                    </li>
                  ))}
                </ul>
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

          {/* Trip settings */}
          <Card>
            <CardContent className="p-5 space-y-4">
              <h3 className="font-semibold flex items-center gap-2">
                <Compass className="h-4 w-4 text-primary" />
                Trip Settings
                <span className="text-xs text-muted-foreground font-normal">(auto-detected — adjust if needed)</span>
              </h3>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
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

              {(error || tripError) && (
                <div className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error || tripError}</div>
              )}

              {/* Smart CTA — changes based on pre-generation state */}
              <Button onClick={handleGenerateOrView} disabled={generating && !trip} size="lg" className={`w-full transition-all ${tripReady ? "bg-emerald-600 hover:bg-emerald-700" : ""}`}>
                {tripReady ? (
                  <><CheckCircle2 className="mr-2 h-5 w-5" />Your Trip is Ready — View Now <ArrowRight className="ml-2 h-4 w-4" /></>
                ) : generating ? (
                  <><Loader2 className="mr-2 h-5 w-5 animate-spin" />Building your {analysis.location.city} trip in background...</>
                ) : (
                  <><Sparkles className="mr-2 h-5 w-5" />Generate Trip to {analysis.location.city}</>
                )}
              </Button>

              {/* Subtle pre-generation hint */}
              {generating && !trip && (
                <p className="text-center text-xs text-muted-foreground">
                  ✨ Pre-generating your trip while you review — it&apos;ll be ready when you are
                </p>
              )}
            </CardContent>
          </Card>

          <Button variant="ghost" onClick={clearAll} className="w-full">
            <X className="mr-2 h-4 w-4" /> Try a Different Image or Link
          </Button>
        </div>
      )}

      {/* Auth gate */}
      {showAuthPrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <Card className="w-full max-w-md">
            <CardContent className="p-6 text-center space-y-4">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-violet-100 to-pink-100">
                <Lock className="h-7 w-7 text-violet-600" />
              </div>
              <h2 className="text-xl font-bold">Sign up to generate your trip</h2>
              <p className="text-sm text-muted-foreground">
                We detected <strong>{analysis?.location.city}, {analysis?.location.country}</strong>.
                Create a free account to get your full AI itinerary.
              </p>
              <div className="space-y-2 pt-2">
                <Link href="/auth/signup" className="block">
                  <Button className="w-full bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-700 hover:to-pink-700" size="lg">
                    <Sparkles className="mr-2 h-4 w-4" /> Sign Up Free
                  </Button>
                </Link>
                <Link href="/auth/login" className="block">
                  <Button variant="outline" className="w-full" size="lg">Already have an account? Log In</Button>
                </Link>
              </div>
              <button onClick={() => setShowAuthPrompt(false)} className="text-xs text-muted-foreground hover:text-foreground transition-colors">Cancel</button>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
