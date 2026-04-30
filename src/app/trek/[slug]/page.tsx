import { notFound } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { NEPAL_TREKS, type Trek } from "@/lib/nepal/treks";
import { getPermitsForTrek } from "@/lib/nepal/permits";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  Mountain,
  Clock,
  DollarSign,
  Sparkles,
  MapPin,
  Shield,
  Calendar,
  Flame,
  CheckCircle2,
  ChevronRight,
  FileText,
} from "lucide-react";
import { TrekShareBar } from "@/components/trek/share-bar";
import type { Metadata } from "next";

// ─── Static generation ────────────────────────────────

export function generateStaticParams() {
  return NEPAL_TREKS.map((t) => ({ slug: t.id }));
}

// ─── Helpers ─────────────────────────────────────────

/** Map trek id → Unsplash hero image */
const TREK_IMAGES: Record<string, string> = {
  ebc: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1400&h=700&fit=crop",
  "annapurna-circuit":
    "https://images.unsplash.com/photo-1519197924294-4ba991a11128?w=1400&h=700&fit=crop",
  langtang:
    "https://images.unsplash.com/photo-1528360983277-13d401cdc186?w=1400&h=700&fit=crop",
  "upper-mustang":
    "https://images.unsplash.com/photo-1539037116277-4db20889f2d4?w=1400&h=700&fit=crop",
  "pokhara-chitwan":
    "https://images.unsplash.com/photo-1503614472-8c93d56e92ce?w=1400&h=700&fit=crop",
  manaslu:
    "https://images.unsplash.com/photo-1519677100203-a0e668c92439?w=1400&h=700&fit=crop",
  abc: "https://images.unsplash.com/photo-1552465011-b4e21bf6e79a?w=1400&h=700&fit=crop",
  "mardi-himal":
    "https://images.unsplash.com/photo-1488646953014-85cb44e25828?w=1400&h=700&fit=crop",
  gokyo:
    "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=1400&h=700&fit=crop",
  "three-passes":
    "https://images.unsplash.com/photo-1501785888041-af3ef285b470?w=1400&h=700&fit=crop",
  kanchenjunga:
    "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?w=1400&h=700&fit=crop",
  "tsum-valley":
    "https://images.unsplash.com/photo-1537996194471-e657df975ab4?w=1400&h=700&fit=crop",
  rara: "https://images.unsplash.com/photo-1524231757912-21f4fe3a7200?w=1400&h=700&fit=crop",
  "poon-hill":
    "https://images.unsplash.com/photo-1533929736458-ca588d08c8be?w=1400&h=700&fit=crop",
  "upper-dolpo":
    "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1400&h=700&fit=crop",
};

/** Map trek id → related blog post slug */
const TREK_BLOG_SLUG: Record<string, string> = {
  ebc: "nepal-everest-base-camp-trek-guide",
  "annapurna-circuit": "nepal-annapurna-circuit-guide",
  manaslu: "nepal-manaslu-circuit-guide",
  abc: "nepal-annapurna-base-camp-guide",
  "mardi-himal": "nepal-mardi-himal-trek-guide",
  gokyo: "nepal-gokyo-lakes-trek-guide",
  "three-passes": "nepal-three-passes-trek-guide",
  kanchenjunga: "nepal-kanchenjunga-base-camp-guide",
  "tsum-valley": "nepal-tsum-valley-trek-guide",
  rara: "nepal-rara-lake-trek-guide",
  "poon-hill": "nepal-poon-hill-trek-guide",
  "upper-dolpo": "nepal-dolpo-circuit-guide",
  "pokhara-chitwan": "nepal-pokhara-travel-guide",
};

const DIFFICULTY_META: Record<
  Trek["difficulty"],
  { label: string; color: string; bg: string }
> = {
  moderate: {
    label: "Moderate",
    color: "text-amber-700",
    bg: "bg-amber-100 border-amber-200",
  },
  strenuous: {
    label: "Strenuous",
    color: "text-orange-700",
    bg: "bg-orange-100 border-orange-200",
  },
  extreme: {
    label: "Extreme",
    color: "text-red-700",
    bg: "bg-red-100 border-red-200",
  },
};

const FITNESS_LABEL: Record<Trek["fitnessRequired"], string> = {
  average: "Average fitness",
  good: "Good fitness",
  excellent: "Excellent fitness required",
};

function formatAltitude(m: number) {
  return `${m.toLocaleString()}m (${Math.round(m * 3.28084).toLocaleString()} ft)`;
}

// ─── SEO Metadata ─────────────────────────────────────

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const trek = NEPAL_TREKS.find((t) => t.id === slug);
  if (!trek) return { title: "Trek Not Found" };

  const title = `${trek.name} Trek Guide — Nepal ${trek.durationDays.min}–${trek.durationDays.max} Days`;
  const description = `Complete guide to the ${trek.name} trek in Nepal. ${trek.difficulty} difficulty, max altitude ${trek.maxAltitudeM}m, cost $${trek.costUSD.min}–$${trek.costUSD.max}. Permits, equipment checklist, best seasons and itinerary tips.`;
  const image = TREK_IMAGES[slug] ?? TREK_IMAGES.ebc;

  return {
    title,
    description,
    openGraph: {
      title: `${title} | SnapTrip`,
      description,
      type: "article",
      images: [{ url: image, width: 1400, height: 700 }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}

// ─── Page Component ───────────────────────────────────

export default async function TrekPage({ params }: Props) {
  const { slug } = await params;
  const trek = NEPAL_TREKS.find((t) => t.id === slug);
  if (!trek) notFound();

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://snaptripai.com";
  const imageUrl = TREK_IMAGES[slug] ?? TREK_IMAGES.ebc;
  const blogSlug = TREK_BLOG_SLUG[slug];
  const diff = DIFFICULTY_META[trek.difficulty];
  const permits = getPermitsForTrek(slug);

  // JSON-LD: TouristAttraction
  const attractionSchema = {
    "@context": "https://schema.org",
    "@type": "TouristAttraction",
    name: `${trek.name} Trek`,
    description: trek.description,
    image: imageUrl,
    url: `${baseUrl}/trek/${slug}`,
    touristType: "Adventure / Trekking",
    geo: {
      "@type": "GeoCoordinates",
      addressCountry: "NP",
    },
    containedInPlace: {
      "@type": "Country",
      name: "Nepal",
    },
  };

  // JSON-LD: BreadcrumbList
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: baseUrl },
      {
        "@type": "ListItem",
        position: 2,
        name: "Nepal Treks",
        item: `${baseUrl}/trek`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: trek.name,
        item: `${baseUrl}/trek/${slug}`,
      },
    ],
  };

  const otherTreks = NEPAL_TREKS.filter((t) => t.id !== slug);

  return (
    <div className="min-h-screen bg-white">
      {/* JSON-LD */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(attractionSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />

      {/* ── Hero ─────────────────────────────────────── */}
      <div className="relative h-72 md:h-[420px] bg-slate-800">
        <Image
          src={imageUrl}
          alt={`${trek.name} trek Nepal`}
          fill
          className="object-cover"
          sizes="100vw"
          priority
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />

        <div className="absolute bottom-0 left-0 right-0 mx-auto max-w-4xl px-4 pb-8">
          {/* Breadcrumb */}
          <nav className="mb-3 flex items-center gap-1.5 text-xs text-white/60">
            <Link href="/" className="hover:text-white transition-colors">Home</Link>
            <ChevronRight className="h-3 w-3" />
            <Link href="/trek" className="hover:text-white transition-colors">Nepal Treks</Link>
            <ChevronRight className="h-3 w-3" />
            <span className="text-white/80">{trek.name}</span>
          </nav>

          <div className="flex flex-wrap items-center gap-2 mb-3">
            <Badge className={`border ${diff.bg} ${diff.color} font-semibold`}>
              <Flame className="h-3 w-3 mr-1" />
              {diff.label}
            </Badge>
            <Badge className="bg-white/20 text-white backdrop-blur-sm border-0">
              <MapPin className="h-3 w-3 mr-1" />
              {trek.region}, Nepal
            </Badge>
          </div>

          <h1 className="text-3xl md:text-5xl font-bold text-white leading-tight drop-shadow-lg">
            {trek.name} Trek
          </h1>
          <p className="mt-2 text-white/80 text-sm md:text-base max-w-2xl">
            {trek.description}
          </p>
        </div>
      </div>

      {/* ── Main content ─────────────────────────────── */}
      <div className="mx-auto max-w-4xl px-4 py-10">
        <Link href="/trek">
          <Button variant="ghost" size="sm" className="mb-6 -ml-2 text-slate-500">
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            All Nepal Treks
          </Button>
        </Link>

        {/* Quick Answer / Summary box */}
        <div className="quick-answer-box mb-8 rounded-xl border-l-4 border-emerald-500 bg-emerald-50 px-5 py-4">
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 mb-1.5">
            Quick Answer
          </p>
          <p className="text-slate-800 leading-relaxed font-medium text-sm">
            The {trek.name} trek takes {trek.durationDays.min}–
            {trek.durationDays.max} days, reaches a maximum altitude of{" "}
            {trek.maxAltitudeM.toLocaleString()}m, and costs $
            {trek.costUSD.min}–${trek.costUSD.max} total (permits included). It
            is rated <strong>{trek.difficulty}</strong> and best done in{" "}
            {trek.bestSeasons.join(" or ")}.
          </p>
        </div>

        {/* ── Stats grid ───────────────────────────── */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-10">
          <div className="rounded-xl border bg-slate-50 p-4">
            <div className="flex items-center gap-1.5 text-slate-500 text-xs font-medium mb-1">
              <Clock className="h-3.5 w-3.5" /> Duration
            </div>
            <p className="text-slate-900 font-bold text-lg">
              {trek.durationDays.min}–{trek.durationDays.max}
            </p>
            <p className="text-slate-500 text-xs">days</p>
          </div>

          <div className="rounded-xl border bg-slate-50 p-4">
            <div className="flex items-center gap-1.5 text-slate-500 text-xs font-medium mb-1">
              <Mountain className="h-3.5 w-3.5" /> Max Altitude
            </div>
            <p className="text-slate-900 font-bold text-lg">
              {trek.maxAltitudeM.toLocaleString()}m
            </p>
            <p className="text-slate-500 text-xs">
              {Math.round(trek.maxAltitudeM * 3.28084).toLocaleString()} ft
            </p>
          </div>

          <div className="rounded-xl border bg-slate-50 p-4">
            <div className="flex items-center gap-1.5 text-slate-500 text-xs font-medium mb-1">
              <DollarSign className="h-3.5 w-3.5" /> Total Cost
            </div>
            <p className="text-slate-900 font-bold text-lg">
              ${trek.costUSD.min}–${trek.costUSD.max}
            </p>
            <p className="text-slate-500 text-xs">USD per person</p>
          </div>

          <div className="rounded-xl border bg-slate-50 p-4">
            <div className="flex items-center gap-1.5 text-slate-500 text-xs font-medium mb-1">
              <Calendar className="h-3.5 w-3.5" /> Best Seasons
            </div>
            <p className="text-slate-900 font-bold text-lg capitalize">
              {trek.bestSeasons[0]}
            </p>
            <p className="text-slate-500 text-xs capitalize">
              {trek.bestSeasons.slice(1).join(", ") || "only"}
            </p>
          </div>
        </div>

        {/* Share & Save Bar */}
        <TrekShareBar
          trekName={trek.name}
          durationMin={trek.durationDays.min}
          durationMax={trek.durationDays.max}
          maxAltitude={trek.maxAltitudeM}
        />

        <div className="grid md:grid-cols-3 gap-8">
          {/* ── Left column: main content ──────────── */}
          <div className="md:col-span-2 space-y-8">
            {/* Highlights */}
            <section>
              <h2 className="text-xl font-bold text-slate-900 mb-4">
                Trek Highlights
              </h2>
              <ul className="space-y-2.5">
                {trek.highlights.map((h, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0 mt-0.5" />
                    <span className="text-slate-700">{h}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* Permits & Documents */}
            <section>
              <h2 className="text-xl font-bold text-slate-900 mb-4 flex items-center gap-2">
                <FileText className="h-5 w-5 text-amber-600" />
                Permits &amp; Documents Required
              </h2>
              <div className="space-y-3">
                {permits.map((permit, i) => (
                  <div
                    key={i}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-semibold text-slate-900 text-sm">
                        {permit.name}
                      </h3>
                      <span className="shrink-0 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                        {permit.cost}
                      </span>
                    </div>
                    <p className="text-sm text-slate-600">{permit.description}</p>
                    <div className="flex flex-col gap-1 text-xs text-slate-500">
                      <span className="flex items-center gap-1.5">
                        <MapPin className="h-3 w-3 text-slate-400" />
                        {permit.where}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Clock className="h-3 w-3 text-slate-400" />
                        Processing: {permit.processing}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4 rounded-lg bg-amber-50 border border-amber-200 px-4 py-3">
                <p className="text-xs text-amber-800 leading-relaxed">
                  <span className="font-semibold">Tip:</span> Get your TIMS card
                  and permits from the Nepal Tourism Board office in Kathmandu or
                  Pokhara before starting your trek. Bring passport-sized photos
                  and a copy of your passport.
                </p>
              </div>
            </section>

            {/* Equipment */}
            <section>
              <h2 className="text-xl font-bold text-slate-900 mb-4">
                Complete Equipment Checklist
              </h2>
              <div className="space-y-4">
                {(
                  [
                    { label: "Clothing", items: trek.equipment.clothing, icon: "🧥" },
                    { label: "Gear", items: trek.equipment.gear, icon: "🎒" },
                    { label: "Essentials", items: trek.equipment.essentials, icon: "🩺" },
                    { label: "Optional", items: trek.equipment.optional, icon: "📷" },
                  ] as const
                ).map(({ label, items, icon }) => (
                  <details
                    key={label}
                    className="group rounded-xl border border-slate-200 bg-slate-50 open:bg-white open:shadow-sm transition-all"
                    open={label === "Clothing" || label === "Essentials"}
                  >
                    <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-3.5 font-semibold text-slate-900 hover:text-emerald-700 transition-colors">
                      <span className="flex items-center gap-2">
                        <span>{icon}</span>
                        {label}
                        <span className="text-xs font-normal text-slate-400">
                          ({items.length} items)
                        </span>
                      </span>
                      <svg
                        className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-open:rotate-180"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={2}
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M19 9l-7 7-7-7"
                        />
                      </svg>
                    </summary>
                    <div className="px-5 pb-4 border-t border-slate-100 pt-3">
                      <ul className="space-y-1.5">
                        {items.map((item, i) => (
                          <li
                            key={i}
                            className="flex items-center gap-2 text-sm text-slate-600"
                          >
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shrink-0" />
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </details>
                ))}
              </div>
            </section>

            {/* Blog post link */}
            {blogSlug && (
              <section className="rounded-xl border border-blue-100 bg-blue-50 p-5">
                <p className="text-sm font-semibold text-blue-900 mb-1">
                  📖 In-depth guide available
                </p>
                <p className="text-sm text-blue-700 mb-3">
                  Read our complete day-by-day {trek.name} guide with permit
                  costs, teahouse tips, and altitude acclimatization advice.
                </p>
                <Link href={`/blog/${blogSlug}`}>
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-blue-300 text-blue-700 hover:bg-blue-100"
                  >
                    Read Full Guide
                    <ChevronRight className="ml-1.5 h-3.5 w-3.5" />
                  </Button>
                </Link>
              </section>
            )}
          </div>

          {/* ── Right column: practical info ───────── */}
          <div className="space-y-5">
            {/* Permits */}
            <div className="rounded-xl border bg-slate-50 p-5">
              <h3 className="font-bold text-slate-900 mb-3 flex items-center gap-2">
                <Shield className="h-4 w-4 text-amber-500" />
                Required Permits
              </h3>
              <ul className="space-y-2">
                {trek.permitRequired.map((p, i) => (
                  <li key={i} className="text-sm text-slate-700 flex items-start gap-2">
                    <span className="text-amber-500 mt-0.5">•</span>
                    {p}
                  </li>
                ))}
              </ul>
            </div>

            {/* Fitness & acclimatization */}
            <div className="rounded-xl border bg-slate-50 p-5">
              <h3 className="font-bold text-slate-900 mb-3">Requirements</h3>
              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500">Fitness</span>
                  <span className="font-medium text-slate-800 capitalize">
                    {FITNESS_LABEL[trek.fitnessRequired]}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Difficulty</span>
                  <span className={`font-medium capitalize ${diff.color}`}>
                    {trek.difficulty}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Acclimatization</span>
                  <span className="font-medium text-slate-800">
                    {trek.acclimatizationDays === 0
                      ? "None needed"
                      : `${trek.acclimatizationDays} day${trek.acclimatizationDays > 1 ? "s" : ""}`}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Max altitude</span>
                  <span className="font-medium text-slate-800">
                    {formatAltitude(trek.maxAltitudeM)}
                  </span>
                </div>
              </div>
            </div>

            {/* CTA */}
            <div className="rounded-xl bg-gradient-to-br from-emerald-600 to-slate-800 p-5 text-center">
              <Sparkles className="h-6 w-6 text-emerald-300 mx-auto mb-2" />
              <p className="font-bold text-white text-sm mb-1">
                Plan your {trek.name} trek
              </p>
              <p className="text-emerald-200 text-xs mb-4">
                SnapTrip matches your days, budget & fitness level to build a
                personalised Nepal itinerary in seconds.
              </p>
              <Link href="/plan/Nepal">
                <Button
                  size="sm"
                  className="w-full bg-emerald-500 hover:bg-emerald-400 text-white font-semibold"
                >
                  <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                  Plan Free
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* ── Compare Suggestion ────────────────────── */}
      <div className="mx-auto max-w-4xl px-4">
          {/* Compare Suggestion */}
          <div className="mb-8 rounded-xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-3">
            <span className="text-xl">🤔</span>
            <div>
              <p className="text-sm font-semibold text-amber-900">Not sure if this is the right trek?</p>
              <p className="text-xs text-amber-700 mt-0.5">Compare {trek.name} with similar treks based on your fitness level, budget, and available days.</p>
              <Link href="/trek" className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-amber-800 hover:text-amber-900">
                View all 15 treks to compare →
              </Link>
            </div>
          </div>
      </div>

      {/* ── All Nepal Treks ──────────────────────── */}
      <div className="border-t border-emerald-100 bg-emerald-50">
        <div className="mx-auto max-w-4xl px-4 py-10">
          <div className="flex items-center gap-2 mb-6">
            <span className="text-emerald-600 text-lg">🏔️</span>
            <h3 className="text-lg font-bold text-slate-900">
              All Nepal Treks
            </h3>
            <span className="text-xs text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full font-medium">
              {otherTreks.length} more
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {otherTreks.map((t) => {
              const d = DIFFICULTY_META[t.difficulty];
              return (
                <Link key={t.id} href={`/trek/${t.id}`}>
                  <div className="group flex items-center gap-3 rounded-xl border border-emerald-200 bg-white p-3.5 transition-all hover:shadow-md hover:border-emerald-400">
                    <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                      <Image
                        src={TREK_IMAGES[t.id] ?? TREK_IMAGES.ebc}
                        alt={t.name}
                        fill
                        className="object-cover"
                        sizes="56px"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-sm text-slate-900 group-hover:text-emerald-700 transition-colors line-clamp-1 leading-snug">
                        {t.name}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-400">
                        {t.durationDays.min}–{t.durationDays.max} days ·{" "}
                        <span className={`capitalize ${d.color}`}>
                          {t.difficulty}
                        </span>
                      </p>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
