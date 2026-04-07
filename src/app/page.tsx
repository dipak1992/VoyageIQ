"use client";

import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import {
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
} from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { useEffect } from "react";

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
    src: "https://images.unsplash.com/photo-1523906834658-6e24ef2386f9?w=600&q=80&auto=format&fit=crop",
    name: "Venice, Italy",
  },
  {
    src: "https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=600&q=80&auto=format&fit=crop",
    name: "Tokyo, Japan",
  },
  {
    src: "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?w=600&q=80&auto=format&fit=crop",
    name: "Dubai, UAE",
  },
];

export default function LandingPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user) {
      router.push("/dashboard");
    }
  }, [user, loading, router]);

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
        <div className="relative z-10 mx-auto max-w-5xl px-4 text-center text-white">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-5 py-2 text-sm backdrop-blur-md">
            <Sparkles className="h-4 w-4 text-amber-300" />
            <span className="font-medium">AI-Powered Travel Planning</span>
          </div>
          <h1 className="text-5xl font-extrabold tracking-tight sm:text-6xl lg:text-7xl drop-shadow-lg">
            Discover Your
            <br />
            <span className="bg-gradient-to-r from-amber-300 via-orange-300 to-rose-300 bg-clip-text text-transparent">
              Perfect Adventure
            </span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-white/85 sm:text-xl leading-relaxed">
            Tell us your budget, interests, and travel style. Our AI finds your
            ideal destination, builds a day-by-day itinerary, and breaks down
            every cost.
          </p>
          <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
            <Link href="/auth/signup">
              <Button
                size="lg"
                className="h-14 rounded-xl bg-white text-slate-900 px-10 text-base font-semibold hover:bg-white/90 shadow-xl"
              >
                Get Started Free
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </Link>
            <Link href="/auth/login">
              <Button
                variant="outline"
                size="lg"
                className="h-14 rounded-xl border-white/30 bg-white/10 px-10 text-base font-semibold text-white backdrop-blur hover:bg-white/20"
              >
                Log In
              </Button>
            </Link>
          </div>

          {/* Stats */}
          <div className="mt-16 flex flex-wrap items-center justify-center gap-8 sm:gap-12 text-white/80">
            <div className="flex items-center gap-2">
              <Globe className="h-5 w-5 text-amber-300" />
              <span className="text-sm font-medium">60+ Countries</span>
            </div>
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-amber-300" />
              <span className="text-sm font-medium">Solo, Couple, Family & Friends</span>
            </div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-amber-300" />
              <span className="text-sm font-medium">AI-Powered Recommendations</span>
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
                icon: MapPin,
                step: "01",
                title: "Choose Your Destination",
                desc: "Pick a country from our curated list of 60+ destinations. Browse by continent or search for your dream location.",
                gradient: "from-blue-500 to-cyan-500",
              },
              {
                icon: Sparkles,
                step: "02",
                title: "Set Your Preferences",
                desc: "Tell us your budget, travel dates, interests, and pace. Solo, couple, family, or friends — we adapt to your style.",
                gradient: "from-violet-500 to-purple-500",
              },
              {
                icon: Calendar,
                step: "03",
                title: "Get Your AI Plan",
                desc: "Receive a complete trip plan with day-by-day itinerary, budget breakdown, where to stay, and where to eat.",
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
            {DESTINATIONS_SHOWCASE.map((dest) => (
              <div
                key={dest.name}
                className="group relative overflow-hidden rounded-2xl aspect-[4/5] cursor-pointer"
              >
                <Image
                  src={dest.src}
                  alt={dest.name}
                  fill
                  className="object-cover transition-transform duration-700 group-hover:scale-110"
                  sizes="(max-width: 768px) 100vw, 33vw"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
                <div className="absolute bottom-6 left-6 right-6">
                  <h3 className="text-2xl font-bold text-white drop-shadow-lg">
                    {dest.name}
                  </h3>
                  <div className="mt-2 flex items-center gap-1 text-white/80">
                    <MapPin className="h-4 w-4" />
                    <span className="text-sm">Click to explore</span>
                  </div>
                </div>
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
          <Compass className="mx-auto mb-5 h-12 w-12 text-amber-300" />
          <h2 className="text-3xl font-bold sm:text-4xl">
            Ready to plan your next adventure?
          </h2>
          <p className="mt-4 text-lg text-white/80">
            Create a free account and let AI find your perfect destination in
            seconds.
          </p>
          <Link href="/auth/signup">
            <Button
              size="lg"
              className="mt-8 h-14 rounded-xl bg-white text-slate-900 px-10 text-base font-semibold hover:bg-white/90 shadow-xl"
            >
              Start Planning for Free
              <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
          </Link>
        </div>
      </section>

      {/* ── Footer ─────────────────────────────────────────── */}
      <footer className="border-t bg-white py-10">
        <div className="mx-auto max-w-6xl px-4 flex flex-col items-center gap-4 sm:flex-row sm:justify-between">
          <div className="flex items-center gap-2">
            <Compass className="h-5 w-5 text-primary" />
            <span className="font-bold text-slate-900">VoyageIQ</span>
          </div>
          <p className="text-sm text-slate-500">
            AI-Powered Travel Planning. Your next adventure starts here.
          </p>
        </div>
      </footer>
    </div>
  );
}
