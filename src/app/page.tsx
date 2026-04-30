"use client";

import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Camera,
  Compass,
  MapPin,
  Sparkles,
  DollarSign,
  Calendar,
  Star,
  ArrowRight,
  Loader2,
  Globe,
  Users,
  Upload,
  ChevronLeft,
  Check,
  Clock,
  Coffee,
  Utensils,
  Moon,
  Hotel,
  TrendingUp,
  Wallet,
  CheckCircle2,
  Timer,
  Mountain,
  AlertTriangle,
  Route,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, useState, useCallback } from "react";
import { resizeImage, readAsDataUrl } from "@/lib/snap/image-utils";
import { SocialProofBar, SocialProofTicker } from "@/components/social-proof-bar";
import { EDITORIAL_IMAGES } from "@/lib/editorial-images";
import { motion } from "@/components/ui/motion";
import { Testimonials } from "@/components/landing/testimonials";
import { FAQ } from "@/components/landing/faq";
import { ComparisonTable } from "@/components/landing/comparison-table";

// ── Promo Countdown Timer ─────────────────────────────────────────

function useCountdown() {
  const [timeLeft, setTimeLeft] = useState({ h: 23, m: 59, s: 59 });
  useEffect(() => {
    const key = "promoDeadline";
    let deadline = Number(sessionStorage.getItem(key) || "0");
    if (!deadline || deadline < Date.now()) {
      deadline = Date.now() + 24 * 60 * 60 * 1000;
      sessionStorage.setItem(key, String(deadline));
    }
    function tick() {
      const diff = Math.max(0, deadline - Date.now());
      setTimeLeft({
        h: Math.floor(diff / 3600000),
        m: Math.floor((diff % 3600000) / 60000),
        s: Math.floor((diff % 60000) / 1000),
      });
    }
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return timeLeft;
}

// ── Plan My Trip Wizard ───────────────────────────────────────────

const WIZARD_STEPS = [
  {
    id: "duration",
    label: "How long is your trip?",
    emoji: "📅",
    options: [
      { label: "Long weekend", sub: "3–4 days", value: 3, icon: "⚡" },
      { label: "One week", sub: "7 days", value: 7, icon: "🗓️" },
      { label: "Two weeks", sub: "14 days", value: 14, icon: "🌍" },
      { label: "3+ weeks", sub: "21+ days", value: 21, icon: "🏕️" },
    ],
  },
  {
    id: "budget",
    label: "What's your total budget?",
    emoji: "💰",
    options: [
      { label: "Budget", sub: "Under $1,000", value: 800, icon: "🎒" },
      { label: "Mid-range", sub: "$1,000–$3,000", value: 2000, icon: "✈️" },
      { label: "Comfort", sub: "$3,000–$6,000", value: 4500, icon: "🌟" },
      { label: "Luxury", sub: "$6,000+", value: 8000, icon: "💎" },
    ],
  },
  {
    id: "travelers",
    label: "Who's travelling?",
    emoji: "👥",
    options: [
      { label: "Solo", sub: "Just me", value: "solo", icon: "🧳" },
      { label: "Couple", sub: "Two of us", value: "couple", icon: "💑" },
      { label: "Friends", sub: "Group trip", value: "friends", icon: "🍻" },
      { label: "Family", sub: "With kids", value: "family", icon: "👨‍👩‍👧" },
    ],
  },
  {
    id: "vibe",
    label: "What's the vibe?",
    emoji: "✨",
    options: [
      { label: "Adventure", sub: "Hike, trek, explore", value: "adventure,outdoors,hiking", icon: "⛰️" },
      { label: "Culture", sub: "History, art, local life", value: "culture,history,local-food", icon: "🏛️" },
      { label: "Relaxation", sub: "Beaches, spas, slow pace", value: "beach,relaxation,wellness", icon: "🏖️" },
      { label: "Food & Nightlife", sub: "Eat, drink, explore", value: "food,nightlife,city-life", icon: "🍜" },
    ],
  },
];

function PlanWizard() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [selections, setSelections] = useState<Record<string, string | number>>({});
  const [animDir, setAnimDir] = useState<"forward" | "back">("forward");

  const current = WIZARD_STEPS[step];
  const isLast = step === WIZARD_STEPS.length - 1;

  function select(value: string | number) {
    const next = { ...selections, [current.id]: value };
    setSelections(next);
    if (!isLast) {
      setAnimDir("forward");
      setStep((s) => s + 1);
    } else {
      // Build URL and navigate
      const days = next.duration as number;
      const budget = next.budget as number;
      const travelerType = next.travelers as string;
      const interests = next.vibe as string;
      const params = new URLSearchParams({
        surprise: "true",
        days: String(days),
        budget: String(budget),
        travelerType,
        interests,
        season: getSeason(),
      });
      const destination = `/plan/surprise?${params.toString()}`;
      // Always go to snap-trip — guests can generate, saving is gated after they see results
      router.push(destination.replace("/plan/surprise", "/snap-trip"));
    }
  }

  function back() {
    if (step === 0) return;
    setAnimDir("back");
    setStep((s) => s - 1);
  }

  function getSeason(): string {
    const m = new Date().getMonth();
    if (m >= 2 && m <= 4) return "spring";
    if (m >= 5 && m <= 7) return "summer";
    if (m >= 8 && m <= 10) return "fall";
    return "winter";
  }

  return (
    <div className="w-full max-w-2xl mx-auto">
      {/* Progress bar */}
      <div className="flex items-center gap-2 mb-6">
        {WIZARD_STEPS.map((s, i) => (
          <div key={s.id} className="flex-1 flex items-center gap-2">
            <div
              className={`flex-1 h-1.5 rounded-full transition-all duration-500 ${
                i < step ? "bg-violet-500" : i === step ? "bg-violet-400" : "bg-white/20"
              }`}
            />
          </div>
        ))}
      </div>

      {/* Step label */}
      <motion.div
        key={current.id}
        initial={{ opacity: 0, y: animDir === "forward" ? 12 : -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: "easeOut" }}
        className="text-center mb-6"
      >
        <span className="text-2xl">{current.emoji}</span>
        <h3 className="mt-1 text-xl font-bold text-white sm:text-2xl">{current.label}</h3>
        <p className="text-white/75 text-[13px] mt-1">Step {step + 1} of {WIZARD_STEPS.length}</p>
      </motion.div>

      {/* Option cards */}
      <motion.div
        key={`${current.id}-options`}
        initial="hidden"
        animate="visible"
        variants={{
          hidden: {},
          visible: { transition: { staggerChildren: 0.045 } },
        }}
        className="grid grid-cols-1 gap-3 xs:grid-cols-2 sm:grid-cols-4"
      >
        {current.options.map((opt) => {
          const isSelected = selections[current.id] === opt.value;
          return (
            <motion.button
              key={String(opt.value)}
              variants={{
                hidden: { opacity: 0, y: 10 },
                visible: { opacity: 1, y: 0 },
              }}
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => select(opt.value)}
              className={`group relative flex items-center gap-3 sm:flex-col sm:justify-center sm:gap-1.5 rounded-2xl border-2 p-4 sm:text-center text-left transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-violet-400 ${
                isSelected
                  ? "border-violet-400 bg-violet-500/30 shadow-lg shadow-violet-500/20 scale-105"
                  : "border-white/20 bg-white/10 hover:border-white/50 hover:bg-white/20 hover:scale-[1.02]"
              }`}
            >
              {isSelected && (
                <span className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-violet-500">
                  <Check className="h-3 w-3 text-white" />
                </span>
              )}
              <span className="text-2xl">{opt.icon}</span>
              <span className="font-semibold text-white text-[15px] leading-tight">{opt.label}</span>
              <span className="text-white/80 text-[13px] leading-tight">{opt.sub}</span>
            </motion.button>
          );
        })}
      </motion.div>

      {/* Back button */}
      {step > 0 && (
        <div className="mt-5 flex justify-center">
          <button
            onClick={back}
            className="flex items-center gap-1.5 text-sm text-white/75 hover:text-white transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
            Back
          </button>
        </div>
      )}
    </div>
  );
}

const HERO_IMAGE = EDITORIAL_IMAGES.hero;

const GALLERY = EDITORIAL_IMAGES.gallery;

const DESTINATIONS_SHOWCASE = EDITORIAL_IMAGES.destinations;

const EXAMPLE_PHOTOS = [
  { src: "https://images.unsplash.com/photo-1545569341-9eb8b30979d9?w=120&q=80&auto=format&fit=crop", label: "Kyoto" },
  { src: "https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?w=120&q=80&auto=format&fit=crop", label: "Santorini" },
  { src: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=120&q=80&auto=format&fit=crop", label: "Nepal" },
];

export default function LandingPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [snapPreview, setSnapPreview] = useState<string | null>(null);
  const [snapAnalyzing, setSnapAnalyzing] = useState(false);
  const [snapResult, setSnapResult] = useState<{ city: string; country: string; description: string } | null>(null);
  const [snapError, setSnapError] = useState<string | null>(null);
  const [detectStep, setDetectStep] = useState(0);
  const [funFact, setFunFact] = useState(0);
  const countdown = useCountdown();

  const DETECT_STEPS = [
    { icon: "🔍", text: "Reading the image..." },
    { icon: "🏛️", text: "Identifying architecture & landmarks..." },
    { icon: "🌍", text: "Matching to destinations..." },
    { icon: "🗺️", text: "Cross-referencing location data..." },
    { icon: "✨", text: "Preparing your trip details..." },
  ];

  const FUN_FACTS = [
    "🇧🇹 Bhutan measures success by Gross National Happiness, not GDP.",
    "🗼 The Eiffel Tower grows ~6 inches taller in summer due to heat expansion.",
    "🏔️ Nepal has 8 of the world's 14 peaks above 8,000m.",
    "🇯🇵 Japan has more than 6,800 islands but most people live on just 4.",
    "🌊 Indonesia has 17,508 islands — the most of any country.",
    "🇮🇸 Iceland has no mosquitoes. At all.",
    "🏜️ The Sahara Desert is roughly the same size as the entire United States.",
    "🇮🇹 Venice is built on 118 small islands connected by 400+ bridges.",
    "🦘 There are more kangaroos in Australia than people.",
    "🇬🇷 Greece has more archaeological museums than any other country.",
  ];

  // Rotate detection steps & fun facts during analysis
  useEffect(() => {
    if (!snapAnalyzing) { setDetectStep(0); setFunFact(0); return; }
    const stepTimer = setInterval(() => setDetectStep((s) => (s + 1) % DETECT_STEPS.length), 2500);
    const factTimer = setInterval(() => setFunFact((f) => (f + 1) % FUN_FACTS.length), 4000);
    return () => { clearInterval(stepTimer); clearInterval(factTimer); };
  }, [snapAnalyzing]);

  useEffect(() => {
    if (!loading && user) {
      router.push("/dashboard");
    }
  }, [user, loading, router]);

  const handleSnapFile = useCallback(async (f: File) => {
    if (!f.type.startsWith("image/")) return;
    if (f.size > 10 * 1024 * 1024) return;
    setSnapPreview(URL.createObjectURL(f));
    setSnapResult(null);
    setSnapError(null);
    setSnapAnalyzing(true);

    try {
      // Compress image client-side (cuts upload size 60-70%)
      const compressed = await resizeImage(f);
      const previewDataUrl = await readAsDataUrl(f);

      const formData = new FormData();
      formData.append("image", compressed);
      const res = await fetch("/api/trip/from-image", { method: "POST", body: formData });
      if (!res.ok) throw new Error((await res.json()).error || "Failed");
      const data = await res.json();

      setSnapResult({
        city: data.analysis.location.city,
        country: data.analysis.location.country,
        description: data.analysis.description,
      });
      // Save to sessionStorage so snap-trip page can resume
      try {
        sessionStorage.setItem("snapTripHandoff", JSON.stringify({
          analysis: data.analysis,
          prefill: data.prefill,
          previewDataUrl,
          departureCity: "",
          gpsConfirmed: !!data.gpsConfirmed,
          timestamp: Date.now(),
        }));
      } catch {
        sessionStorage.setItem("snapTripHandoff", JSON.stringify({
          analysis: data.analysis,
          prefill: data.prefill,
          departureCity: "",
          gpsConfirmed: !!data.gpsConfirmed,
          timestamp: Date.now(),
        }));
      }
    } catch (err) {
      setSnapError(err instanceof Error ? err.message : "Could not analyze image");
    } finally {
      setSnapAnalyzing(false);
    }
  }, []);

  const handleSnapDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const f = e.dataTransfer.files[0];
    if (f) handleSnapFile(f);
  }, [handleSnapFile]);

  if (loading) {
    return (
      <div className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      {/* ── Promo Banner with Countdown ───────────────────────── */}
      <div className="bg-blue-600 text-white text-center py-2.5 px-4 text-[13px] sm:text-[15px] font-medium">
        <Link href="/pricing?offer=first_trip" className="flex items-center justify-center gap-2 hover:underline flex-wrap">
          <Sparkles className="h-3.5 w-3.5 flex-shrink-0" />
          <span>Unlock the confidence layer: compare cost, ease, season, and hidden trip risks</span>
          <span className="flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[12px] font-bold tabular-nums">
            <Timer className="h-3 w-3" />
            {String(countdown.h).padStart(2,"0")}:{String(countdown.m).padStart(2,"0")}:{String(countdown.s).padStart(2,"0")}
          </span>
          <ArrowRight className="h-3.5 w-3.5 flex-shrink-0" />
        </Link>
      </div>

      {/* ── Hero Section with Background Image ─────────────── */}
      <section className="relative min-h-[92vh] overflow-hidden">
        {/* Background Image */}
        <div className="absolute inset-0">
          <Image
            src={HERO_IMAGE}
            alt="Beautiful tropical coastline"
            fill
            className="object-cover"
            priority
            sizes="100vw"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-slate-950/82 via-slate-950/58 to-blue-950/72" />
          <div className="absolute inset-0 snap-map-texture opacity-40" />
        </div>

        {/* Content */}
        <div className="snap-container relative z-10 grid min-h-[92vh] items-center gap-10 py-16 text-white lg:grid-cols-[1.02fr_0.98fr]">
          <div className="text-left">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/12 px-5 py-2 text-sm backdrop-blur-md">
              <Sparkles className="h-4 w-4 text-amber-300" />
              <span className="font-semibold text-white">Travel confidence planner from a photo</span>
            </div>
            <h1 className="max-w-3xl text-[2.75rem] font-black tracking-[-0.03em] leading-[1.05] sm:text-6xl lg:text-7xl xl:text-[5rem]">
              Turn inspiration
              <br />
              <span className="bg-gradient-to-r from-amber-300 via-orange-300 to-pink-300 bg-clip-text text-transparent">
                into a trip you can take
              </span>
              <br />
              with confidence.
            </h1>
            <p className="mt-6 max-w-xl text-[1.125rem] font-medium leading-[1.75] text-white/85 sm:text-xl">
              Upload a travel photo. SnapTrip identifies the place, checks cost, ease, season, and fit, then builds a realistic plan you can save.
            </p>
            {/* Prominent trust line */}
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-[15px] font-semibold text-white/90">
              <span className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-emerald-400" />Free to try</span>
              <span className="text-white/30">·</span>
              <span className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-emerald-400" />Realistic budget</span>
              <span className="text-white/30">·</span>
              <span className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-emerald-400" />Travel ease score</span>
            </div>

            {/* Snap Upload Widget — PRIMARY CTA */}
            <div className="mt-8 max-w-2xl">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleSnapFile(f);
              }}
            />

            {!snapPreview ? (
              <div
                onClick={() => fileRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleSnapDrop}
                className="group cursor-pointer rounded-3xl border border-white/25 bg-white/14 p-8 shadow-2xl backdrop-blur-md transition-all hover:-translate-y-1 hover:bg-white/20 hover:border-white/45 sm:p-10"
              >
                <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600 shadow-xl shadow-blue-950/30 transition-transform group-hover:scale-105">
                  <Upload className="h-8 w-8 text-white" />
                </div>
                <p className="text-xl font-bold text-white sm:text-2xl">
                  Drop your travel photo here
                </p>
                <p className="mt-2 text-sm text-white/70 sm:text-base">
                  or click to upload · JPG, PNG, WebP · Max 10MB
                </p>
                {/* Example photo thumbnails */}
                <div className="mt-5 flex items-center gap-3">
                  <span className="text-[13px] text-white/60 flex-shrink-0">Try with:</span>
                  <div className="flex gap-2">
                    {EXAMPLE_PHOTOS.map((p) => (
                      <div key={p.label} className="h-10 w-10 overflow-hidden rounded-lg border border-white/20 relative flex-shrink-0">
                        <Image src={p.src} alt={p.label} fill className="object-cover" sizes="40px" />
                      </div>
                    ))}
                  </div>
                  <span className="text-[13px] text-white/50">or any travel photo</span>
                </div>
                <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-1.5 text-[13px] text-white backdrop-blur">
                  <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                  <span>Works with TikTok, Instagram, Pinterest screenshots</span>
                </div>
              </div>
            ) : (
              <Card className="overflow-hidden bg-white/10 backdrop-blur-md border-white/20 shadow-2xl">
                <div className="relative">
                  <img src={snapPreview} alt="Uploaded" className={`w-full h-64 object-cover transition-all duration-500 ${snapAnalyzing ? "scale-105 brightness-75" : ""}`} />
                  {snapAnalyzing && (
                    <div className="absolute inset-0 overflow-hidden">
                      {/* Scan line */}
                      <div className="absolute left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-amber-400 to-transparent animate-[scanline_2.5s_ease-in-out_infinite] shadow-[0_0_15px_rgba(251,191,36,0.6)]" />
                      {/* Center content */}
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <div className="flex items-center gap-2.5 bg-black/60 backdrop-blur-sm rounded-2xl px-5 py-3">
                          <span className="text-2xl animate-pulse">{DETECT_STEPS[detectStep].icon}</span>
                          <span className="font-medium text-white text-sm">{DETECT_STEPS[detectStep].text}</span>
                        </div>
                        {/* Progress dots */}
                        <div className="flex gap-1.5 mt-3">
                          {DETECT_STEPS.map((_, i) => (
                            <div key={i} className={`h-1.5 rounded-full transition-all duration-500 ${i <= detectStep ? "w-6 bg-amber-400" : "w-1.5 bg-white/30"}`} />
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
                <CardContent className="p-5">
                  {snapAnalyzing && (
                    <p className="text-[13px] text-white/75 text-center animate-pulse transition-opacity duration-500">
                      {FUN_FACTS[funFact]}
                    </p>
                  )}
                  {snapResult && (
                    <div className="text-left space-y-3">
                      <div className="flex items-center gap-2">
                        <MapPin className="h-5 w-5 text-amber-300" />
                        <span className="font-semibold text-white text-xl">
                          {snapResult.city}, {snapResult.country}
                        </span>
                      </div>
                      <p className="text-sm text-white/70 line-clamp-2">{snapResult.description}</p>
                      <Link href="/snap-trip">
                        <Button size="lg" className="w-full bg-blue-600 hover:bg-blue-700 mt-1 h-12 text-base">
                          <Sparkles className="mr-2 h-5 w-5" />
                  Check If This Trip Works
                          <ArrowRight className="ml-2 h-5 w-5" />
                        </Button>
                      </Link>
                    </div>
                  )}
                  {snapError && (
                    <div className="space-y-2">
                      <p className="text-sm text-red-300">{snapError}</p>
                      <Button
                        variant="outline"
                        size="sm"
                        className="border-white/30 text-white"
                        onClick={() => { setSnapPreview(null); setSnapError(null); }}
                      >
                        Try another photo
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
            </div>

            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <button
                onClick={() => fileRef.current?.click()}
                className="inline-flex h-11 items-center justify-center rounded-lg bg-white px-5 text-sm font-bold text-slate-950 transition hover:bg-white/90"
              >
                <Upload className="mr-2 h-4 w-4" />
                Upload Travel Photo
              </button>
              <a
                href="#plan-wizard"
                className="inline-flex h-11 items-center justify-center rounded-lg border border-white/25 bg-white/10 px-5 text-sm font-bold text-white backdrop-blur transition hover:bg-white/15"
              >
                <Compass className="mr-2 h-4 w-4" />
                Find a Realistic Trip
              </a>
              <Link
                href="/nepal"
                className="inline-flex h-11 items-center justify-center rounded-lg border border-white/25 bg-white/10 px-5 text-sm font-bold text-white backdrop-blur transition hover:bg-white/15"
              >
                <Mountain className="mr-2 h-4 w-4" />
                Explore Nepal Treks
              </Link>
            </div>

            {/* Live social proof */}
            <div className="mt-8">
              <SocialProofBar variant="dark" />
            </div>
          </div>

          <div className="hidden md:block">
            <div className="snap-card-premium overflow-hidden text-slate-900">
              <div className="relative h-56">
                <Image
                  src={EDITORIAL_IMAGES.gallery[2].src}
                  alt="AI generated Kyoto itinerary preview"
                  fill
                  className="object-cover"
                  sizes="44vw"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 to-transparent" />
                <div className="absolute bottom-5 left-5 right-5 text-white">
                  <p className="text-sm font-medium text-white/75">Detected destination</p>
                  <h2 className="text-3xl font-bold">Kyoto, Japan</h2>
                  <p className="mt-1 text-sm text-white/80">7 days · Couple · $2,100 budget</p>
                </div>
              </div>
              <div className="grid gap-5 p-6">
                <div className="grid grid-cols-3 gap-3">
                  {[
                    ["94", "Confidence"],
                    ["12s", "Generated"],
                    ["$300", "Realistic/day"],
                  ].map(([value, label]) => (
                    <div key={label} className="rounded-2xl bg-slate-50 p-4 text-center">
                      <p className="text-2xl font-bold text-slate-950">{value}</p>
                      <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
                    </div>
                  ))}
                </div>
                <div className="rounded-2xl border border-slate-200 p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="font-bold">Day 3 · Arashiyama</p>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">Low stress</span>
                  </div>
                  {[
                    ["8:00", "Coffee by Katsura River"],
                    ["9:30", "Bamboo Grove before crowds"],
                    ["12:30", "Riverside yudofu lunch"],
                    ["19:00", "Dinner in Pontocho Alley"],
                  ].map(([time, title]) => (
                    <div key={title} className="flex gap-3 border-t border-slate-100 py-2.5 first:border-t-0 first:pt-0 last:pb-0">
                      <span className="w-12 font-mono text-xs text-slate-400">{time}</span>
                      <span className="text-sm font-medium text-slate-700">{title}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Plan My Trip Wizard ────────────────────────────── */}
      <section id="plan-wizard" className="relative py-20 bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 overflow-hidden">
        {/* Background glow */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -top-40 left-1/3 h-96 w-96 rounded-full bg-violet-600/20 blur-3xl" />
          <div className="absolute -bottom-40 right-1/3 h-96 w-96 rounded-full bg-pink-600/10 blur-3xl" />
        </div>
        <div className="relative mx-auto max-w-3xl px-4">
          {/* Header */}
          <div className="text-center mb-10">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-xs text-white/80 mb-4 backdrop-blur">
              <Sparkles className="h-3.5 w-3.5 text-violet-400" />
              No photo? No problem.
            </div>
            <h2 className="text-3xl font-extrabold text-white sm:text-4xl">
              Tell us what you want.
              <br />
              <span className="bg-gradient-to-r from-violet-400 to-pink-400 bg-clip-text text-transparent">
                AI checks what is realistic.
              </span>
            </h2>
            <p className="mt-3 text-white/60 text-sm sm:text-base max-w-md mx-auto">
              Answer 4 quick questions and we&apos;ll find destinations that fit your budget, pace, season, and travel style.
            </p>
          </div>

          <PlanWizard />
        </div>
      </section>

      {/* ── Photo Gallery Strip ────────────────────────────── */}
      <section className="order-20 py-20 bg-white border-t border-slate-100">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="mb-2 text-center text-3xl font-bold text-slate-900">
            Inspiration becomes a decision
          </h2>
          <p className="mb-10 text-center text-slate-500">
            Compare the dream against real cost, travel ease, weather, and fit before you commit.
          </p>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {GALLERY.map((img) => (
              <div key={img.label} className="group relative overflow-hidden rounded-2xl aspect-[3/4]">
                <Image
                  src={img.src}
                  alt={img.alt}
                  fill
                  className="object-cover transition-transform duration-500 group-hover:scale-110"
                  sizes="(max-width: 768px) 50vw, 25vw"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                <div className="absolute bottom-4 left-4">
                  <span className="text-lg font-bold text-white drop-shadow-lg">
                    {img.label}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Live Activity Ticker ─────────────────────────── */}
      <section className="py-4 bg-slate-50 border-y border-slate-100">
        <SocialProofTicker variant="light" />
      </section>

      {/* ── How It Works ───────────────────────────────────── */}
      <section className="py-20 bg-slate-50">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="mb-2 text-center text-3xl font-black text-slate-900 sm:text-4xl tracking-[-0.025em]">
            How It Works
          </h2>
          <p className="mb-14 text-center text-slate-500">
            Three steps. Three ways to start. One great trip plan.
          </p>

          <div className="grid gap-8 md:grid-cols-3">
            {/* Step 01 — Start your way */}
            <div className="group relative rounded-2xl border border-slate-200 bg-white p-8 transition-all hover:shadow-xl hover:-translate-y-1">
              <div className="mb-5 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-pink-500">
                <Sparkles className="h-7 w-7 text-white" />
              </div>
              <span className="absolute top-6 right-6 text-5xl font-black text-slate-100 group-hover:text-slate-200 transition-colors">
                01
              </span>
              <h3 className="mb-2 text-xl font-bold text-slate-900">Start your way</h3>
              <p className="text-slate-500 leading-relaxed mb-5">
                Three ways to kick off your trip — pick whichever feels natural.
              </p>
              {/* Three input method pills — all clickable */}
              <div className="space-y-2.5">
                <Link href="/snap-trip" className="flex items-start gap-3 rounded-xl bg-violet-50 border border-violet-100 px-4 py-3 hover:bg-violet-100 hover:border-violet-200 transition-all group/pill">
                  <Camera className="h-4 w-4 text-violet-600 mt-0.5 flex-shrink-0" />
                  <div className="flex-1">
                    <div className="text-sm font-semibold text-violet-900 flex items-center gap-1">Drop a photo <ArrowRight className="h-3 w-3 opacity-0 group-hover/pill:opacity-100 transition-opacity" /></div>
                    <div className="text-xs text-violet-600/80">Instagram, TikTok, Pinterest, or any travel pic</div>
                  </div>
                </Link>
                <Link href="/snap-trip" className="flex items-start gap-3 rounded-xl bg-pink-50 border border-pink-100 px-4 py-3 hover:bg-pink-100 hover:border-pink-200 transition-all group/pill">
                  <Globe className="h-4 w-4 text-pink-600 mt-0.5 flex-shrink-0" />
                  <div className="flex-1">
                    <div className="text-sm font-semibold text-pink-900 flex items-center gap-1">Paste a link <ArrowRight className="h-3 w-3 opacity-0 group-hover/pill:opacity-100 transition-opacity" /></div>
                    <div className="text-xs text-pink-600/80">Google Maps, YouTube, any travel URL</div>
                  </div>
                </Link>
                <a href="#plan-wizard" className="flex items-start gap-3 rounded-xl bg-amber-50 border border-amber-100 px-4 py-3 hover:bg-amber-100 hover:border-amber-200 transition-all group/pill">
                  <Compass className="h-4 w-4 text-amber-600 mt-0.5 flex-shrink-0" />
                  <div className="flex-1">
                    <div className="text-sm font-semibold text-amber-900 flex items-center gap-1">Tell us your vibe <ArrowRight className="h-3 w-3 opacity-0 group-hover/pill:opacity-100 transition-opacity" /></div>
                    <div className="text-xs text-amber-600/80">Budget, duration, traveler type — AI picks destination</div>
                  </div>
                </a>
              </div>
            </div>

            {/* Step 02 — AI Plans Your Trip */}
            <div className="group relative rounded-2xl border border-slate-200 bg-white p-8 transition-all hover:shadow-xl hover:-translate-y-1">
              <div className="mb-5 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-cyan-500">
                <Sparkles className="h-7 w-7 text-white" />
              </div>
              <span className="absolute top-6 right-6 text-5xl font-black text-slate-100 group-hover:text-slate-200 transition-colors">
                02
              </span>
              <h3 className="mb-3 text-xl font-bold text-slate-900">AI builds your trip</h3>
              <p className="text-slate-500 leading-relaxed mb-5">
                Our AI detects your destination and personalizes everything to your budget, pace, and travel style — in seconds.
              </p>
              <div className="space-y-2">
                {[
                  "Day-by-day itinerary with timings",
                  "Real budget breakdown by category",
                  "Confidence score and risk explanation",
                  "Cheaper/easier/weather-safe actions",
                ].map((item) => (
                  <div key={item} className="flex items-center gap-2 text-sm text-slate-600">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500 flex-shrink-0" />
                    {item}
                  </div>
                ))}
              </div>
            </div>

            {/* Step 03 — Save & Go */}
            <div className="group relative rounded-2xl border border-slate-200 bg-white p-8 transition-all hover:shadow-xl hover:-translate-y-1">
              <div className="mb-5 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500 to-rose-500">
                <Calendar className="h-7 w-7 text-white" />
              </div>
              <span className="absolute top-6 right-6 text-5xl font-black text-slate-100 group-hover:text-slate-200 transition-colors">
                03
              </span>
              <h3 className="mb-3 text-xl font-bold text-slate-900">Save & go</h3>
              <p className="text-slate-500 leading-relaxed mb-5">
                Save your plan, share it with travel buddies, download as PDF, and tweak any detail. Your trip is ready when you are.
              </p>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { emoji: "💾", label: "Save trips" },
                  { emoji: "🔗", label: "Share link" },
                  { emoji: "📄", label: "Download PDF" },
                  { emoji: "✏️", label: "Edit anytime" },
                ].map((f) => (
                  <div key={f.label} className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
                    <span>{f.emoji}</span>
                    <span>{f.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* CTA below How It Works */}
          <div className="mt-14 text-center">
            <Link href="/snap-trip">
              <Button size="lg" className="h-13 bg-blue-600 hover:bg-blue-700 text-white shadow-lg px-8 text-base font-semibold">
                Start Planning Free
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </Link>
            <p className="mt-3 text-sm text-slate-500">No signup · Confidence check first</p>
          </div>
        </div>
      </section>

      {/* ── Real Output Showcase ───────────────────────────── */}
      <section className="relative py-20 bg-white overflow-hidden">
        {/* Background decoration */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute top-20 -left-20 h-72 w-72 rounded-full bg-violet-200/30 blur-3xl" />
          <div className="absolute bottom-20 -right-20 h-72 w-72 rounded-full bg-pink-200/30 blur-3xl" />
        </div>

        <div className="relative mx-auto max-w-6xl px-4">
          {/* Section header */}
          <div className="text-center mb-14">
            <div className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-violet-50 px-4 py-1.5 text-xs font-medium text-violet-700 mb-4">
              <Sparkles className="h-3.5 w-3.5" />
              Real AI output · Not a demo
            </div>
            <h2 className="text-3xl font-black text-slate-900 sm:text-4xl lg:text-5xl tracking-[-0.03em]">
              This is what you&apos;ll actually get.
            </h2>
            <p className="mt-4 text-base text-slate-600 sm:text-lg max-w-2xl mx-auto">
              Here&apos;s a real 7-day Kyoto trip confidence check. It shows what the trip will cost, what can go wrong, and how to make the same dream easier to take.
            </p>
          </div>

          {/* Browser mockup frame */}
          <div className="relative mx-auto max-w-5xl">
            {/* Glow behind */}
            <div className="absolute -inset-4 bg-gradient-to-r from-violet-500/20 via-pink-500/20 to-orange-500/20 rounded-3xl blur-2xl" />

            <div className="relative rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200 overflow-hidden">
              {/* Browser chrome */}
              <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
                <div className="flex gap-1.5">
                  <div className="h-3 w-3 rounded-full bg-red-400" />
                  <div className="h-3 w-3 rounded-full bg-amber-400" />
                  <div className="h-3 w-3 rounded-full bg-emerald-400" />
                </div>
                <div className="ml-3 flex-1 rounded-md bg-white border border-slate-200 px-3 py-1 text-xs text-slate-500 flex items-center gap-1.5">
                  <svg className="h-3 w-3 text-emerald-500" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
                  </svg>
                  snaptripai.com/plan/japan
                </div>
              </div>

              {/* Content area */}
              <div className="p-6 sm:p-8 lg:p-10 bg-gradient-to-b from-white to-slate-50">
                {/* Top: Destination header */}
                <div className="flex items-start justify-between gap-4 mb-6 flex-wrap">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
                      <MapPin className="h-3.5 w-3.5" />
                      <span>Japan · Kansai region</span>
                    </div>
                    <h3 className="text-2xl sm:text-3xl font-bold text-slate-900">Kyoto, Japan</h3>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-slate-600">
                      <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" /> 7 days</span>
                      <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" /> Couple</span>
                      <span className="flex items-center gap-1"><Wallet className="h-3.5 w-3.5" /> $2,100</span>
                    </div>
                  </div>
                  {/* Score badge */}
                  <div className="flex-shrink-0 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 px-4 py-3 text-white shadow-lg">
                    <div className="text-[10px] uppercase tracking-wider opacity-80">Trip Fit</div>
                    <div className="flex items-baseline gap-0.5">
                      <span className="text-2xl font-bold">94</span>
                      <span className="text-xs opacity-80">/100</span>
                    </div>
                  </div>
                </div>

                {/* Score bars */}
                <div className="mb-6 grid grid-cols-3 gap-3">
                  {[
                    { label: "Budget fit", value: 96, color: "from-emerald-400 to-emerald-600" },
                    { label: "Vibe match", value: 92, color: "from-violet-400 to-violet-600" },
                    { label: "Ease of travel", value: 88, color: "from-blue-400 to-blue-600" },
                  ].map((s) => (
                    <div key={s.label} className="rounded-xl border border-slate-200 bg-white p-3">
                      <div className="text-[10px] text-slate-500 uppercase tracking-wider mb-1.5">{s.label}</div>
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 flex-1 rounded-full bg-slate-100 overflow-hidden">
                          <div className={`h-full rounded-full bg-gradient-to-r ${s.color}`} style={{ width: `${s.value}%` }} />
                        </div>
                        <span className="text-xs font-bold text-slate-700">{s.value}</span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Main grid: Itinerary (left) + Budget (right) */}
                <div className="grid gap-5 lg:grid-cols-5">
                  {/* Itinerary card */}
                  <div className="lg:col-span-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between mb-4">
                      <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-violet-600" />
                        Day 3 · Thursday
                      </h4>
                      <span className="text-[10px] text-slate-400 bg-slate-50 px-2 py-0.5 rounded-full">Arashiyama day</span>
                    </div>

                    <div className="space-y-3">
                      {[
                        { icon: Coffee, time: "8:00 AM", title: "Breakfast at % Arabica Kyoto", sub: "Minimalist coffee + view of Katsura River", color: "text-amber-600 bg-amber-50" },
                        { icon: Clock, time: "9:30 AM", title: "Bamboo Grove + Tenryu-ji Temple", sub: "Walk the iconic path before crowds arrive", color: "text-emerald-600 bg-emerald-50" },
                        { icon: Utensils, time: "12:30 PM", title: "Yudofu lunch at Shoraian", sub: "Riverside tofu kaiseki · $28/person", color: "text-rose-600 bg-rose-50" },
                        { icon: Clock, time: "2:30 PM", title: "Sagano Romantic Train", sub: "Scenic ride through mountain gorges", color: "text-blue-600 bg-blue-50" },
                        { icon: Moon, time: "7:00 PM", title: "Dinner in Pontocho Alley", sub: "Traditional izakaya with river views", color: "text-violet-600 bg-violet-50" },
                      ].map((item, i) => (
                        <div key={i} className="flex gap-3 group">
                          <div className={`flex-shrink-0 h-8 w-8 rounded-lg flex items-center justify-center ${item.color}`}>
                            <item.icon className="h-4 w-4" />
                          </div>
                          <div className="flex-1 min-w-0 pb-3 border-b border-slate-100 last:border-0 last:pb-0">
                            <div className="flex items-baseline gap-2">
                              <span className="text-[10px] font-mono text-slate-400">{item.time}</span>
                            </div>
                            <div className="text-sm font-semibold text-slate-800 truncate">{item.title}</div>
                            <div className="text-xs text-slate-500 truncate">{item.sub}</div>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="mt-4 flex items-center gap-1.5 text-[11px] text-slate-400">
                      <div className="flex gap-1">
                        {[1,2,3,4,5,6,7].map(d => (
                          <div key={d} className={`h-1 w-4 rounded-full ${d === 3 ? "bg-violet-500" : "bg-slate-200"}`} />
                        ))}
                      </div>
                      <span className="ml-2">Day 3 of 7</span>
                    </div>
                  </div>

                  {/* Right column: Budget + Hotel */}
                  <div className="lg:col-span-2 space-y-5">
                    {/* Budget breakdown */}
                    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                      <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2 mb-4">
                        <Wallet className="h-4 w-4 text-emerald-600" />
                        Budget breakdown
                      </h4>
                      <div className="space-y-2.5">
                        {[
                          { label: "Flights", amount: 820, pct: 39, color: "bg-violet-500" },
                          { label: "Stay", amount: 490, pct: 23, color: "bg-pink-500" },
                          { label: "Food", amount: 380, pct: 18, color: "bg-amber-500" },
                          { label: "Activities", amount: 280, pct: 13, color: "bg-emerald-500" },
                          { label: "Transit", amount: 130, pct: 7, color: "bg-blue-500" },
                        ].map((b) => (
                          <div key={b.label}>
                            <div className="flex items-center justify-between text-xs mb-1">
                              <span className="text-slate-600">{b.label}</span>
                              <span className="font-semibold text-slate-800">${b.amount}</span>
                            </div>
                            <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                              <div className={`h-full rounded-full ${b.color}`} style={{ width: `${b.pct}%` }} />
                            </div>
                          </div>
                        ))}
                      </div>
                      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                        <span className="text-xs text-slate-500">Total</span>
                        <span className="text-lg font-bold text-slate-900">$2,100</span>
                      </div>
                    </div>

                    {/* Hotel pick */}
                    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                      <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2 mb-3">
                        <Hotel className="h-4 w-4 text-pink-600" />
                        Top hotel pick
                      </h4>
                      <div className="flex gap-3">
                        <div className="flex-shrink-0 h-14 w-14 rounded-lg overflow-hidden relative">
                          <Image
                            src="https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=200&q=80&auto=format&fit=crop"
                            alt="Kyoto ryokan"
                            fill
                            className="object-cover"
                            sizes="56px"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-semibold text-slate-800 truncate">Ryokan Yachiyo</div>
                          <div className="text-xs text-slate-500 truncate">Nanzen-ji · Traditional</div>
                          <div className="flex items-center gap-1 mt-1">
                            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                            <span className="text-xs font-semibold text-slate-700">4.8</span>
                            <span className="text-xs text-slate-400">· $70/night</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom stat strip */}
                <div className="mt-6 grid grid-cols-3 gap-3 sm:gap-4">
                  {[
                    { icon: CheckCircle2, label: "21 activities planned", color: "text-emerald-600" },
                    { icon: Utensils, label: "14 food recs", color: "text-rose-600" },
                    { icon: TrendingUp, label: "Budget optimized", color: "text-violet-600" },
                  ].map((s, i) => (
                    <div key={i} className="flex items-center gap-2 rounded-lg bg-white border border-slate-200 px-3 py-2">
                      <s.icon className={`h-4 w-4 ${s.color}`} />
                      <span className="text-[11px] sm:text-xs text-slate-600 font-medium truncate">{s.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* CTA below mockup */}
          <div className="mt-12 text-center">
            <p className="text-sm text-slate-500 mb-4">Check cost, friction, and fit before you plan.</p>
            <Link href="/snap-trip">
              <Button size="lg" className="h-13 bg-blue-600 hover:bg-blue-700 text-white shadow-xl px-8">
                <Camera className="mr-2 h-5 w-5" />
                Generate My Trip
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </Link>
            <p className="mt-3 text-base font-bold text-emerald-600">Free · No signup needed to try</p>
          </div>
        </div>
      </section>

      {/* ── Popular Destinations Showcase ──────────────────── */}
      <section className="py-20 bg-slate-50">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="mb-2 text-center text-3xl font-black text-slate-900 sm:text-4xl tracking-[-0.025em]">
            Popular Destinations
          </h2>
          <p className="mb-12 text-center text-slate-500">
            Trending destinations — click any to start planning your trip
          </p>
          <div className="grid gap-6 md:grid-cols-3">
            {DESTINATIONS_SHOWCASE.map((dest) => {
              const href = dest.link || `/snap-trip?destination=${encodeURIComponent(dest.name)}`;
              return (
                <Link key={dest.name} href={href}>
                  <div className="group relative overflow-hidden rounded-2xl aspect-[4/5] cursor-pointer">
                    <Image
                      src={dest.src}
                      alt={dest.name}
                      fill
                      className="object-cover transition-transform duration-700 group-hover:scale-110"
                      sizes="(max-width: 768px) 100vw, 33vw"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
                    {dest.badge && (
                      <div className="absolute top-4 left-4">
                        <span className="bg-emerald-500 text-white text-xs font-bold px-2.5 py-1 rounded-full">
                          {dest.badge}
                        </span>
                      </div>
                    )}
                    <div className="absolute bottom-6 left-6 right-6">
                      <h3 className="text-2xl font-bold text-white drop-shadow-lg">{dest.name}</h3>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-white/80">
                        <span className="flex items-center gap-1 text-sm font-medium bg-black/30 rounded-full px-2.5 py-0.5">
                          <Calendar className="h-3.5 w-3.5" />
                          {dest.days ?? "7"} days
                        </span>
                        <span className="flex items-center gap-1 text-sm font-medium bg-black/30 rounded-full px-2.5 py-0.5">
                          <DollarSign className="h-3.5 w-3.5" />
                          from ${dest.fromPrice ?? "1,200"}
                        </span>
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Plan My Trip Wizard ────────────────────────────── */}
      <section id="plan-wizard" className="relative py-20 bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 overflow-hidden">
        {/* Background glow */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -top-40 left-1/3 h-96 w-96 rounded-full bg-violet-600/20 blur-3xl" />
          <div className="absolute -bottom-40 right-1/3 h-96 w-96 rounded-full bg-pink-600/10 blur-3xl" />
        </div>
        <div className="relative mx-auto max-w-3xl px-4">
          {/* Header */}
          <div className="text-center mb-10">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-[13px] text-white/90 mb-4 backdrop-blur">
              <Sparkles className="h-3.5 w-3.5 text-violet-400" />
              No photo? No problem.
            </div>
            <h2 className="text-3xl font-black text-white sm:text-4xl lg:text-5xl tracking-[-0.025em]">
              Tell us what you want.
              <br />
              <span className="bg-gradient-to-r from-violet-400 to-pink-400 bg-clip-text text-transparent">
                AI picks the perfect destination.
              </span>
            </h2>
            <p className="mt-3 text-white/80 text-sm sm:text-base max-w-md mx-auto">
              Answer 4 quick questions and we&apos;ll surprise you with realistic options, cost confidence, and a plan tailored to you.
            </p>
          </div>

          <PlanWizard />
        </div>
      </section>

      {/* ── Photo Gallery Strip ────────────────────────────── */}
      <section className="py-20 bg-white border-t border-slate-100">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="mb-2 text-center text-3xl font-black text-slate-900 sm:text-4xl tracking-[-0.025em]">
            Every Type of Adventure
          </h2>
          <p className="mb-10 text-center text-slate-500">
            Drop any travel photo and get a full plan — mountains, beaches, culture, or city life.
          </p>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {GALLERY.map((img) => (
              <Link key={img.label} href="/snap-trip" className="group relative overflow-hidden rounded-2xl aspect-[3/4] block">
                <Image
                  src={img.src}
                  alt={img.alt}
                  fill
                  className="object-cover transition-transform duration-500 group-hover:scale-110"
                  sizes="(max-width: 768px) 50vw, 25vw"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                {/* Hover CTA overlay */}
                <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-black/30">
                  <span className="flex items-center gap-1.5 rounded-full bg-white/90 px-4 py-2 text-sm font-bold text-slate-900 shadow-lg">
                    <Camera className="h-4 w-4" />
                    Plan this trip
                  </span>
                </div>
                <div className="absolute bottom-4 left-4">
                  <span className="text-lg font-bold text-white drop-shadow-lg">
                    {img.label}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ── Nepal Expert Banner ────────────────────────────── */}
      <section className="py-20 bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-900 relative overflow-hidden">
        <div className="absolute inset-0 opacity-20" style={{backgroundImage:"url('https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=1600&q=60&fit=crop')",backgroundSize:"cover",backgroundPosition:"center"}} />
        <div className="relative mx-auto max-w-5xl px-4 flex flex-col md:flex-row items-center gap-8">
          <div className="flex-1 text-center md:text-left">
            <span className="inline-block bg-emerald-500 text-white text-xs font-bold px-3 py-1 rounded-full mb-4">
              Himalayan Expert
            </span>
            <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
              SnapTrip knows the Himalayas<br className="hidden md:block" /> like a local guide
            </h2>
            <p className="text-slate-300 text-lg mb-6 max-w-lg">
              8 of the world&apos;s 14 highest peaks. 15 curated routes matched to your days, budget, and fitness. Real altitude data, permit costs, and teahouse-by-teahouse itineraries — not generic AI guesses.
            </p>
            <div className="flex flex-wrap gap-3 justify-center md:justify-start mb-8">
              {["Everest Base Camp","Annapurna Circuit","Langtang Valley","Upper Mustang","Pokhara + Chitwan"].map((t) => (
                <span key={t} className="bg-white/10 text-white text-sm px-3 py-1 rounded-full border border-white/20">{t}</span>
              ))}
            </div>
            <Link href="/plan/Nepal">
              <Button size="lg" className="bg-emerald-500 hover:bg-emerald-600 text-white font-semibold gap-2">
                Plan My Nepal Trek <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
          <div className="hidden md:grid grid-cols-2 gap-3 flex-shrink-0">
            {[
              { label: "Treks", value: "15 routes" },
              { label: "Max altitude", value: "8,849m" },
              { label: "Avg budget fit", value: "92%" },
              { label: "Safety warnings", value: "Built-in" },
            ].map((s) => (
              <div key={s.label} className="bg-white/10 backdrop-blur rounded-xl p-4 text-center border border-white/20 w-28">
                <div className="text-xl font-bold text-emerald-400">{s.value}</div>
                <div className="text-xs text-slate-300 mt-1">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Not ChatGPT ────────────────────────────────────── */}
      <section className="bg-slate-950 py-18 text-white">
        <div className="snap-container">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-1.5 text-sm font-semibold text-white/80">
              <ShieldCheck className="h-4 w-4 text-emerald-300" />
              Not another itinerary generator
            </div>
            <h2 className="text-3xl font-black tracking-tight sm:text-5xl">
              ChatGPT gives ideas. SnapTrip tells you if the trip is worth planning.
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-[17px] leading-relaxed text-white/70">
              Travel decisions need structure: real cost, transfer friction, visa complexity, weather risk, hidden fees, and what to do next.
            </p>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {[
              {
                icon: DollarSign,
                title: "What will it really cost?",
                text: "Flights, stay, local transport, airport transfer, permits, buffers, and the costs travelers forget.",
              },
              {
                icon: AlertTriangle,
                title: "What can go wrong?",
                text: "Visa friction, crowd pressure, weather timing, family stress, walking load, and arrival confusion.",
              },
              {
                icon: Route,
                title: "What should I do next?",
                text: "Compare options, make cheaper, make easier, save the plan, share it, and work through readiness.",
              },
            ].map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-2xl border border-white/10 bg-white/[0.06] p-5">
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-emerald-300">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-lg font-extrabold">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-white/65">{text}</p>
              </div>
            ))}
          </div>

          <div className="mt-8 flex justify-center">
            <Link href="/inspire">
              <Button className="bg-white text-slate-950 hover:bg-white/90">
                Find a realistic trip
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* ── Comparison Table ───────────────────────────────── */}
      <ComparisonTable />

      {/* ── Testimonials ───────────────────────────────────── */}
      <Testimonials />

      {/* ── FAQ ────────────────────────────────────────────── */}
      <FAQ />

      {/* ── Final CTA Section ──────────────────────────────── */}
      <section className="relative py-24 overflow-hidden">
        <div className="absolute inset-0">
          <Image
            src="https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?w=1920&q=80&auto=format&fit=crop"
            alt="Santorini sunset with blue domes"
            fill
            className="object-cover object-center"
            sizes="100vw"
          />
          <div className="absolute inset-0 bg-slate-900/55" />
        </div>
        <div className="relative z-10 mx-auto max-w-2xl px-4 text-center text-white">
          {/* Social proof mini-bar */}
          <div className="mb-8 inline-flex flex-col items-center gap-3 sm:flex-row sm:gap-4">
            {/* Avatar stack */}
            <div className="flex -space-x-2">
              {[
                "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=64&q=80&auto=format&fit=crop&crop=face",
                "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=64&q=80&auto=format&fit=crop&crop=face",
                "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=64&q=80&auto=format&fit=crop&crop=face",
                "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=64&q=80&auto=format&fit=crop&crop=face",
              ].map((src, i) => (
                <div key={i} className="h-9 w-9 rounded-full border-2 border-white/80 overflow-hidden relative flex-shrink-0">
                  <Image src={src} alt="Traveler" fill className="object-cover" sizes="36px" />
                </div>
              ))}
            </div>
            <div className="text-left">
              <div className="flex items-center gap-1">
                {[1,2,3,4,5].map(s => (
                  <Star key={s} className="h-4 w-4 fill-amber-400 text-amber-400" />
                ))}
                <span className="ml-1 text-sm font-bold text-white">4.8</span>
              </div>
              <p className="text-xs text-white/70">Loved by 2,400+ travelers</p>
            </div>
          </div>

          <Camera className="mx-auto mb-5 h-12 w-12 text-amber-300" />
          <h2 className="text-3xl font-black sm:text-4xl lg:text-5xl tracking-[-0.025em]">
            Your next trip is one photo away.
          </h2>
          <p className="mt-4 text-lg text-white/80">
            Drop a photo and see whether the trip is realistic — free, no signup needed.
          </p>
          <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
            <Link href="/snap-trip">
              <Button
                size="lg"
                className="h-14 rounded-xl bg-white text-slate-900 px-10 text-base font-semibold hover:bg-white/90 shadow-xl"
              >
                <Camera className="mr-2 h-5 w-5" />
                Try It Free — No Signup
              </Button>
            </Link>
            <Link href="/pricing?offer=first_trip">
              <Button
                size="lg"
                variant="outline"
                className="h-14 rounded-xl border-white/30 bg-white/10 px-10 text-base font-semibold text-white backdrop-blur hover:bg-white/20"
              >
                See Pricing
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </Link>
          </div>
          <p className="mt-4 text-sm text-white/60">First trip free · No credit card required</p>
        </div>
      </section>

      <div className="fixed inset-x-3 bottom-3 z-50 rounded-2xl border border-white/40 bg-white/95 p-2 shadow-2xl shadow-slate-900/20 backdrop-blur md:hidden">
        <div className="grid grid-cols-2 gap-2">
          <Link href="/snap-trip">
            <Button className="h-11 w-full bg-blue-600 text-[15px] font-semibold hover:bg-blue-700">
              <Camera className="mr-1.5 h-4 w-4" />
              Snap Photo
            </Button>
          </Link>
          <a href="#plan-wizard">
            <Button variant="outline" className="h-11 w-full text-[15px] font-semibold">
              <Compass className="mr-1.5 h-4 w-4" />
              Plan by Vibe
            </Button>
          </a>
        </div>
      </div>

      {/* Footer is rendered app-wide via Providers */}
    </div>
  );
}
