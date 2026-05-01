"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useUserPlan } from "@/hooks/use-user-plan";
import posthog from "posthog-js";
import { useTrip } from "@/hooks/use-trip";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { UpgradeGate } from "@/components/upgrade-gate";
import {
  Camera, Upload, Loader2, MapPin, Sparkles, ImageIcon,
  X, Lock, ArrowLeft, Compass, Bookmark, BookmarkCheck,
  CheckCircle2, AlertCircle, HelpCircle, Eye, Link2,
  ArrowRight, Calendar, DollarSign, Hotel, Zap, Mountain,
  Settings2, RefreshCw, Globe, Utensils, Clock, Star,
  Sun, CloudRain, Sunrise, Moon, Share2,
} from "lucide-react";
import Link from "next/link";
import type { TripInputData } from "@/types/trip";
import { ShareExperiencePrompt } from "@/components/trip/share-experience-prompt";
import { ReelsView } from "@/components/trip/reels-view";
import type { ImageAnalysis } from "@/app/api/trip/from-image/route";
import { resizeImage, extractClientGps } from "@/lib/snap/image-utils";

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

// ── Build TripInputData with safe enum normalization ──────────
const VALID_TRAVELER_TYPES = ["solo", "couple", "family", "friends"] as const;
const VALID_PACES = ["relaxed", "moderate", "packed"] as const;
const VALID_SEASONS = ["spring", "summer", "fall", "winter"] as const;

function normalizeTravelerType(raw: string): TripInputData["travelerType"] {
  const lower = (raw || "").toLowerCase();
  if (VALID_TRAVELER_TYPES.includes(lower as typeof VALID_TRAVELER_TYPES[number])) {
    return lower as TripInputData["travelerType"];
  }
  if (lower.includes("couple") || lower.includes("romantic")) return "couple";
  if (lower.includes("family") || lower.includes("kid")) return "family";
  if (lower.includes("friend") || lower.includes("group")) return "friends";
  return "solo";
}

function normalizePace(raw: string): TripInputData["travelPace"] {
  const lower = (raw || "").toLowerCase();
  if (VALID_PACES.includes(lower as typeof VALID_PACES[number])) {
    return lower as TripInputData["travelPace"];
  }
  if (lower.includes("relax") || lower.includes("slow") || lower.includes("easy")) return "relaxed";
  if (lower.includes("pack") || lower.includes("fast") || lower.includes("intense")) return "packed";
  return "moderate";
}

function normalizeSeason(raw: string): TripInputData["season"] {
  const lower = (raw || "").toLowerCase();
  if (VALID_SEASONS.includes(lower as typeof VALID_SEASONS[number])) {
    return lower as TripInputData["season"];
  }
  if (lower.includes("spring")) return "spring";
  if (lower.includes("fall") || lower.includes("autumn")) return "fall";
  if (lower.includes("winter") || lower.includes("snow") || lower.includes("cold")) return "winter";
  return "summer"; // dry-season, monsoon, and unknown all map to summer
}

function buildTripInput(prefill: Prefill, analysis: ImageAnalysis, departureCity: string): TripInputData {
  return {
    budget: Math.max(100, Math.min(100000, Math.round(prefill.budget || 500))),
    currency: "USD",
    days: Math.max(1, Math.min(60, Math.round(prefill.days || 5))),
    travelerType: normalizeTravelerType(prefill.travelerType),
    travelers: 1,
    interests: prefill.interests?.length ? prefill.interests.slice(0, 10) : ["culture", "food"],
    travelPace: normalizePace(prefill.travelPace),
    season: normalizeSeason(prefill.season),
    departureCity: departureCity.trim() || "New York",
    destinationCountry: prefill.destinationCountry || analysis.location.country || "",
    specificDestination: prefill.specificDestination || analysis.location.city || "",
    flexibility: "moderate",
    dietaryNeeds: [],
    accessibility: [],
  };
}

// ── Fun travel facts for loading screens ──────────────────────
const TRAVEL_FACTS = [
  "Japan has over 6,852 islands — and counting.",
  "France is the most visited country on Earth: 89 million tourists/year.",
  "Iceland has no mosquitoes. Seriously, zero.",
  "There are more than 7,000 languages spoken worldwide.",
  "Singapore's airport has a butterfly garden with 1,000 butterflies.",
  "Venice is built on 118 small islands connected by 400+ bridges.",
  "The Great Wall of China spans over 13,000 miles.",
  "Bhutan measures success by Gross National Happiness.",
  "Colombia is the world's #1 emerald producer.",
  "New Zealand was the first country to give women the right to vote.",
  "Thailand's real name has 168 characters — the longest country name in the world.",
  "Switzerland has 7,000+ lakes, one for every 1,200 people.",
  "Morocco has a goat tree — goats actually climb argan trees.",
  "Norway has a town called Hell. It freezes over every winter.",
  "Australia's Great Barrier Reef is visible from space.",
];

const DETECTING_STEPS = [
  "Detecting location from your photo...",
  "Scanning for text, signs & geotags...",
  "Matching architecture & landscape patterns...",
  "Building your personalized itinerary...",
  "Adding local tips & hidden gems...",
];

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

function EnhancedDetectionBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-violet-500 to-pink-500 px-2.5 py-1 text-xs font-bold text-white shadow-sm">
      <Sparkles className="h-3 w-3" /> Enhanced AI Detection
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

// ── Read landing-page handoff synchronously ───────────────────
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
// ── Season/mood/time icons ───────────────────────────────────
function SeasonIcon({ season }: { season: string }) {
  if (season?.includes("winter") || season?.includes("snow")) return <CloudRain className="h-3.5 w-3.5" />;
  if (season?.includes("spring")) return <Sun className="h-3.5 w-3.5" />;
  if (season?.includes("monsoon")) return <CloudRain className="h-3.5 w-3.5" />;
  return <Sun className="h-3.5 w-3.5" />;
}
function TimeIcon({ time }: { time: string }) {
  if (time?.includes("night")) return <Moon className="h-3.5 w-3.5" />;
  if (time?.includes("sunrise") || time?.includes("golden")) return <Sunrise className="h-3.5 w-3.5" />;
  return <Clock className="h-3.5 w-3.5" />;
}

export default function SnapTripPage() {
  const { user, loading: authLoading } = useAuth();
  const { isPremium } = useUserPlan();
  const fileRef = useRef<HTMLInputElement>(null);
  const handoffProcessed = useRef(false);

  // Input mode
  const [inputMode, setInputMode] = useState<"photo" | "url">("photo");
  const [urlInput, setUrlInput] = useState("");
  const [urlAnalyzing, setUrlAnalyzing] = useState(false);

  // Photo state
  const [preview, setPreview] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

  // GPS
  const [clientGps, setClientGps] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsDetecting, setGpsDetecting] = useState(false);
  const [gpsConfirmed, setGpsConfirmed] = useState(false);

  // Enhanced detection (Google Vision fallback)
  const [enhancedDetection, setEnhancedDetection] = useState<{
    used: boolean; upgraded: boolean; previousScore: number; finalScore: number;
  } | null>(null);

  // Analysis result
  const [analysis, setAnalysis] = useState<ImageAnalysis | null>(null);
  const [prefill, setPrefill] = useState<Prefill | null>(null);
  const [ogPreview, setOgPreview] = useState<{ title?: string; imageUrl?: string; siteName?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [departureCity, setDepartureCity] = useState("");

  // Trip state
  const { trip, loading: generating, error: tripError, upgradeRequired, stage, generateTrip, reset } = useTrip();
  const [tripReady, setTripReady] = useState(false);
  const [viewingTrip, setViewingTrip] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showAuthPrompt, setShowAuthPrompt] = useState(false);
  const [showReels, setShowReels] = useState(false);

  // Fun fact rotation for loading states
  const [factIndex, setFactIndex] = useState(0);
  const [detectStep, setDetectStep] = useState(0);

  // Rotate fun facts every 3.5s during generation
  useEffect(() => {
    if (!generating && !analyzing) return;
    const id = setInterval(() => setFactIndex(i => (i + 1) % TRAVEL_FACTS.length), 3500);
    return () => clearInterval(id);
  }, [generating, analyzing]);

  // Rotate detecting steps every 2s during analysis
  useEffect(() => {
    if (!analyzing) { setDetectStep(0); return; }
    const id = setInterval(() => setDetectStep(i => (i + 1) % DETECTING_STEPS.length), 2000);
    return () => clearInterval(id);
  }, [analyzing]);

  // When trip finishes generating
  useEffect(() => {
    if (trip && !tripReady && !viewingTrip) {
      setTripReady(true);
      if (user) setViewingTrip(true);
    }
  }, [trip, user]); // eslint-disable-line react-hooks/exhaustive-deps

  // Post-signup: auto-show or re-generate
  useEffect(() => {
    if (!user) return;
    if (trip) { setViewingTrip(true); return; }
    if (analysis && prefill && !generating) {
      generateTrip(buildTripInput(prefill, analysis, departureCity));
    }
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── File select — auto-triggers analysis for instant feel ────
  const handleFileSelect = useCallback(async (f: File) => {
    if (!f.type.startsWith("image/")) { setError("Please upload an image file (JPG, PNG, WebP)"); return; }
    if (f.size > 10 * 1024 * 1024) { setError("Image must be under 10MB"); return; }

    setPreview(URL.createObjectURL(f));
    setFile(f);
    setAnalysis(null); setPrefill(null); setError(null);
    setClientGps(null); setGpsConfirmed(false);
    reset(); setSaved(false);
    setTripReady(false); setViewingTrip(false);
    if (fileRef.current) fileRef.current.value = "";

    // Start GPS extraction (non-blocking) and auto-analyze in parallel
    setGpsDetecting(true);
    extractClientGps(f).then((gps) => {
      setClientGps(gps);
      setGpsDetecting(false);
    });

    // Auto-start image analysis immediately (no extra click needed)
    setAnalyzing(true);
    posthog.capture("snap_trip_upload", { file_size_mb: +(f.size / 1024 / 1024).toFixed(2) });
    try {
      const resized = await resizeImage(f);
      const formData = new FormData();
      formData.append("image", resized);
      const res = await fetch("/api/trip/from-image", { method: "POST", body: formData, signal: AbortSignal.timeout(65_000) });
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Failed to analyze image");
      }
      const data = await res.json();
      setAnalysis(data.analysis);
      setPrefill(data.prefill);
      setGpsConfirmed(!!data.gpsConfirmed);
      setEnhancedDetection(data.enhancedDetection ?? null);
      // Only auto-generate trip if user is logged in (saves AI cost for anonymous)
      if (data.prefill && user) {
        generateTrip(buildTripInput(data.prefill, data.analysis, departureCity));
      }
    } catch (err) {
      setError(err instanceof DOMException && err.name === "TimeoutError"
        ? "Image analysis timed out. Please try again with a smaller or clearer image."
        : err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setAnalyzing(false);
    }
  }, [reset, departureCity, generateTrip, user]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const f = e.dataTransfer.files[0];
    if (f?.type.startsWith("image/")) handleFileSelect(f);
  }, [handleFileSelect]);

  // ── Analyze photo ───────────────────────────────────────────
  const handleAnalyzePhoto = async () => {
    if (!file) return;
    setAnalyzing(true); setError(null);
    posthog.capture("snap_trip_upload", { file_size_mb: +(file.size / 1024 / 1024).toFixed(2) });

    try {
      const resized = await resizeImage(file);
      const formData = new FormData();
      formData.append("image", resized);

      const res = await fetch("/api/trip/from-image", { method: "POST", body: formData, signal: AbortSignal.timeout(65_000) });
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Failed to analyze image");
      }

      const data = await res.json();
      setAnalysis(data.analysis);
      setPrefill(data.prefill);
      setGpsConfirmed(!!data.gpsConfirmed);
      setEnhancedDetection(data.enhancedDetection ?? null);

      // Only auto-generate trip if user is logged in
      if (data.prefill && user) {
        generateTrip(buildTripInput(data.prefill, data.analysis, departureCity));
      }
    } catch (err) {
      setError(err instanceof DOMException && err.name === "TimeoutError"
        ? "Image analysis timed out. Please try again with a smaller or clearer image."
        : err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setAnalyzing(false);
    }
  };

  // ── Analyze URL ─────────────────────────────────────────────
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

      // Only auto-generate trip if user is logged in
      if (data.prefill && user) {
        generateTrip(buildTripInput(data.prefill, data.analysis, departureCity));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setUrlAnalyzing(false);
    }
  };

  const [customizing, setCustomizing] = useState(false);

  const handleSettingsChange = (newPrefill: Prefill) => {
    setPrefill(newPrefill);
    setTripReady(false);
    setViewingTrip(false);
    reset();
    generateTrip(buildTripInput(newPrefill, analysis!, departureCity));
  };

  // ── Paid customization via /api/trip/customize ──────────────
  const handleCustomize = async (newPrefill: Prefill) => {
    if (!analysis) return;
    setCustomizing(true);
    setPrefill(newPrefill);
    setTripReady(false);
    reset();

    try {
      const originalInput = buildTripInput(prefill!, analysis, departureCity);
      const adjustments: Partial<TripInputData> = {
        days: newPrefill.days,
        budget: newPrefill.budget,
        travelPace: newPrefill.travelPace as TripInputData["travelPace"],
        season: newPrefill.season as TripInputData["season"],
        travelerType: newPrefill.travelerType as TripInputData["travelerType"],
      };

      const res = await fetch("/api/trip/customize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ originalInput, adjustments }),
      });

      if (!res.ok) {
        const errData = await res.json();
        if (errData.upgradeRequired) {
          // Fallback: show upgrade prompt (shouldn't happen since gated)
          setError("Upgrade to Pro to customize your trip.");
        } else {
          throw new Error(errData.error || "Failed to customize");
        }
        return;
      }

      // Refresh the trip with the adjusted inputs after the premium check passes.
      generateTrip(buildTripInput(newPrefill, analysis, departureCity));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Customization failed");
    } finally {
      setCustomizing(false);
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
    reset(); setSaved(false);
    setTripReady(false); setViewingTrip(false);
  };

  // Read handoff from sessionStorage on client mount (useEffect guarantees client-side)
  // This replaces the old useState initializer which failed during SSR hydration
  useEffect(() => {
    if (handoffProcessed.current) return;
    handoffProcessed.current = true;

    const h = readHandoff();
    if (h) {
      sessionStorage.removeItem("snapTripHandoff");
      setAnalysis(h.analysis);
      setPrefill(h.prefill);
      if (h.previewDataUrl) setPreview(h.previewDataUrl);
      if (h.gpsConfirmed) setGpsConfirmed(true);
      if (h.departureCity) setDepartureCity(h.departureCity);
      if (h.prefill && h.analysis) {
        generateTrip(buildTripInput(h.prefill, h.analysis, h.departureCity || ""));
      }
      return;
    }

    // Legacy: post-login resume from localStorage
    if (user) {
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
  }, [user, generateTrip]);

  if (authLoading) return (
    <div className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );

  // ══════════════════════════════════════════════════════════════
  // ── VIEW: Single Immersive Trip Detail ───────────────────────
  // ══════════════════════════════════════════════════════════════
  if (trip && viewingTrip) {
    const dest = trip.destinations[0]; // Single trip — always show the first destination
    if (dest) return (
      <>
      {showReels && (
        <ReelsView
          trip={trip}
          preview={preview}
          onClose={() => setShowReels(false)}
          onShare={() => { /* TODO: share modal */ }}
          onSave={handleSaveTrip}
          saved={saved}
        />
      )}
      <div className="mx-auto max-w-4xl px-4 py-8">
        {/* ── Top bar ────────────────────────────────────────────── */}
        <div className="mb-6 flex items-center justify-between">
          <Button variant="ghost" onClick={() => { setViewingTrip(false); clearAll(); }} className="text-slate-600">
            <ArrowLeft className="mr-2 h-4 w-4" /> Snap another photo
          </Button>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowReels(true)}
              className="text-violet-600 border-violet-200 hover:bg-violet-50"
            >
              <svg className="mr-1.5 h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" /><line x1="2" y1="10" x2="22" y2="10" /><line x1="10" y1="2" x2="10" y2="10" /><polygon points="16 14 12 17 12 11" fill="currentColor" /></svg>
              Reels View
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
        </div>

        {/* ── Hero section with photo backdrop ───────────────────── */}
        <div className="relative overflow-hidden rounded-3xl mb-8 shadow-2xl">
          {preview ? (
            <>
              <img src={preview} alt={dest.name} className="w-full h-64 sm:h-80 object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-black/10" />
            </>
          ) : (
            <div className="h-64 sm:h-80 bg-gradient-to-br from-slate-900 to-slate-800">
              <div className="absolute inset-0 bg-gradient-to-br from-violet-900/40 to-pink-900/20" />
            </div>
          )}
          <div className="absolute top-4 left-4 flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/90 px-2.5 py-1 text-xs font-bold text-white backdrop-blur">
              <Sparkles className="h-3 w-3" /> AI-Generated Trip
            </span>
            {analysis && <ImageTypeBadge type={analysis.imageType} />}
          </div>
          <div className="absolute top-4 right-4 flex flex-col items-end gap-1.5">
            {gpsConfirmed
              ? <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2.5 py-1 text-xs font-bold text-white"><CheckCircle2 className="h-3 w-3" /> GPS Verified</span>
              : analysis && <ConfidenceBadge level={analysis.confidence} />}
            {enhancedDetection?.upgraded && <EnhancedDetectionBadge />}
          </div>
          <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-8">
            <div className="flex items-center gap-2 text-white/60 text-sm mb-1">
              <MapPin className="h-3.5 w-3.5" /> {dest.country}
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-white mb-2">{dest.name}</h1>
            <p className="text-white/70 leading-relaxed max-w-xl text-sm sm:text-base">{dest.explanation}</p>
            {/* Conversion nudge for non-Pro users when enhanced detection was used */}
            {enhancedDetection?.upgraded && !isPremium && (
              <Link href="/pricing?checkout=pro_monthly&feature=enhanced_detection" className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/15 backdrop-blur px-3 py-1.5 text-xs font-medium text-white/90 hover:bg-white/25 transition-colors">
                <Sparkles className="h-3 w-3 text-amber-300" />
                Stronger photo clues found. Pro unlocks higher-volume planning and rewrites
                <ArrowRight className="h-3 w-3" />
              </Link>
            )}
            {/* Mood/season/time tags */}
            {analysis && (
              <div className="mt-4 flex flex-wrap gap-2">
                {analysis.detectedMood && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 backdrop-blur px-2.5 py-1 text-xs font-medium text-white/90">
                    <Star className="h-3 w-3" /> {analysis.detectedMood.replace(/-/g, " ")}
                  </span>
                )}
                {analysis.detectedSeason && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 backdrop-blur px-2.5 py-1 text-xs font-medium text-white/90">
                    <SeasonIcon season={analysis.detectedSeason} /> {analysis.detectedSeason.replace(/-/g, " ")}
                  </span>
                )}
                {analysis.activityFocus && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 backdrop-blur px-2.5 py-1 text-xs font-medium text-white/90">
                    <Compass className="h-3 w-3" /> {analysis.activityFocus.replace(/-/g, " ")}
                  </span>
                )}
                {analysis.detectedTimeOfDay && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 backdrop-blur px-2.5 py-1 text-xs font-medium text-white/90">
                    <TimeIcon time={analysis.detectedTimeOfDay} /> {analysis.detectedTimeOfDay.replace(/-/g, " ")}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* ── Trip overview bar ──────────────────────────────────── */}
        <div className="mb-6 rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-slate-100">
            {[
              { icon: <Calendar className="h-4 w-4 text-violet-600" />, bg: "bg-violet-50", val: `${dest.daysAllocated} days`, sub: "Duration" },
              { icon: <DollarSign className="h-4 w-4 text-emerald-600" />, bg: "bg-emerald-50", val: `$${dest.estimatedTotal.realistic.toLocaleString()}`, sub: "Realistic cost" },
              { icon: <Zap className="h-4 w-4 text-amber-600" />, bg: "bg-amber-50", val: `${dest.itinerary.reduce((s, d) => s + d.items.length, 0)}`, sub: "Activities" },
              { icon: <Hotel className="h-4 w-4 text-blue-600" />, bg: "bg-blue-50", val: `${Math.max(0, dest.daysAllocated - 1)}`, sub: "Hotel nights" },
            ].map((s) => (
              <div key={s.sub} className="flex items-center gap-3 p-4">
                <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${s.bg} flex-shrink-0`}>{s.icon}</div>
                <div>
                  <div className="text-lg font-bold text-slate-900">{s.val}</div>
                  <div className="text-xs text-slate-500">{s.sub}</div>
                </div>
              </div>
            ))}
          </div>
          {/* Budget tiers */}
          <div className="border-t border-slate-100 px-4 py-3 bg-slate-50/50">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">Budget range:</span>
              <div className="flex items-center gap-4">
                <span className="text-emerald-700 font-medium">Budget ${dest.estimatedTotal.min.toLocaleString()}</span>
                <span className="text-blue-700 font-medium">Realistic ${dest.estimatedTotal.realistic.toLocaleString()}</span>
                <span className="text-violet-700 font-medium">Comfort ${dest.estimatedTotal.premium.toLocaleString()}</span>
              </div>
            </div>
          </div>
        </div>

        {/* ── Practical info strip ──────────────────────────────── */}
        {analysis && (
          <div className="mb-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { icon: <Globe className="h-4 w-4" />, label: analysis.location.country, sub: "Country" },
              { icon: <MapPin className="h-4 w-4" />, label: analysis.location.region || analysis.location.city, sub: "Region" },
              { icon: <Compass className="h-4 w-4" />, label: analysis.vibe || "Cultural", sub: "Vibe" },
              { icon: <Star className="h-4 w-4" />, label: analysis.bestFor || "Everyone", sub: "Best for" },
            ].map((item) => (
              <div key={item.sub} className="rounded-xl border border-slate-100 bg-white p-3">
                <div className="flex items-center gap-2 text-slate-600 mb-1">{item.icon}<span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{item.sub}</span></div>
                <p className="text-sm font-semibold text-slate-900 capitalize">{item.label}</p>
              </div>
            ))}
          </div>
        )}

          {/* ── Shareable Trip Card ──────────────────────────────── */}
          <div className="mb-6 rounded-2xl border border-violet-200 bg-gradient-to-br from-violet-50 to-pink-50 p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Share2 className="h-4 w-4 text-violet-600" />
                <span className="text-sm font-bold text-slate-900">Share this trip</span>
              </div>
              <span className="text-xs text-slate-500">Help friends discover SnapTrip</span>
            </div>
            <div className="rounded-xl bg-white border border-slate-200 p-4 shadow-sm">
              <div className="flex items-center gap-3">
                {preview && (
                  <img src={preview} alt="" className="h-16 w-16 rounded-lg object-cover shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-slate-900">{dest.name}</p>
                  <p className="text-xs text-slate-500">{dest.daysAllocated} days · ~${dest.estimatedTotal.realistic.toLocaleString()}</p>
                  <p className="text-[10px] text-violet-600 font-medium mt-0.5">Reality-checked with SnapTrip</p>
                </div>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-4 gap-2">
              <button
                onClick={() => {
                  const text = `Check out this ${dest.daysAllocated}-day trip to ${dest.name}! 🌍`;
                  const url = window.location.href;
                  window.open(`https://wa.me/?text=${encodeURIComponent(text + " " + url)}`, "_blank");
                }}
                className="flex flex-col items-center gap-1 rounded-lg border border-slate-200 bg-white p-2.5 hover:bg-emerald-50 hover:border-emerald-200 transition-colors"
              >
                <span className="text-green-600 text-lg">💬</span>
                <span className="text-[10px] font-medium text-slate-600">WhatsApp</span>
              </button>
              <button
                onClick={() => {
                  const text = `I just planned a ${dest.daysAllocated}-day trip to ${dest.name} with AI! 🌍`;
                  const url = window.location.href;
                  window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`, "_blank");
                }}
                className="flex flex-col items-center gap-1 rounded-lg border border-slate-200 bg-white p-2.5 hover:bg-sky-50 hover:border-sky-200 transition-colors"
              >
                <span className="text-lg">𝕏</span>
                <span className="text-[10px] font-medium text-slate-600">Post</span>
              </button>
              <button
                onClick={() => {
                  const url = window.location.href;
                  window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`, "_blank");
                }}
                className="flex flex-col items-center gap-1 rounded-lg border border-slate-200 bg-white p-2.5 hover:bg-blue-50 hover:border-blue-200 transition-colors"
              >
                <span className="text-blue-600 text-lg">f</span>
                <span className="text-[10px] font-medium text-slate-600">Share</span>
              </button>
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(window.location.href);
                  } catch {}
                }}
                className="flex flex-col items-center gap-1 rounded-lg border border-slate-200 bg-white p-2.5 hover:bg-violet-50 hover:border-violet-200 transition-colors"
              >
                <span className="text-lg">🔗</span>
                <span className="text-[10px] font-medium text-slate-600">Copy</span>
              </button>
            </div>
          </div>

        {/* ── Alt locations footnote ─────────────────────────────── */}
        {analysis?.altLocations && analysis.altLocations.length > 0 && (
          <div className="mb-6 rounded-xl border border-slate-200 bg-slate-50 p-3 flex items-center gap-2">
            <span className="text-xs text-slate-500">AI also considered:</span>
            <div className="flex flex-wrap gap-1.5">
              {analysis.altLocations.map((alt, i) => (
                <button key={i} onClick={() => handleSwitchLocation(alt)}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:border-violet-300 hover:bg-violet-50 transition-colors">
                  <MapPin className="h-2.5 w-2.5 text-slate-400" />
                  {alt.city}, {alt.country}
                  <span className="text-slate-400">({alt.confidenceScore}%)</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ── Customize panel — GATED behind Pro ─────────────────── */}
        {prefill && analysis && (
          <div className="mb-6">
            <UpgradeGate
              isPremium={isPremium}
              feature="trip customization"
              title="Customize Your Trip"
              description="Pro members can adjust days, budget, travel pace, season & more — then regenerate a personalized itinerary."
            >
              <div className="rounded-2xl border border-violet-200 bg-white overflow-hidden">
                <div className="flex items-center gap-2 p-4 border-b border-violet-100 bg-violet-50/50">
                  <Settings2 className="h-4 w-4 text-violet-600" />
                  <span className="font-semibold text-sm text-slate-900">Customize your trip</span>
                  <span className="text-[13px] text-slate-500">· adjust & regenerate</span>
                </div>
                <div className="p-4 space-y-4">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <div className="space-y-1">
                      <label className="text-[13px] text-muted-foreground font-medium">Days</label>
                      <select value={prefill.days}
                        onChange={(e) => { const d = Number(e.target.value); handleCustomize({ ...prefill, days: d, budget: d * (prefill.dailyBudget || 150) }); }}
                        className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm focus:ring-2 focus:ring-violet-500 focus:border-violet-500">
                        {[2,3,4,5,6,7,8,9,10,12,14].map(d => <option key={d} value={d}>{d} days</option>)}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[13px] text-muted-foreground font-medium">Budget (USD)</label>
                      <input type="number" value={prefill.budget}
                        onBlur={(e) => handleCustomize({ ...prefill, budget: Number(e.target.value) })}
                        onChange={(e) => setPrefill({ ...prefill, budget: Number(e.target.value) })}
                        className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm focus:ring-2 focus:ring-violet-500 focus:border-violet-500" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[13px] text-muted-foreground font-medium">Traveler</label>
                      <select value={prefill.travelerType}
                        onChange={(e) => handleCustomize({ ...prefill, travelerType: e.target.value })}
                        className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm focus:ring-2 focus:ring-violet-500 focus:border-violet-500">
                        <option value="solo">Solo</option>
                        <option value="couple">Couple</option>
                        <option value="family">Family</option>
                        <option value="friends">Friends</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[13px] text-muted-foreground font-medium">Pace</label>
                      <select value={prefill.travelPace}
                        onChange={(e) => handleCustomize({ ...prefill, travelPace: e.target.value })}
                        className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm focus:ring-2 focus:ring-violet-500 focus:border-violet-500">
                        <option value="relaxed">Relaxed</option>
                        <option value="moderate">Moderate</option>
                        <option value="packed">Packed</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[13px] text-muted-foreground font-medium">Season</label>
                      <select value={prefill.season}
                        onChange={(e) => handleCustomize({ ...prefill, season: e.target.value })}
                        className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm focus:ring-2 focus:ring-violet-500 focus:border-violet-500">
                        <option value="spring">Spring</option>
                        <option value="summer">Summer</option>
                        <option value="fall">Fall</option>
                        <option value="winter">Winter</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[13px] text-muted-foreground font-medium">Departure City</label>
                      <input type="text" value={departureCity}
                        onBlur={() => { if (departureCity.trim()) handleCustomize({ ...prefill }); }}
                        onChange={(e) => setDepartureCity(e.target.value)}
                        placeholder="e.g. New York"
                        className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm focus:ring-2 focus:ring-violet-500 focus:border-violet-500" />
                    </div>
                  </div>
                  {customizing && (
                    <div className="flex items-center gap-2 text-sm text-violet-600">
                      <Loader2 className="h-4 w-4 animate-spin" /> Regenerating your customized trip...
                    </div>
                  )}
                </div>
              </div>
            </UpgradeGate>
          </div>
        )}

        {/* ── Accommodations ─────────────────────────────────────── */}
        {dest.accommodations && dest.accommodations.length > 0 && (
          <div className="mb-6">
            <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
              <Hotel className="h-4 w-4 text-blue-600" /> Where to Stay
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {dest.accommodations.map((acc, i) => (
                <div key={i} className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-sm text-slate-900">{acc.name}</p>
                      <p className="text-[13px] text-slate-500 capitalize">{acc.type}{acc.neighborhood ? ` · ${acc.neighborhood}` : ""}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-blue-50 px-2.5 py-0.5 text-[13px] font-bold text-blue-700">
                      ${acc.pricePerNight}/night
                    </span>
                  </div>
                  <p className="text-sm text-slate-600 mt-2 leading-relaxed">{acc.whyRecommended}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── Restaurants ────────────────────────────────────────── */}
        {dest.restaurants && dest.restaurants.length > 0 && (
          <div className="mb-6">
            <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
              <Utensils className="h-4 w-4 text-orange-600" /> Where to Eat
            </h3>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {dest.restaurants.map((rest, i) => (
                <div key={i} className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-sm text-slate-900">{rest.name}</p>
                    <span className="shrink-0 text-[13px] text-amber-600 font-bold">{"$".repeat(rest.priceLevel)}</span>
                  </div>
                  <p className="text-[13px] text-slate-500 mt-0.5 capitalize">{rest.cuisine} · {rest.meal}</p>
                  <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{rest.whyRecommended}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── Day-by-day itinerary (vertical timeline) ──────────── */}
        <div className="mb-6">
          <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
            <Calendar className="h-4 w-4 text-violet-600" /> Day-by-Day Itinerary
          </h3>
          <div className="space-y-4">
            {dest.itinerary.map((day, dayIdx) => (
              <details key={day.dayNumber} open={dayIdx === 0} className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm group/day">
                <summary className="flex items-center gap-3 px-5 py-3.5 bg-slate-50 border-b border-slate-100 cursor-pointer hover:bg-slate-100 transition-colors list-none">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-pink-600 text-white text-sm font-bold flex-shrink-0">
                    {day.dayNumber}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="font-bold text-slate-900 text-sm">{day.theme}</h4>
                      {day.summary && <p className="text-[13px] text-slate-500 mt-0.5 line-clamp-1">{day.summary}</p>}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[13px] text-slate-500 hidden sm:block">{day.items.length} activities</span>
                    <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-open/day:rotate-90" />
                  </div>
                </summary>
                <div className="divide-y divide-slate-50">
                  {day.items.map((item, idx) => (
                    <div key={idx} className="flex items-start gap-3 px-5 py-3.5 hover:bg-slate-50/50 transition-colors">
                      {/* Timeline connector */}
                      <div className="flex flex-col items-center shrink-0 w-20">
                        <span className="text-[13px] font-mono text-slate-500 text-center">{item.timeSlot}</span>
                        {idx < day.items.length - 1 && <div className="w-px h-6 bg-slate-200 mt-1" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-semibold text-sm text-slate-900">{item.title}</span>
                          <span className="shrink-0 text-[13px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">${item.estimatedCost}</span>
                        </div>
                        {item.description && <p className="text-sm text-slate-600 mt-0.5 leading-relaxed line-clamp-2">{item.description}</p>}
                        {item.tip && <p className="text-[13px] text-slate-500 mt-1 flex items-start gap-1"><span>💡</span> {item.tip}</p>}
                        {item.duration > 0 && <span className="inline-block mt-1 text-[11px] text-slate-400">{item.duration} min</span>}
                      </div>
                    </div>
                  ))}
                </div>
                {/* Day cost summary */}
                <div className="border-t border-slate-100 bg-slate-50/50 px-5 py-2 flex items-center justify-between">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Day {day.dayNumber} total</span>
                  <span className="text-xs font-bold text-emerald-700">
                    ~${day.items.reduce((sum, item) => sum + item.estimatedCost, 0).toLocaleString()}
                  </span>
                </div>
              </details>
            ))}
          </div>
        </div>

        {/* ── Nepal trek upsell ──────────────────────────────────── */}
        {dest.destinationSlug?.startsWith("nepal-") && (
          <div className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <div className="flex-1">
              <p className="font-semibold text-emerald-900 text-sm">🏔️ Unlock the full Himalayan Treks experience</p>
              <p className="text-emerald-700 text-xs mt-1">Pro includes personalised itinerary, full budget breakdown, Kathmandu add-on, and 4 alternative treks.</p>
            </div>
            <Link href="/pricing?checkout=pro_monthly&feature=nepal_trek" className="shrink-0"><Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">Upgrade to Pro</Button></Link>
          </div>
        )}

        {/* ── Save / Saved state ─────────────────────────────────── */}
        {saved ? (
          <div className="mb-6 rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-center">
            <div className="flex items-center justify-center gap-2 text-emerald-700"><BookmarkCheck className="h-5 w-5" /><span className="font-semibold">Trip saved!</span></div>
            <p className="mt-1 text-sm text-emerald-600">Find it in <Link href="/trips" className="underline font-medium">My Trips</Link></p>
          </div>
        ) : (
          <div className="mb-6 sticky bottom-0 -mx-4 border-t bg-background/95 backdrop-blur px-4 py-4 rounded-b-2xl">
            <div className="mx-auto flex max-w-4xl items-center justify-between">
              <div>
                <p className="font-semibold text-sm">Like this itinerary?</p>
                <p className="text-xs text-muted-foreground">Save it to My Trips</p>
              </div>
              <Button onClick={handleSaveTrip} disabled={saving}>
                {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Bookmark className="mr-2 h-4 w-4" />} Save This Trip
              </Button>
            </div>
          </div>
        )}

        <ShareExperiencePrompt tripId={trip.id} destinationName={analysis?.location.country ?? undefined} sessionKey="share_prompt_snap" />

        {/* ── Upgrade CTA (free users) ───────────────────────────── */}
        {!isPremium && (
          <div className="mt-6 rounded-2xl border border-violet-200 bg-gradient-to-r from-violet-50 to-pink-50 p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-center sm:text-left">
              <p className="font-semibold text-slate-900 text-sm">Want to customize this trip?</p>
              <p className="text-xs text-slate-500 mt-0.5">Upgrade to Pro for smart rewrites, advanced compare, collaboration, unlimited Maya, and deeper planning tools.</p>
            </div>
            <Link href="/pricing?checkout=pro_monthly&feature=trip_customization" className="shrink-0">
              <Button size="sm" className="bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-700 hover:to-pink-700 text-white text-xs font-semibold px-5">
                Upgrade to Pro <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        )}
      </div>
      </>
    );
  }

  // ══════════════════════════════════════════════════════════════
  // ── VIEW: Upload + Analysis Flow ─────────────────────────────
  // ══════════════════════════════════════════════════════════════

  // Fresh state — no analysis yet: show immersive travel background
  const isFreshState = !analysis || !prefill;

  return (
    <div className={isFreshState ? "" : "mx-auto max-w-3xl px-4 py-8"}>

      {/* ──────────────────────────────────────────────────────── */}
      {/* STATE: Analysis exists → Photo Hero + Results           */}
      {/* ──────────────────────────────────────────────────────── */}
      {analysis && prefill ? (
        <div className="space-y-6">

          {/* Hero — uploaded photo with detection overlay */}
          <div className="relative overflow-hidden rounded-3xl shadow-xl">
            {(preview || ogPreview?.imageUrl) ? (
              <>
                <img
                  src={preview ?? ogPreview!.imageUrl}
                  alt="Your travel photo"
                  className="w-full max-h-80 object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                <div className="absolute top-4 left-4"><ImageTypeBadge type={analysis.imageType} /></div>
                <div className="absolute bottom-0 left-0 right-0 p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <MapPin className="h-5 w-5 text-white shrink-0" />
                        <h1 className="text-2xl sm:text-3xl font-extrabold text-white leading-tight">
                          {analysis.location.city}{analysis.location.city !== analysis.location.country ? `, ${analysis.location.country}` : ""}
                        </h1>
                      </div>
                      {analysis.location.landmark && <p className="text-sm text-white/80 ml-7">📍 {analysis.location.landmark}</p>}
                      {analysis.location.region && analysis.location.region !== analysis.location.city && (
                        <p className="text-xs text-white/60 ml-7 mt-0.5">{analysis.location.region}</p>
                      )}
                    </div>
                    <div className="shrink-0 mt-1 flex flex-col items-end gap-1">
                      {gpsConfirmed
                        ? <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2.5 py-1 text-xs font-bold text-white"><CheckCircle2 className="h-3 w-3" /> GPS</span>
                        : <ConfidenceBadge level={analysis.confidence} />}
                      {enhancedDetection?.upgraded && <EnhancedDetectionBadge />}
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="bg-gradient-to-br from-violet-600 to-pink-600 p-8">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <MapPin className="h-5 w-5 text-white shrink-0" />
                      <h1 className="text-2xl sm:text-3xl font-extrabold text-white leading-tight">
                        {analysis.location.city}{analysis.location.city !== analysis.location.country ? `, ${analysis.location.country}` : ""}
                      </h1>
                    </div>
                    {analysis.location.landmark && <p className="text-sm text-white/80 ml-7">📍 {analysis.location.landmark}</p>}
                  </div>
                  <div className="shrink-0 mt-1 flex flex-col items-end gap-1">
                    {gpsConfirmed
                      ? <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2.5 py-1 text-xs font-bold text-white"><CheckCircle2 className="h-3 w-3" /> GPS</span>
                      : <ConfidenceBadge level={analysis.confidence} />}
                    {enhancedDetection?.upgraded && <EnhancedDetectionBadge />}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Description + activities + trip-at-a-glance */}
          <Card>
            <CardContent className="p-5 space-y-4">
              <p className="text-sm text-muted-foreground leading-relaxed">{analysis.description}</p>

              <div className="flex flex-wrap gap-2">
                <Badge variant="outline">🎯 {analysis.vibe}</Badge>
                <Badge variant="outline">👥 {analysis.bestFor}</Badge>
                {analysis.activities.slice(0, 4).map((a, i) => <Badge key={i} variant="secondary">{a}</Badge>)}
              </div>

              {/* Trip at a glance */}
              <div className="rounded-xl bg-gradient-to-br from-violet-50 to-pink-50 border border-violet-100 p-4">
                <p className="text-xs font-semibold text-violet-700 mb-3 flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5" /> Your trip at a glance
                </p>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    { icon: <Calendar className="h-4 w-4 text-violet-600" />, bg: "bg-violet-100", val: `${prefill.days} days`, sub: "Duration" },
                    { icon: <DollarSign className="h-4 w-4 text-emerald-600" />, bg: "bg-emerald-100", val: `$${prefill.budget.toLocaleString()}`, sub: "Est. budget" },
                    { icon: <Zap className="h-4 w-4 text-amber-600" />, bg: "bg-amber-100", val: `${prefill.days * 3}+`, sub: "Activities" },
                    { icon: <Hotel className="h-4 w-4 text-blue-600" />, bg: "bg-blue-100", val: `${prefill.days - 1}`, sub: "Hotel nights" },
                  ].map((s) => (
                    <div key={s.sub} className="flex items-center gap-2">
                      <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${s.bg}`}>{s.icon}</div>
                      <div>
                        <div className="text-sm font-bold text-slate-900">{s.val}</div>
                        <div className="text-[10px] text-slate-500">{s.sub}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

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

          {/* ── Signup CTA for anonymous users (no trip generated yet) ── */}
          {!user && !generating && !trip && analysis && prefill && (
            <Card className="overflow-hidden border-2 border-violet-200 shadow-xl">
              <div className="relative bg-gradient-to-r from-violet-600 to-pink-600 p-6 text-white">
                <div className="flex items-center gap-2 mb-1">
                  <Sparkles className="h-4 w-4" />
                  <span className="text-xs font-semibold uppercase tracking-wider opacity-90">Your destination detected</span>
                </div>
                <h3 className="text-2xl font-bold">Ready to plan your {analysis.location.city} trip?</h3>
                <p className="text-sm text-white/90 mt-1">
                  {prefill.days} days · {prefill.travelerType} · ${prefill.budget.toLocaleString()} estimated budget
                </p>
                <div className="mt-3 flex items-center gap-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 backdrop-blur px-3 py-1 text-xs">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    AI-powered itinerary
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/30 backdrop-blur px-3 py-1 text-xs">
                    🔥 12,847 trips planned this week
                  </span>
                </div>
              </div>
              <CardContent className="p-6 text-center space-y-4">
                <div className="grid grid-cols-3 gap-4 mb-4">
                  {[
                    { icon: <Calendar className="h-5 w-5 text-violet-600" />, val: `${prefill.days} days`, sub: "Itinerary" },
                    { icon: <Hotel className="h-5 w-5 text-blue-600" />, val: "Hotels", sub: "Curated picks" },
                    { icon: <Utensils className="h-5 w-5 text-orange-600" />, val: "Food", sub: "Local spots" },
                  ].map((item) => (
                    <div key={item.sub} className="rounded-xl bg-slate-50 p-3 text-center">
                      <div className="flex justify-center mb-1">{item.icon}</div>
                      <p className="text-sm font-bold text-slate-900">{item.val}</p>
                      <p className="text-[10px] text-slate-500">{item.sub}</p>
                    </div>
                  ))}
                </div>
                <div className="space-y-2">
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
                    Sign Up Free — Get Your Full Trip Plan
                  </Button>
                  <p className="text-[11px] text-slate-400">Free account · No credit card · 1 full trip included</p>
                </div>
              </CardContent>
            </Card>
          )}

          {/* ── Generating progress ─────────────────────────────── */}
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
                  <div className="mt-4 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-violet-500 to-pink-500 transition-all duration-700"
                      style={{ width: `${currentIdx < 0 ? 5 : ((currentIdx + 1) / STAGES.length) * 100}%` }}
                    />
                  </div>
                  {/* Fun fact during wait */}
                  <div className="mt-4 rounded-lg bg-slate-50 px-4 py-2.5 flex items-start gap-2">
                    <span className="text-base leading-none mt-0.5">🌍</span>
                    <p className="text-xs text-slate-500 leading-relaxed transition-all duration-300">{TRAVEL_FACTS[factIndex]}</p>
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
                  {upgradeRequired ? (
                    <Link href={`/pricing?checkout=pro_monthly&feature=${encodeURIComponent("snap_trip_generation")}`} className="mt-3 inline-block">
                      <Button size="sm" className="bg-blue-600 hover:bg-blue-700">
                        Upgrade to continue
                      </Button>
                    </Link>
                  ) : prefill && analysis && (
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

          {trip && !user && (
            <div className="relative rounded-2xl border-2 border-violet-200 bg-white overflow-hidden shadow-xl">
              <div className="relative bg-gradient-to-r from-violet-600 to-pink-600 p-5 text-white">
                <div className="flex items-center gap-2 mb-1">
                  <Sparkles className="h-4 w-4" />
                  <span className="text-xs font-semibold uppercase tracking-wider opacity-90">Your trip is ready</span>
                </div>
                <h3 className="text-2xl font-bold">Your {analysis.location.city} Trip</h3>
                <p className="text-sm text-white/90 mt-1">
                  {prefill.days} days · {prefill.travelerType} · ${prefill.budget.toLocaleString()} budget
                </p>
                <div className="mt-3 flex items-center gap-3">
                  {trip.destinations[0] && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 backdrop-blur px-3 py-1 text-xs">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {trip.destinations[0].itinerary.length} days planned
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/30 backdrop-blur px-3 py-1 text-xs">
                    🔥 12,847 trips planned this week
                  </span>
                </div>
              </div>

              {/* Day 1 — FULLY VISIBLE (value-first) */}
              {trip.destinations[0]?.itinerary[0] && (
                <div className="p-5">
                  <div className="rounded-xl border border-slate-200 p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-violet-600 text-xs font-bold text-white">1</div>
                      <div>
                        <p className="font-semibold text-slate-900 text-sm">{trip.destinations[0].itinerary[0].theme}</p>
                        <p className="text-xs text-slate-500">{trip.destinations[0].itinerary[0].summary}</p>
                      </div>
                    </div>
                    <div className="space-y-2">
                      {trip.destinations[0].itinerary[0].items.map((item, i) => (
                        <div key={i} className="flex items-start gap-2">
                          <span className="text-xs font-mono text-slate-400 w-16 flex-shrink-0">{item.timeSlot}</span>
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium text-slate-800">{item.title}</div>
                            <div className="text-xs text-slate-500 line-clamp-1">{item.description}</div>
                          </div>
                          {item.estimatedCost > 0 && (
                            <span className="text-xs font-semibold text-emerald-700">${item.estimatedCost}</span>
                          )}
                        </div>
                      ))}
                    </div>
                    <div className="mt-3 flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                      <span className="text-xs text-slate-500">Day 1 cost</span>
                      <span className="text-sm font-bold text-slate-900">
                        ${trip.destinations[0].itinerary[0].items.reduce((s, it) => s + (it.estimatedCost || 0), 0)}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Days 2+ — BLURRED with paywall */}
              <div className="relative px-5 pb-2">
                <div className="space-y-3 select-none pointer-events-none" aria-hidden="true">
                  {trip.destinations[0]?.itinerary.slice(1, 4).map((day) => (
                    <div key={day.dayNumber} className="rounded-xl border border-slate-100 p-4 blur-[3px] opacity-60">
                      <div className="flex items-baseline gap-2 mb-2">
                        <span className="text-xs font-semibold text-violet-600">Day {day.dayNumber}</span>
                        <span className="text-sm font-bold text-slate-900">{day.theme}</span>
                      </div>
                      <div className="space-y-1.5">
                        {day.items.slice(0, 2).map((item, i) => (
                          <div key={i} className="flex items-start gap-2">
                            <span className="text-xs font-mono text-slate-400 w-16 flex-shrink-0">{item.timeSlot}</span>
                            <span className="text-sm text-slate-700">{item.title}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Gradient overlay + signup CTA */}
                <div className="absolute inset-0 bg-gradient-to-t from-white via-white/95 to-white/60 flex items-end justify-center pb-4">
                  <div className="mx-4 w-full max-w-sm rounded-2xl border border-violet-200 bg-white p-6 text-center shadow-2xl">
                    <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-700">
                      ⏳ This plan expires in 15 minutes
                    </div>
                    <h4 className="font-bold text-slate-900 text-lg mt-2">Unlock your full {analysis.location.city} plan</h4>
                    <p className="text-sm text-slate-600 mt-1">
                      You just saw Day 1 — sign up free to unlock all {trip.destinations[0]?.itinerary.length || 7} days, realistic budget, confidence signals, and next steps.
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
                        Unlock Full Trip — Free
                      </Button>
                      <div className="relative my-2">
                        <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-200" /></div>
                        <div className="relative flex justify-center"><span className="bg-white px-2 text-[10px] text-slate-400">or</span></div>
                      </div>
                      <Link href="/pricing?checkout=first_trip&offer=first_trip" className="block">
                        <Button
                          size="sm"
                          variant="outline"
                          className="w-full border-amber-300 text-amber-700 hover:bg-amber-50 text-xs"
                        >
                          Unlock all trips — <span className="line-through mx-1">$4.99</span> <strong>$2.99</strong> first trip
                        </Button>
                      </Link>
                      <p className="text-[11px] text-slate-400">No credit card needed for free plan</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Stats bar */}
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

          {/* ── Hook cards ────────────────────────────────────────── */}
          <div className="grid gap-4 sm:grid-cols-2">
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
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-violet-900 to-pink-900 p-5 text-white">
              <div className="absolute -top-6 -right-6 h-24 w-24 rounded-full bg-violet-500/20 blur-2xl" />
              <Settings2 className="h-7 w-7 text-violet-400 mb-3" />
              <h4 className="font-bold text-base mb-1">Want a more personal plan?</h4>
              <p className="text-xs text-white/70 mb-4 leading-relaxed">
                Tell us your travel style, pace, and budget — AI tailors every recommendation just for you.
              </p>
              <Link href={user ? "/inspire" : "/auth/signup?redirect=/snap-trip"}>
                <Button size="sm" className="bg-violet-500 hover:bg-violet-600 text-white text-xs font-semibold">
                  Personalize My Trip <ArrowRight className="ml-1.5 h-3 w-3" />
                </Button>
              </Link>
            </div>
          </div>

          {/* ── Try a different photo — collapsible at BOTTOM ───── */}
          <details className="rounded-2xl border border-slate-200 bg-white overflow-hidden group">
            <summary className="flex items-center justify-between p-4 cursor-pointer hover:bg-slate-50 transition-colors list-none">
              <div className="flex items-center gap-2">
                <RefreshCw className="h-4 w-4 text-slate-500" />
                <span className="font-semibold text-sm text-slate-700">Want to try a different photo or link?</span>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-open:rotate-90" />
            </summary>
            <div className="border-t border-slate-100 p-5 space-y-4">
              {/* Compact upload zone */}
              <div
                className="cursor-pointer rounded-xl border-2 border-dashed border-slate-200 hover:border-violet-400 bg-slate-50 hover:bg-violet-50 p-6 text-center transition-all"
                onClick={() => { clearAll(); fileRef.current?.click(); }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); clearAll(); const f = e.dataTransfer.files[0]; if (f?.type.startsWith("image/")) handleFileSelect(f); }}
              >
                <Upload className="h-6 w-6 text-slate-400 mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-700">Drop a new photo or click to upload</p>
                <p className="text-xs text-slate-500 mt-1">JPG, PNG, WebP · Max 10MB</p>
              </div>
              {/* Compact URL input */}
              <div className="flex gap-2">
                <input
                  type="url"
                  placeholder="Or paste a travel URL..."
                  className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      const val = (e.target as HTMLInputElement).value.trim();
                      if (val) { clearAll(); setUrlInput(val); setInputMode("url"); }
                    }
                  }}
                />
                <Button variant="outline" size="sm" className="shrink-0"
                  onClick={() => clearAll()}
                >
                  <Link2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </details>
        </div>

      ) : (
        /* ──────────────────────────────────────────────────────── */
        /* STATE: Fresh — No analysis yet → Upload / URL           */
        /* ──────────────────────────────────────────────────────── */
        <div className="relative min-h-[calc(100vh-3.5rem)] overflow-hidden">
          {/* Travel background image */}
          <div className="absolute inset-0">
            <img
              src="https://images.unsplash.com/photo-1506929562872-bb421503ef21?w=1600&q=80&fit=crop"
              alt=""
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-white/[0.90] via-white/[0.90] to-white/[0.95]" />
          </div>
          {/* Decorative ambient blobs */}
          <div className="absolute top-32 -left-32 w-80 h-80 rounded-full bg-violet-300/15 blur-3xl" />
          <div className="absolute bottom-20 -right-32 w-96 h-96 rounded-full bg-amber-300/15 blur-3xl" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] rounded-full bg-pink-200/10 blur-3xl" />

          <div className="relative z-10 mx-auto max-w-3xl px-4 py-12">
          {/* Header */}
          <div className="mb-8 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-pink-500 text-white shadow-lg shadow-violet-500/25">
              <Camera className="h-8 w-8" />
            </div>
            <h1 className="text-3xl font-black text-slate-900 tracking-[-0.025em]">Snap Trip</h1>
            <p className="mt-2 text-[17px] text-slate-600 leading-relaxed">
              Upload a photo or paste any link — AI detects the destination instantly
            </p>
            <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-emerald-100/80 backdrop-blur px-4 py-1.5 text-xs font-semibold text-emerald-700">
              🔥 12,847 trips planned this week
            </div>
          </div>

          {/* Input mode tabs */}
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

          {/* ── PHOTO MODE ──────────────────────────────────────── */}
          {inputMode === "photo" && (
            <>
              {!preview && !analyzing ? (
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
                      {["Instagram/TikTok screenshots", "Vacation photos", "Pinterest pins", "Google Maps screenshots"].map(t => (
                        <div key={t} className="flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />{t}</div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ) : analyzing ? (
                /* ── Creative detection loading ───────────────── */
                <Card className="overflow-hidden border-violet-200">
                  <div className="relative">
                    {preview && (
                      <>
                        <img src={preview} alt="Analyzing" className="w-full max-h-64 object-cover" />
                        <div className="absolute inset-0 bg-gradient-to-t from-white via-white/60 to-transparent" />
                        {/* Shimmer overlay */}
                        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-[shimmer_2s_infinite]"
                          style={{ animation: "shimmer 2s infinite", backgroundSize: "200% 100%" }} />
                      </>
                    )}
                  </div>
                  <CardContent className="p-6 space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-pink-500 shadow-lg">
                        <Sparkles className="h-6 w-6 text-white animate-pulse" />
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900 text-lg">Detecting your destination</h3>
                        <p className="text-sm text-violet-600 font-medium transition-all duration-500" key={detectStep}>
                          {DETECTING_STEPS[detectStep]}
                        </p>
                      </div>
                    </div>

                    {/* Animated detection steps */}
                    <div className="space-y-2">
                      {DETECTING_STEPS.slice(0, 4).map((step, i) => {
                        const done = detectStep > i;
                        const active = detectStep === i;
                        return (
                          <div key={step} className="flex items-center gap-2.5 text-sm">
                            {done ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-500 flex-shrink-0" />
                            ) : active ? (
                              <Loader2 className="h-4 w-4 text-violet-500 animate-spin flex-shrink-0" />
                            ) : (
                              <div className="h-4 w-4 rounded-full border-2 border-slate-200 flex-shrink-0" />
                            )}
                            <span className={done ? "text-slate-500" : active ? "text-slate-900 font-medium" : "text-slate-300"}>
                              {step}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Progress bar */}
                    <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full rounded-full bg-gradient-to-r from-violet-500 to-pink-500 transition-all duration-700"
                        style={{ width: `${((detectStep + 1) / DETECTING_STEPS.length) * 100}%` }} />
                    </div>

                    {/* Fun fact */}
                    <div className="rounded-lg bg-violet-50 px-4 py-2.5 flex items-start gap-2">
                      <span className="text-base leading-none mt-0.5">✈️</span>
                      <div>
                        <p className="text-[10px] font-semibold text-violet-600 uppercase tracking-wider mb-0.5">Did you know?</p>
                        <p className="text-xs text-violet-700 leading-relaxed">{TRAVEL_FACTS[factIndex]}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ) : preview ? (
                <div className="space-y-4">
                  <Card className="overflow-hidden">
                    <div className="relative">
                      <img src={preview} alt="Uploaded" className="w-full max-h-96 object-cover" />
                      <Button variant="secondary" size="icon" className="absolute top-3 right-3 h-8 w-8 rounded-full" onClick={clearAll}>
                        <X className="h-4 w-4" />
                      </Button>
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
                  {error && (
                    <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-3">
                      <div className="text-2xl leading-none mt-0.5">🧭</div>
                      <div className="flex-1">
                        <p className="text-sm font-semibold text-amber-900 mb-1">Hmm, not quite a travel photo</p>
                        <p className="text-xs text-amber-700 leading-relaxed">{error}</p>
                        <Button variant="outline" size="sm" className="mt-3 border-amber-300 text-amber-800 hover:bg-amber-100"
                          onClick={() => { clearAll(); fileRef.current?.click(); }}>
                          <Camera className="mr-1.5 h-3.5 w-3.5" /> Try another photo
                        </Button>
                      </div>
                    </div>
                  )}
                  {!error && (
                    <Button onClick={handleAnalyzePhoto} disabled={analyzing} size="lg"
                      className="w-full bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-700 hover:to-pink-700">
                      <Sparkles className="mr-2 h-5 w-5" />Detect Location & Plan Trip
                    </Button>
                  )}
                </div>
              ) : null}
              <input ref={fileRef} type="file" accept="image/*" className="hidden"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFileSelect(f); }} />
            </>
          )}

          {/* ── URL MODE ────────────────────────────────────────── */}
          {inputMode === "url" && (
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
              {error && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-3">
                  <div className="text-2xl leading-none mt-0.5">🧭</div>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-amber-900 mb-1">Couldn&apos;t detect a destination</p>
                    <p className="text-xs text-amber-700 leading-relaxed">{error}</p>
                  </div>
                </div>
              )}
              <Button onClick={handleAnalyzeUrl} disabled={urlAnalyzing || !urlInput.trim()} size="lg"
                className="w-full bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-700 hover:to-pink-700">
                {urlAnalyzing ? <><Loader2 className="mr-2 h-5 w-5 animate-spin" />Analyzing link...</>
                  : <><Sparkles className="mr-2 h-5 w-5" />Detect Location from Link</>}
              </Button>
            </div>
          )}
          {/* ═══════════════════════════════════════════════════════ */}
          {/* HOW SNAP TRIP WORKS — 3-step visual                    */}
          {/* ═══════════════════════════════════════════════════════ */}
          <div className="mt-14 mb-10">
            <div className="text-center mb-8">
              <div className="inline-flex items-center gap-2 rounded-full bg-violet-100 px-4 py-1.5 text-sm text-violet-700 font-semibold mb-3">
                <Sparkles className="h-3.5 w-3.5" />
                How It Works
              </div>
              <h2 className="text-2xl font-black text-slate-900 tracking-[-0.02em]">Photo to trip plan in 60 seconds</h2>
              <p className="text-[15px] text-slate-500 mt-1 max-w-md mx-auto">No typing, no searching. Just upload and go.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              {[
                {
                  step: "01",
                  icon: Camera,
                  gradient: "from-pink-500 to-violet-500",
                  title: "Upload Any Image",
                  desc: "Drop a vacation photo, TikTok screenshot, Instagram post, or Pinterest pin. AI reads visual clues to detect the exact location.",
                  accent: "text-pink-600",
                  bg: "bg-pink-50",
                },
                {
                  step: "02",
                  icon: Globe,
                  gradient: "from-violet-500 to-blue-500",
                  title: "AI Detects Location",
                  desc: "Our multi-layer AI analyzes architecture, landmarks, signage, GPS data and more to pinpoint the destination with high confidence.",
                  accent: "text-violet-600",
                  bg: "bg-violet-50",
                },
                {
                  step: "03",
                  icon: MapPin,
                  gradient: "from-amber-500 to-orange-500",
                  title: "Get a Reality Check",
                  desc: "See realistic cost, travel ease, season risk, hidden-cost warnings, and the best next step before the itinerary.",
                  accent: "text-amber-600",
                  bg: "bg-amber-50",
                },
              ].map(({ step, icon: Icon, gradient, title, desc, accent, bg }) => (
                <div key={step} className="relative group">
                  <div className="rounded-2xl bg-white/80 backdrop-blur-sm border border-slate-100 p-6 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all h-full">
                    <div className="flex items-center gap-3 mb-4">
                      <div className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${gradient} shadow-md`}>
                        <Icon className="h-5 w-5 text-white" />
                      </div>
                      <span className={`text-xs font-bold ${accent} ${bg} px-2 py-0.5 rounded-full`}>Step {step}</span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900 mb-2">{title}</h3>
                    <p className="text-sm text-slate-600 leading-relaxed">{desc}</p>
                  </div>
                  {step !== "03" && (
                    <div className="hidden sm:flex absolute -right-3 top-1/2 -translate-y-1/2 z-10">
                      <div className="h-6 w-6 rounded-full bg-white border border-slate-200 flex items-center justify-center shadow-sm">
                        <ArrowRight className="h-3 w-3 text-slate-400" />
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* ═══════════════════════════════════════════════════════ */}
          {/* WHY SNAP TRIP — Benefits grid                          */}
          {/* ═══════════════════════════════════════════════════════ */}
          <div className="mb-10">
            <div className="text-center mb-8">
              <h2 className="text-2xl font-black text-slate-900 tracking-[-0.02em]">Why travelers love Snap Trip</h2>
              <p className="text-[15px] text-slate-500 mt-1">The fastest way to go from inspiration to a trip you can actually take</p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                {
                  icon: Zap,
                  color: "text-amber-600",
                  bg: "bg-amber-50",
                  stat: "60s",
                  label: "Fast reality check",
                  desc: "Confidence from a single photo",
                },
                {
                  icon: Camera,
                  color: "text-pink-600",
                  bg: "bg-pink-50",
                  stat: "Any",
                  label: "Image source",
                  desc: "TikTok, Instagram, Pinterest, real photos",
                },
                {
                  icon: Globe,
                  color: "text-blue-600",
                  bg: "bg-blue-50",
                  stat: "Fit",
                  label: "Reality check",
                  desc: "Cost, ease, season, and hidden-cost risk",
                },
                {
                  icon: Star,
                  color: "text-violet-600",
                  bg: "bg-violet-50",
                  stat: "Smart",
                  label: "AI detection",
                  desc: "GPS, landmarks, architecture analysis",
                },
              ].map(({ icon: Icon, color, bg, stat, label, desc }) => (
                <div key={label} className="rounded-2xl bg-white/80 backdrop-blur-sm border border-slate-100 p-5 text-center hover:shadow-md transition-all">
                  <div className={`mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl ${bg}`}>
                    <Icon className={`h-5 w-5 ${color}`} />
                  </div>
                  <p className="text-2xl font-bold text-slate-900">{stat}</p>
                  <p className="text-xs font-semibold text-slate-700 mt-0.5">{label}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* ═══════════════════════════════════════════════════════ */}
          {/* WHAT YOU GET — Feature highlights                      */}
          {/* ═══════════════════════════════════════════════════════ */}
          <div className="mb-10">
            <div className="rounded-2xl bg-white/80 backdrop-blur-sm border border-slate-100 shadow-sm overflow-hidden">
              <div className="p-6 sm:p-8">
                <div className="text-center mb-6">
                  <h2 className="text-xl font-bold text-slate-900">What you get from every Snap Trip</h2>
                  <p className="text-sm text-slate-500 mt-1">One photo starts a structured travel decision</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {[
                    { icon: <Calendar className="h-5 w-5 text-violet-600" />, bg: "bg-violet-50", title: "Travel Confidence Score", desc: "A clear answer to whether this trip is realistic for your budget, dates, and style" },
                    { icon: <DollarSign className="h-5 w-5 text-emerald-600" />, bg: "bg-emerald-50", title: "Budget + hidden costs", desc: "Flights, stay, food, transport, fees, transfers, buffer, and cost warnings" },
                    { icon: <Hotel className="h-5 w-5 text-blue-600" />, bg: "bg-blue-50", title: "Stay and logistics fit", desc: "Where to stay, how easy the route feels, and what could make it stressful" },
                    { icon: <Utensils className="h-5 w-5 text-orange-600" />, bg: "bg-orange-50", title: "Food and activity context", desc: "Useful picks after the trip passes the cost, timing, and pace check" },
                    { icon: <Compass className="h-5 w-5 text-pink-600" />, bg: "bg-pink-50", title: "Cheaper/easier rewrites", desc: "One-click improvements instead of random AI rerolls" },
                    { icon: <MapPin className="h-5 w-5 text-amber-600" />, bg: "bg-amber-50", title: "Readiness checklist", desc: "Visa, permits, packing, bookings, sharing, and what to do next" },
                  ].map(({ icon, bg, title, desc }) => (
                    <div key={title} className="flex items-start gap-3 rounded-xl border border-slate-100 bg-white p-4 hover:border-violet-200 hover:shadow-sm transition-all">
                      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${bg}`}>
                        {icon}
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-slate-900">{title}</h4>
                        <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* ═══════════════════════════════════════════════════════ */}
          {/* CTA — Back to top                                      */}
          {/* ═══════════════════════════════════════════════════════ */}
          <div className="mb-8 text-center">
            <div className="rounded-2xl bg-gradient-to-r from-violet-600 via-purple-600 to-pink-600 p-8 shadow-lg">
              <h2 className="text-xl sm:text-2xl font-bold text-white mb-2">Ready to try it?</h2>
              <p className="text-sm text-white/80 max-w-md mx-auto mb-5">
                Upload any travel photo and get a complete AI-generated trip plan in under 60 seconds. No sign-up required to start.
              </p>
              <Button
                size="lg"
                className="bg-white text-violet-700 hover:bg-white/90 font-bold shadow-lg"
                onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              >
                <Camera className="mr-2 h-4 w-4" />
                Upload Your Photo Now
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          </div>

          </div>
        </div>
      )}

      {/* Auth gate */}
      {showAuthPrompt && !user && (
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
