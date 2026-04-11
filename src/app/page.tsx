"use client";

import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
} from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, useState, useCallback } from "react";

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

function PlanWizard({ user }: { user: { id: string } | null }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [selections, setSelections] = useState<Record<string, string | number>>({});
  const [animDir, setAnimDir] = useState<"forward" | "back">("forward");

  const current = WIZARD_STEPS[step];
  const isLast = step === WIZARD_STEPS.length - 1;
  const isComplete = Object.keys(selections).length === WIZARD_STEPS.length;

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
      if (user) {
        router.push(destination);
      } else {
        router.push(`/auth/signup?redirect=${encodeURIComponent(destination)}`);
      }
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
      <div className="text-center mb-6">
        <span className="text-2xl">{current.emoji}</span>
        <h3 className="mt-1 text-xl font-bold text-white sm:text-2xl">{current.label}</h3>
        <p className="text-white/50 text-sm mt-1">Step {step + 1} of {WIZARD_STEPS.length}</p>
      </div>

      {/* Option cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {current.options.map((opt) => {
          const isSelected = selections[current.id] === opt.value;
          return (
            <button
              key={String(opt.value)}
              onClick={() => select(opt.value)}
              className={`group relative flex flex-col items-center justify-center gap-1.5 rounded-2xl border-2 p-4 text-center transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-violet-400 sm:p-5 ${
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
              <span className="font-semibold text-white text-sm leading-tight">{opt.label}</span>
              <span className="text-white/60 text-xs leading-tight">{opt.sub}</span>
            </button>
          );
        })}
      </div>

      {/* Back button */}
      {step > 0 && (
        <div className="mt-5 flex justify-center">
          <button
            onClick={back}
            className="flex items-center gap-1.5 text-sm text-white/50 hover:text-white/80 transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
            Back
          </button>
        </div>
      )}
    </div>
  );
}

const HERO_IMAGE =
  "https://images.unsplash.com/photo-1506929562872-bb421503ef21?w=1920&q=80&auto=format&fit=crop";

const GALLERY = [
  {
    src: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=800&q=80&auto=format&fit=crop",
    alt: "Mountains at golden hour",
    label: "Mountains",
  },
  {
    src: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800&q=80&auto=format&fit=crop",
    alt: "Tropical beach with crystal water",
    label: "Beaches",
  },
  {
    src: "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=800&q=80&auto=format&fit=crop",
    alt: "Japanese temple in Kyoto",
    label: "Culture",
  },
  {
    src: "https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?w=800&q=80&auto=format&fit=crop",
    alt: "Camping by the river",
    label: "Adventure",
  },
];

const DESTINATIONS_SHOWCASE = [
  {
    src: "https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=600&q=80&auto=format&fit=crop",
    name: "Tokyo, Japan",
    badge: null,
    link: null,
  },
  {
    src: "https://images.unsplash.com/photo-1523906834658-6e24ef2386f9?w=600&q=80&auto=format&fit=crop",
    name: "Venice, Italy",
    badge: null,
    link: null,
  },
  {
    src: "https://images.unsplash.com/photo-1537996194471-e657df975ab4?w=600&q=80&auto=format&fit=crop",
    name: "Bali, Indonesia",
    badge: null,
    link: null,
  },
];

export default function LandingPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [snapPreview, setSnapPreview] = useState<string | null>(null);
  const [snapAnalyzing, setSnapAnalyzing] = useState(false);
  const [snapResult, setSnapResult] = useState<{ city: string; country: string; description: string } | null>(null);
  const [snapError, setSnapError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && user) {
      router.push("/dashboard");
    }
  }, [user, loading, router]);

  const handleSnapFile = useCallback((f: File) => {
    if (!f.type.startsWith("image/")) return;
    if (f.size > 10 * 1024 * 1024) return;
    setSnapPreview(URL.createObjectURL(f));
    setSnapResult(null);
    setSnapError(null);
    setSnapAnalyzing(true);

    const formData = new FormData();
    formData.append("image", f);
    fetch("/api/trip/from-image", { method: "POST", body: formData })
      .then(async (res) => {
        if (!res.ok) throw new Error((await res.json()).error || "Failed");
        return res.json();
      })
      .then((data) => {
        setSnapResult({
          city: data.analysis.location.city,
          country: data.analysis.location.country,
          description: data.analysis.description,
        });
        // Save to localStorage so snap-trip page can resume
        localStorage.setItem("snapTripPrefill", JSON.stringify({
          analysis: data.analysis,
          prefill: data.prefill,
          departureCity: "",
        }));
      })
      .catch((err) => {
        setSnapError(err instanceof Error ? err.message : "Could not analyze image");
      })
      .finally(() => setSnapAnalyzing(false));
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
      {/* ── Hero Section with Background Image ─────────────── */}
      <section className="relative min-h-[92vh] flex items-center justify-center overflow-hidden">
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
          <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/40 to-black/70" />
        </div>

        {/* Content */}
        <div className="relative z-10 mx-auto max-w-3xl px-4 text-center text-white">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-5 py-2 text-sm backdrop-blur-md">
            <Sparkles className="h-4 w-4 text-amber-300" />
            <span className="font-medium">Your friends will ask how you planned this so fast.</span>
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl drop-shadow-lg">
            Snap a Photo.
            <br />
            <span className="bg-gradient-to-r from-amber-300 via-orange-300 to-rose-300 bg-clip-text text-transparent">
              Get a Trip Plan.
            </span>
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-base text-white/85 sm:text-lg leading-relaxed">
            Drop any travel photo — Instagram, TikTok, Pinterest — and our AI builds
            your full itinerary with budget in seconds.
          </p>

          {/* Snap Upload Widget — PRIMARY CTA */}
          <div className="mt-8 mx-auto max-w-2xl">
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
                className="group cursor-pointer rounded-3xl border-2 border-dashed border-white/40 bg-white/10 backdrop-blur-md p-12 transition-all hover:bg-white/20 hover:border-white/70 hover:scale-[1.02] shadow-2xl"
              >
                <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-rose-400 shadow-xl group-hover:scale-110 transition-transform">
                  <Upload className="h-10 w-10 text-white" />
                </div>
                <p className="text-xl font-bold text-white sm:text-2xl">
                  Drop your travel photo here
                </p>
                <p className="mt-2 text-sm text-white/70 sm:text-base">
                  or click to upload · JPG, PNG, WebP · Max 10MB
                </p>
                <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-white/20 px-4 py-1.5 text-xs text-white backdrop-blur">
                  <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                  <span>Works with TikTok, Instagram, Pinterest screenshots</span>
                </div>
              </div>
            ) : (
              <Card className="overflow-hidden bg-white/10 backdrop-blur-md border-white/20 shadow-2xl">
                <div className="relative">
                  <img src={snapPreview} alt="Uploaded" className="w-full h-64 object-cover" />
                  {snapAnalyzing && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/50">
                      <div className="flex items-center gap-2 text-white">
                        <Loader2 className="h-6 w-6 animate-spin" />
                        <span className="font-medium text-lg">Detecting destination...</span>
                      </div>
                    </div>
                  )}
                </div>
                <CardContent className="p-5">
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
                        <Button size="lg" className="w-full bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-700 hover:to-pink-700 mt-1 h-12 text-base">
                          <Sparkles className="mr-2 h-5 w-5" />
                          Generate Full Trip Plan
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

          {/* Trust signals */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-6 text-white/70 text-xs sm:text-sm">
            <div className="flex items-center gap-1.5">
              <Globe className="h-4 w-4 text-amber-300" />
              <span className="font-medium">77+ Countries</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-amber-300" />
              <span className="font-medium">Free to try</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Users className="h-4 w-4 text-amber-300" />
              <span className="font-medium">No signup required</span>
            </div>
          </div>
        </div>

        {/* Scroll indicator */}
        <div className="absolute bottom-8 left-1/2 z-10 -translate-x-1/2 animate-bounce">
          <div className="h-8 w-5 rounded-full border-2 border-white/40 flex items-start justify-center pt-1.5">
            <div className="h-2 w-1 rounded-full bg-white/60" />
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
                AI picks the perfect destination.
              </span>
            </h2>
            <p className="mt-3 text-white/60 text-sm sm:text-base max-w-md mx-auto">
              Answer 4 quick questions and we'll surprise you with a destination + full trip plan tailored to you.
            </p>
          </div>

          <PlanWizard user={user} />
        </div>
      </section>

      {/* ── Photo Gallery Strip ────────────────────────────── */}
      <section className="py-16 bg-slate-50">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="mb-2 text-center text-3xl font-bold text-slate-900">
            Every Type of Adventure
          </h2>
          <p className="mb-10 text-center text-slate-500">
            Mountains, beaches, culture, or adventure — we plan it all.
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

      {/* ── How It Works ───────────────────────────────────── */}
      <section className="py-20">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="mb-2 text-center text-3xl font-bold text-slate-900">
            How It Works
          </h2>
          <p className="mb-14 text-center text-slate-500">
            Three simple steps to your dream trip
          </p>
          <div className="grid gap-8 md:grid-cols-3">
            {[
              {
                icon: Camera,
                step: "01",
                title: "Snap a Photo",
                desc: "Upload any travel photo, TikTok screenshot, or Instagram save. Our AI instantly detects the destination — no signup needed.",
                gradient: "from-violet-500 to-pink-500",
              },
              {
                icon: Sparkles,
                step: "02",
                title: "AI Builds Your Trip",
                desc: "Get a full day-by-day itinerary with budget breakdown, where to stay, what to eat, and local tips — all personalized to you.",
                gradient: "from-blue-500 to-cyan-500",
              },
              {
                icon: Calendar,
                step: "03",
                title: "Save & Go",
                desc: "Save your itinerary, share it with travel buddies, and add personal notes. Your trip plan is ready whenever you are.",
                gradient: "from-orange-500 to-rose-500",
              },
            ].map((feature) => (
              <div
                key={feature.step}
                className="group relative rounded-2xl border border-slate-200 bg-white p-8 transition-all hover:shadow-xl hover:-translate-y-1"
              >
                <div className={`mb-5 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br ${feature.gradient}`}>
                  <feature.icon className="h-7 w-7 text-white" />
                </div>
                <span className="absolute top-6 right-6 text-5xl font-black text-slate-100 group-hover:text-slate-200 transition-colors">
                  {feature.step}
                </span>
                <h3 className="mb-3 text-xl font-bold text-slate-900">
                  {feature.title}
                </h3>
                <p className="text-slate-500 leading-relaxed">
                  {feature.desc}
                </p>
              </div>
            ))}
          </div>

          {/* Secondary: No photo? Try the wizard */}
          <div className="mt-16 text-center">
            <p className="text-sm text-slate-500 mb-3">
              Don&apos;t have a photo? Tell us your preferences instead.
            </p>
            <a href="#plan-wizard">
              <Button variant="outline" size="lg">
                <Sparkles className="mr-2 h-4 w-4" />
                Plan from preferences →
              </Button>
            </a>
          </div>
        </div>
      </section>

      {/* ── Popular Destinations Showcase ──────────────────── */}
      <section className="py-20 bg-slate-50">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="mb-2 text-center text-3xl font-bold text-slate-900">
            Popular Destinations
          </h2>
          <p className="mb-12 text-center text-slate-500">
            Explore trending destinations loved by travelers worldwide
          </p>
          <div className="grid gap-6 md:grid-cols-3">
            {DESTINATIONS_SHOWCASE.map((dest) => {
              const inner = (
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
                    <h3 className="text-2xl font-bold text-white drop-shadow-lg">
                      {dest.name}
                    </h3>
                    <div className="mt-2 flex items-center gap-1 text-white/80">
                      <MapPin className="h-4 w-4" />
                      <span className="text-sm">{dest.link ? "Plan your trek →" : "Click to explore"}</span>
                    </div>
                  </div>
                </div>
              );
              return dest.link ? (
                <Link key={dest.name} href={dest.link}>{inner}</Link>
              ) : (
                <div key={dest.name}>{inner}</div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Nepal Expert Banner ────────────────────────────── */}
      <section className="py-16 bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-900 relative overflow-hidden">
        <div className="absolute inset-0 opacity-20" style={{backgroundImage:"url('https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=1600&q=60&fit=crop')",backgroundSize:"cover",backgroundPosition:"center"}} />
        <div className="relative mx-auto max-w-5xl px-4 flex flex-col md:flex-row items-center gap-8">
          <div className="flex-1 text-center md:text-left">
            <span className="inline-block bg-emerald-500 text-white text-xs font-bold px-3 py-1 rounded-full mb-4">
              Nepal Expert
            </span>
            <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
              SnapTrip knows Nepal<br className="hidden md:block" /> like a local guide
            </h2>
            <p className="text-slate-300 text-lg mb-6 max-w-lg">
              8 of the world&apos;s 14 highest peaks. 5 curated treks matched to your days, budget, and fitness. Real altitude data, permit costs, and teahouse-by-teahouse itineraries — not generic AI guesses.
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
              { label: "Treks", value: "5 routes" },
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

      {/* ── Features Grid ──────────────────────────────────── */}
      <section className="py-20">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="mb-2 text-center text-3xl font-bold text-slate-900">
            Everything You Need
          </h2>
          <p className="mb-12 text-center text-slate-500">
            Our AI engine provides comprehensive trip planning
          </p>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: Star,
                title: "Smart Scoring",
                desc: "Trip fit, budget fit, travel ease scored and explained",
                color: "bg-amber-100 text-amber-600",
              },
              {
                icon: DollarSign,
                title: "Budget Engine",
                desc: "Min, realistic, and premium cost breakdowns",
                color: "bg-emerald-100 text-emerald-600",
              },
              {
                icon: Calendar,
                title: "Day-by-Day Plan",
                desc: "Timed itinerary with activities, meals, and rest",
                color: "bg-blue-100 text-blue-600",
              },
              {
                icon: MapPin,
                title: "Local Picks",
                desc: "Where to stay, eat, and what to do curated by AI",
                color: "bg-rose-100 text-rose-600",
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 transition-all hover:shadow-lg hover:-translate-y-1"
              >
                <div className={`mb-4 inline-flex h-12 w-12 items-center justify-center rounded-xl ${item.color}`}>
                  <item.icon className="h-6 w-6" />
                </div>
                <h4 className="mb-2 text-lg font-bold text-slate-900">
                  {item.title}
                </h4>
                <p className="text-sm text-slate-500 leading-relaxed">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA Section with Background ────────────────────── */}
      <section className="relative py-24 overflow-hidden">
        <div className="absolute inset-0">
          <Image
            src="https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?w=1920&q=80&auto=format&fit=crop"
            alt="Road trip on mountain highway"
            fill
            className="object-cover"
            sizes="100vw"
          />
          <div className="absolute inset-0 bg-blue-900/75 backdrop-blur-sm" />
        </div>
        <div className="relative z-10 mx-auto max-w-2xl px-4 text-center text-white">
          <Camera className="mx-auto mb-5 h-12 w-12 text-amber-300" />
          <h2 className="text-3xl font-bold sm:text-4xl">
            Ready to plan your next adventure?
          </h2>
          <p className="mt-4 text-lg text-white/80">
            Upload a photo and try it now — no signup needed.
          </p>
          <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
            <Link href="/snap-trip">
              <Button
                size="lg"
                className="h-14 rounded-xl bg-white text-slate-900 px-10 text-base font-semibold hover:bg-white/90 shadow-xl"
              >
                <Camera className="mr-2 h-5 w-5" />
                Try Snap Mode Free
              </Button>
            </Link>
            <Link href="/auth/signup">
              <Button
                size="lg"
                variant="outline"
                className="h-14 rounded-xl border-white/30 bg-white/10 px-10 text-base font-semibold text-white backdrop-blur hover:bg-white/20"
              >
                Sign Up
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer is rendered app-wide via Providers */}
    </div>
  );
}
