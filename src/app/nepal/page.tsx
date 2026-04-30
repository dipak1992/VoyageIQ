"use client";

import { useState } from "react";
import posthog from "posthog-js";
import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, Mountain, Calendar, Shield, MapPin, Filter, Send, CheckCircle2, Loader2, X } from "lucide-react";
import { NEPAL_TREKS, type Trek } from "@/lib/nepal/treks";

// ─── Trek Matcher Data ────────────────────────────────────────
const QUIZ_STEPS = [
  {
    question: "How many days do you have for Nepal?",
    options: ["5-7 days", "8-14 days", "15+ days"],
  },
  {
    question: "What's your fitness level?",
    options: ["Casual walker", "Regularly active", "Serious athlete"],
  },
  {
    question: "What excites you most?",
    options: ["Mountain views", "Culture & temples", "Wildlife & jungle"],
  },
  {
    question: "What's your budget per person (excluding flights)?",
    options: ["Under $800", "$800-$2000", "$2000+"],
  },
];

// 4-dimensional lookup: days-fitness-interest-budget
const TREK_RESULTS: Record<string, { id: string; name: string; desc: string }> = {
  // 5-7 days
  "0-0-0-0": { id: "poon-hill", name: "Poon Hill", desc: "Perfect beginner trek — 4-5 days, stunning Annapurna sunrise, zero altitude risk." },
  "0-0-0-1": { id: "mardi-himal", name: "Mardi Himal", desc: "Hidden ridgeline gem with Machapuchare views. Short, accessible, uncrowded." },
  "0-0-0-2": { id: "mardi-himal", name: "Mardi Himal", desc: "Nepal's best short trek with dramatic Himalayan panorama." },
  "0-0-1-0": { id: "pokhara-chitwan", name: "Pokhara + Chitwan", desc: "Culture + wildlife combo — temples, lakeside, jungle safari." },
  "0-0-1-1": { id: "pokhara-chitwan", name: "Pokhara + Chitwan", desc: "Nepal's greatest hits — Phewa Lake, Sarangkot sunrise, rhino safari." },
  "0-0-1-2": { id: "pokhara-chitwan", name: "Pokhara + Chitwan", desc: "Luxury lake + jungle experience — Nepal without the altitude." },
  "0-0-2-0": { id: "pokhara-chitwan", name: "Pokhara + Chitwan", desc: "Rhinos, elephants, and Annapurna views — the ultimate short Nepal mix." },
  "0-0-2-1": { id: "pokhara-chitwan", name: "Pokhara + Chitwan", desc: "Wildlife safari meets mountain paradise." },
  "0-0-2-2": { id: "pokhara-chitwan", name: "Pokhara + Chitwan", desc: "Premium jungle safari + lakeside luxury." },
  "0-1-0-0": { id: "poon-hill", name: "Poon Hill", desc: "Best value short trek — incredible sunrise views for under $500." },
  "0-1-0-1": { id: "mardi-himal", name: "Mardi Himal", desc: "Dramatic ridgeline trail with close Machapuchare views." },
  "0-1-0-2": { id: "abc", name: "Annapurna Base Camp", desc: "Fast-track ABC in 7 days — Himalayan amphitheatre awaits." },
  "0-1-1-0": { id: "poon-hill", name: "Poon Hill", desc: "Gurung villages, rhododendron forests, and that sunrise." },
  "0-1-1-1": { id: "mardi-himal", name: "Mardi Himal", desc: "Off-the-beaten-path with authentic mountain culture." },
  "0-1-1-2": { id: "abc", name: "Annapurna Base Camp", desc: "Hot springs, Gurung culture, and a 360-degree mountain amphitheatre." },
  "0-1-2-0": { id: "pokhara-chitwan", name: "Pokhara + Chitwan", desc: "Active combo — paragliding, safari, and lakeside adventure." },
  "0-1-2-1": { id: "pokhara-chitwan", name: "Pokhara + Chitwan", desc: "Adventure & wildlife in Nepal's playground." },
  "0-1-2-2": { id: "pokhara-chitwan", name: "Pokhara + Chitwan", desc: "Premium wildlife and adventure experience." },
  "0-2-0-0": { id: "mardi-himal", name: "Mardi Himal", desc: "Quick high-altitude challenge with stunning payoff." },
  "0-2-0-1": { id: "abc", name: "Annapurna Base Camp", desc: "Fast ABC push — ambitious but achievable in 7 days." },
  "0-2-0-2": { id: "abc", name: "Annapurna Base Camp", desc: "Speed-trek to the Annapurna sanctuary with comfort lodges." },
  "0-2-1-0": { id: "poon-hill", name: "Poon Hill", desc: "Quick cultural immersion through Gurung villages." },
  "0-2-1-1": { id: "mardi-himal", name: "Mardi Himal", desc: "Challenging ridgeline with mountain culture." },
  "0-2-1-2": { id: "abc", name: "Annapurna Base Camp", desc: "Fast-paced sanctuary trek with cultural stops." },
  "0-2-2-0": { id: "pokhara-chitwan", name: "Pokhara + Chitwan", desc: "Action-packed week — paragliding, rafting, safari." },
  "0-2-2-1": { id: "pokhara-chitwan", name: "Pokhara + Chitwan", desc: "High-energy adventure combo." },
  "0-2-2-2": { id: "pokhara-chitwan", name: "Pokhara + Chitwan", desc: "Premium multi-sport Nepal experience." },

  // 8-14 days
  "1-0-0-0": { id: "langtang", name: "Langtang Valley", desc: "Most accessible high-altitude trek. 7 hours from Kathmandu, crowd-free." },
  "1-0-0-1": { id: "abc", name: "Annapurna Base Camp", desc: "The classic ABC trek — hot springs, Gurung villages, mountain amphitheatre." },
  "1-0-0-2": { id: "abc", name: "Annapurna Base Camp", desc: "Comfort-style ABC with premium teahouses." },
  "1-0-1-0": { id: "langtang", name: "Langtang Valley", desc: "Tamang culture, yak cheese, and Himalayan views without the crowds." },
  "1-0-1-1": { id: "langtang", name: "Langtang Valley", desc: "Close Himalayan scenery with rich Tamang culture." },
  "1-0-1-2": { id: "upper-mustang", name: "Upper Mustang", desc: "Ancient Kingdom of Lo — Tibetan culture unchanged for centuries." },
  "1-0-2-0": { id: "pokhara-chitwan", name: "Pokhara + Chitwan", desc: "Extended wildlife + lakeside experience with side trips." },
  "1-0-2-1": { id: "langtang", name: "Langtang Valley", desc: "Moderate trek with wildlife-rich forests and mountain views." },
  "1-0-2-2": { id: "upper-mustang", name: "Upper Mustang", desc: "Restricted zone adventure through a desert kingdom." },
  "1-1-0-0": { id: "abc", name: "Annapurna Base Camp", desc: "Perfect mid-budget trek into the Annapurna sanctuary." },
  "1-1-0-1": { id: "ebc", name: "Everest Base Camp", desc: "The world's most iconic trek — 5364m in 12-14 days." },
  "1-1-0-2": { id: "gokyo", name: "Gokyo Lakes", desc: "Turquoise glacial lakes and views of 4 of the 5 highest peaks." },
  "1-1-1-0": { id: "langtang", name: "Langtang Valley", desc: "Rich culture + accessible altitude in the Langtang range." },
  "1-1-1-1": { id: "annapurna-circuit", name: "Annapurna Circuit", desc: "Complete Himalayan experience — jungle to desert via Thorong La 5416m." },
  "1-1-1-2": { id: "upper-mustang", name: "Upper Mustang", desc: "Medieval monasteries and Tibetan culture in a restricted zone." },
  "1-1-2-0": { id: "langtang", name: "Langtang Valley", desc: "Wildlife-rich forests leading to stunning mountain scenery." },
  "1-1-2-1": { id: "abc", name: "Annapurna Base Camp", desc: "Diverse ecosystems from jungle to glacial valley." },
  "1-1-2-2": { id: "gokyo", name: "Gokyo Lakes", desc: "Pristine glacial lakes and rare wildlife in the Khumbu." },
  "1-2-0-0": { id: "ebc", name: "Everest Base Camp", desc: "Enough fitness for EBC — follow mountaineers to 5364m." },
  "1-2-0-1": { id: "ebc", name: "Everest Base Camp", desc: "The iconic EBC trek with proper acclimatization." },
  "1-2-0-2": { id: "gokyo", name: "Gokyo Lakes", desc: "Khumbu's hidden jewel — 4 of 5 highest peaks from Gokyo Ri." },
  "1-2-1-0": { id: "annapurna-circuit", name: "Annapurna Circuit", desc: "The most diverse trek in Nepal — every landscape in one trip." },
  "1-2-1-1": { id: "annapurna-circuit", name: "Annapurna Circuit", desc: "Full Annapurna Circuit with Thorong La Pass." },
  "1-2-1-2": { id: "manaslu", name: "Manaslu Circuit", desc: "Remote Himalayan circuit around the 8th highest peak." },
  "1-2-2-0": { id: "ebc", name: "Everest Base Camp", desc: "EBC with Chitwan extension for an epic combo." },
  "1-2-2-1": { id: "annapurna-circuit", name: "Annapurna Circuit", desc: "Full circuit with wildlife-rich lower sections." },
  "1-2-2-2": { id: "manaslu", name: "Manaslu Circuit", desc: "Restricted zone circuit — Tibetan culture and raw wilderness." },

  // 15+ days
  "2-0-0-0": { id: "langtang", name: "Langtang Valley", desc: "Extended Langtang with Gosaikunda lake side trip." },
  "2-0-0-1": { id: "abc", name: "Annapurna Base Camp", desc: "Relaxed-pace ABC with Pokhara extension." },
  "2-0-0-2": { id: "tsum-valley", name: "Tsum Valley", desc: "Sacred Himalayan valley — Buddhist monasteries and zero Western tourists." },
  "2-0-1-0": { id: "langtang", name: "Langtang Valley", desc: "Extended cultural immersion in Tamang country." },
  "2-0-1-1": { id: "tsum-valley", name: "Tsum Valley", desc: "Sacred restricted valley on the Tibetan border." },
  "2-0-1-2": { id: "upper-mustang", name: "Upper Mustang", desc: "The lost kingdom — Tibetan plateau at a comfortable pace." },
  "2-0-2-0": { id: "rara", name: "Rara Lake", desc: "Nepal's most remote and pristine lake — zero tourists." },
  "2-0-2-1": { id: "rara", name: "Rara Lake", desc: "Far-west wilderness and Nepal's deepest lake." },
  "2-0-2-2": { id: "rara", name: "Rara Lake", desc: "Premium remote wilderness expedition." },
  "2-1-0-0": { id: "annapurna-circuit", name: "Annapurna Circuit", desc: "Full circuit at relaxed pace — jungle to 5416m." },
  "2-1-0-1": { id: "ebc", name: "Everest Base Camp", desc: "EBC done properly with extra acclimatization days." },
  "2-1-0-2": { id: "manaslu", name: "Manaslu Circuit", desc: "Remote circuit around the world's 8th highest peak." },
  "2-1-1-0": { id: "annapurna-circuit", name: "Annapurna Circuit", desc: "Full circuit with cultural deep dives in Manang and Muktinath." },
  "2-1-1-1": { id: "manaslu", name: "Manaslu Circuit", desc: "Tibetan culture and Larkya La Pass — the next Annapurna Circuit." },
  "2-1-1-2": { id: "tsum-valley", name: "Tsum Valley", desc: "Sacred restricted valley — Milarepa's caves and ancient monasteries." },
  "2-1-2-0": { id: "annapurna-circuit", name: "Annapurna Circuit", desc: "Full circuit covering every ecosystem in Nepal." },
  "2-1-2-1": { id: "rara", name: "Rara Lake", desc: "Remote far-west trek through pristine wilderness." },
  "2-1-2-2": { id: "manaslu", name: "Manaslu Circuit", desc: "Restricted zone adventure with rare wildlife encounters." },
  "2-2-0-0": { id: "ebc", name: "Everest Base Camp", desc: "EBC + Gokyo Lakes combo — the ultimate Khumbu experience." },
  "2-2-0-1": { id: "three-passes", name: "Three Passes Trek", desc: "The ultimate Khumbu challenge — 3 passes above 5300m in one epic circuit." },
  "2-2-0-2": { id: "three-passes", name: "Three Passes Trek", desc: "EBC + Gokyo + Three Passes — the complete Khumbu masterpiece." },
  "2-2-1-0": { id: "annapurna-circuit", name: "Annapurna Circuit", desc: "Full 18-21 day circuit with deep cultural immersion." },
  "2-2-1-1": { id: "kanchenjunga", name: "Kanchenjunga BC", desc: "Base camp of world's 3rd highest peak — remote, raw, uncrowded." },
  "2-2-1-2": { id: "upper-dolpo", name: "Upper Dolpo", desc: "Nepal's most isolated trek — Tibetan plateau, Crystal Mountain, true wilderness." },
  "2-2-2-0": { id: "kanchenjunga", name: "Kanchenjunga BC", desc: "Ultimate remote wildlife and mountain adventure." },
  "2-2-2-1": { id: "kanchenjunga", name: "Kanchenjunga BC", desc: "World's 3rd highest peak — pristine and untouched." },
  "2-2-2-2": { id: "upper-dolpo", name: "Upper Dolpo", desc: "The Snow Leopard trail — Nepal's most exclusive expedition." },
};

function getTrekResult(answers: number[]) {
  const key = answers.join("-");
  const result = TREK_RESULTS[key];
  if (result) return result;
  // Fallback: try 3-key (without budget)
  const key3 = answers.slice(0, 3).join("-");
  const fallback3 = Object.entries(TREK_RESULTS).find(([k]) => k.startsWith(key3));
  if (fallback3) return fallback3[1];
  return { id: "ebc", name: "Everest Base Camp", desc: "The world's most iconic trek — follow mountaineers to 5364m." };
}

// ─── Season helper ────────────────────────────────────────────
function getCurrentSeasonInfo() {
  const m = new Date().getMonth();
  if (m >= 2 && m <= 4) return { season: "Spring", emoji: "🌸", best: true, tip: "Best season — clear skies, rhododendrons in bloom. Book teahouses now." };
  if (m >= 5 && m <= 7) return { season: "Monsoon", emoji: "🌧️", best: false, tip: "Rainy season — lush green but trails muddy. Pokhara & Chitwan still great." };
  if (m >= 8 && m <= 10) return { season: "Fall", emoji: "🍂", best: true, tip: "Best season — crystal clear views, ideal for EBC and Annapurna." };
  return { season: "Winter", emoji: "❄️", best: false, tip: "Cold at altitude — but Kathmandu, Pokhara & Chitwan are warm and crowd-free." };
}

const STATS = [
  { icon: Mountain, value: "8", label: "of 14 highest peaks on Earth" },
  { icon: MapPin, value: "8,849m", label: "Everest — world's highest summit" },
  { icon: Calendar, value: "15 treks", label: "matched to days, budget & fitness" },
  { icon: Shield, value: "Readiness", label: "altitude, permits & season built in" },
];

const MONTHS = [
  { m: "Jan", q: 1 }, { m: "Feb", q: 2 }, { m: "Mar", q: 4 }, { m: "Apr", q: 5 },
  { m: "May", q: 4 }, { m: "Jun", q: 2 }, { m: "Jul", q: 1 }, { m: "Aug", q: 1 },
  { m: "Sep", q: 3 }, { m: "Oct", q: 5 }, { m: "Nov", q: 4 }, { m: "Dec", q: 2 },
];

const DIFFICULTY_COLORS: Record<string, string> = {
  moderate: "bg-green-100 text-green-700",
  strenuous: "bg-amber-100 text-amber-700",
  extreme: "bg-red-100 text-red-700",
};

// ─── Trek Matcher Quiz ────────────────────────────────────────
function TrekQuiz() {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [done, setDone] = useState(false);

  const result = done ? getTrekResult(answers) : null;

  function pick(idx: number) {
    const next = [...answers, idx];
    if (step < QUIZ_STEPS.length - 1) {
      setAnswers(next);
      setStep(step + 1);
    } else {
      setAnswers(next);
      setDone(true);
    }
  }

  function reset() { setStep(0); setAnswers([]); setDone(false); }

  if (done && result) {
    return (
      <div className="text-center">
        <p className="text-emerald-400 text-sm font-semibold mb-2">Your perfect trek is</p>
        <h3 className="text-2xl font-bold text-white mb-3">{result.name}</h3>
        <p className="text-slate-300 text-sm mb-6 max-w-xs mx-auto">{result.desc}</p>
        <Link href="/trek">
          <Button className="bg-emerald-500 hover:bg-emerald-600 text-white font-semibold gap-2 w-full">
            Explore Himalayan Treks <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
        <button onClick={reset} className="mt-3 text-xs text-slate-400 hover:text-white transition-colors underline">
          Retake quiz
        </button>
      </div>
    );
  }

  const current = QUIZ_STEPS[step];
  return (
    <div>
      <div className="flex gap-1 mb-5">
        {QUIZ_STEPS.map((_, i) => (
          <div key={i} className={`h-1 flex-1 rounded-full transition-colors ${i <= step ? "bg-emerald-400" : "bg-white/20"}`} />
        ))}
      </div>
      <p className="text-white font-semibold mb-4 text-sm">{current.question}</p>
      <div className="space-y-2">
        {current.options.map((opt, i) => (
          <button
            key={i}
            onClick={() => pick(i)}
            className="w-full text-left px-4 py-3 rounded-xl bg-white/10 hover:bg-emerald-500/30 border border-white/20 hover:border-emerald-400 text-white text-sm transition-all"
          >
            {opt}
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── Trek Directory ───────────────────────────────────────────
function TrekDirectory() {
  const [filter, setFilter] = useState<string>("all");

  const difficulties = ["all", "moderate", "strenuous", "extreme"];
  const filtered = filter === "all"
    ? NEPAL_TREKS
    : NEPAL_TREKS.filter((t) => t.difficulty === filter);

  return (
    <div>
      {/* Filter pills */}
      <div className="flex flex-wrap gap-2 mb-8">
        {difficulties.map((d) => (
          <button
            key={d}
            onClick={() => setFilter(d)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all border ${
              filter === d
                ? "bg-emerald-600 text-white border-emerald-600"
                : "bg-white text-slate-600 border-slate-200 hover:border-emerald-300"
            }`}
          >
            <Filter className="h-3 w-3 inline mr-1.5" />
            {d === "all" ? `All (${NEPAL_TREKS.length})` : `${d.charAt(0).toUpperCase() + d.slice(1)} (${NEPAL_TREKS.filter(t => t.difficulty === d).length})`}
          </button>
        ))}
      </div>

      {/* Trek grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((trek) => (
          <TrekCard key={trek.id} trek={trek} />
        ))}
      </div>
    </div>
  );
}

function TrekCard({ trek }: { trek: Trek }) {
  const readiness =
    100 -
    (trek.maxAltitudeM >= 5000 ? 22 : trek.maxAltitudeM >= 3800 ? 12 : 3) -
    (trek.difficulty === "extreme" ? 14 : trek.difficulty === "strenuous" ? 8 : 2) -
    (trek.permitRequired.some((p) => p.toLowerCase().includes("restricted")) ? 6 : 0);
  const guide =
    trek.permitRequired.some((p) => p.toLowerCase().includes("restricted")) || trek.difficulty === "extreme"
      ? "Guide required"
      : trek.maxAltitudeM >= 4200
        ? "Guide recommended"
        : "Guide optional";
  const altitudeRisk = trek.maxAltitudeM >= 5000 ? "High altitude risk" : trek.maxAltitudeM >= 3800 ? "Moderate altitude risk" : "Low altitude risk";
  const permitRule = trek.permitRequired.some((p) => p.toLowerCase().includes("restricted"))
    ? "Restricted-area rules: licensed guide or agency support required."
    : "Standard permit route: verify current NTB/park rules before booking.";
  return (
    <div className="group rounded-2xl border border-slate-200 bg-white overflow-hidden hover:border-emerald-300 hover:shadow-lg transition-all">
      <div className="p-5">
        <div className="flex items-center justify-between mb-3">
          <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${DIFFICULTY_COLORS[trek.difficulty]}`}>
            {trek.difficulty}
          </span>
          <span className="text-xs text-slate-400">{trek.durationDays.min}-{trek.durationDays.max} days</span>
        </div>
        <h3 className="font-bold text-slate-900 group-hover:text-emerald-700 transition-colors mb-1.5">
          {trek.name}
        </h3>
        <p className="text-xs text-slate-500 mb-3 line-clamp-2">{trek.description}</p>
        <div className="flex items-center justify-between text-xs text-slate-400 mb-4">
          <span>{trek.maxAltitudeM.toLocaleString()}m max</span>
          <span>${trek.costUSD.min}-${trek.costUSD.max}</span>
        </div>
        <div className="mb-4 rounded-xl border border-emerald-100 bg-emerald-50 p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold uppercase tracking-wide text-emerald-700">Readiness score</span>
            <span className="font-extrabold text-emerald-900">{Math.max(35, readiness)}/100</span>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] text-slate-600">
            <span>{guide}</span>
            <span>{trek.permitRequired.length} permit{trek.permitRequired.length === 1 ? "" : "s"}</span>
            <span>{trek.fitnessRequired} fitness</span>
            <span>${Math.round(trek.costUSD.min / trek.durationDays.max)}-${Math.round(trek.costUSD.max / trek.durationDays.min)}/day</span>
          </div>
          <div className="mt-3 space-y-1.5 text-[11px] leading-relaxed text-emerald-900">
            <p><strong>Altitude:</strong> {altitudeRisk}. {trek.maxAltitudeM >= 5000 ? "Add acclimatization and watch AMS symptoms." : "Keep a steady ascent and hydrate."}</p>
            <p><strong>Permit/rules:</strong> {permitRule}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1 mb-4">
          {trek.bestSeasons.map((s) => (
            <span key={s} className="text-xs bg-slate-50 text-slate-500 px-1.5 py-0.5 rounded">
              {s}
            </span>
          ))}
        </div>
        <div className="flex gap-2">
          <Link href={`/trek/${trek.id}`} className="flex-1">
            <Button
              size="sm"
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs h-8"
              onClick={() => posthog.capture("nepal_readiness_viewed", {
                trek_id: trek.id,
                trek_name: trek.name,
                readiness_score: Math.max(35, readiness),
                max_altitude_m: trek.maxAltitudeM,
                permits: trek.permitRequired.length,
                guide,
              })}
            >
              View Trek
            </Button>
          </Link>
          <BookGuideButton trek={trek} />
        </div>
      </div>
    </div>
  );
}

// ─── Book a Guide CTA + Inquiry Modal ─────────────────────────
function BookGuideButton({ trek }: { trek: Trek }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        size="sm"
        variant="outline"
        className="text-xs h-8 border-emerald-200 text-emerald-700 hover:bg-emerald-50"
        onClick={() => setOpen(true)}
      >
        Book Guide
      </Button>
      {open && <InquiryModal trek={trek} onClose={() => setOpen(false)} />}
    </>
  );
}

function InquiryModal({ trek, onClose }: { trek: Trek; onClose: () => void }) {
  const [form, setForm] = useState({
    name: "",
    email: "",
    travelers: 1,
    preferredDates: "",
    budgetUSD: trek.costUSD.min,
    message: "",
  });
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("loading");

    try {
      const res = await fetch("/api/trek/inquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          trekId: trek.id,
          ...form,
          source: "website",
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to submit");
      }

      setStatus("success");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Something went wrong");
      setStatus("error");
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <div
        className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-emerald-600 text-xs font-bold uppercase tracking-widest">Book a Local Guide</p>
              <h3 className="text-lg font-bold text-slate-900">{trek.name}</h3>
            </div>
            <button onClick={onClose} className="text-slate-400 hover:text-slate-600 transition-colors">
              <X className="h-5 w-5" />
            </button>
          </div>

          {status === "success" ? (
            <div className="text-center py-8">
              <CheckCircle2 className="h-12 w-12 text-emerald-500 mx-auto mb-4" />
              <h4 className="text-lg font-bold text-slate-900 mb-2">Inquiry Sent!</h4>
              <p className="text-sm text-slate-500 mb-6">A certified local guide will contact you within 24 hours with a personalized quote for {trek.name}.</p>
              <Button onClick={onClose} className="bg-emerald-600 hover:bg-emerald-700 text-white">
                Done
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Trust signals */}
              <div className="bg-emerald-50 rounded-xl p-3 text-xs text-emerald-700 space-y-1">
                <p className="font-semibold">Why book through us?</p>
                <ul className="space-y-0.5">
                  <li>✓ Verified local guides with 5+ years experience</li>
                  <li>✓ Free cancellation up to 30 days before</li>
                  <li>✓ No upfront payment — pay the guide directly</li>
                </ul>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Full Name *</label>
                <input
                  required
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                  placeholder="Your name"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Email *</label>
                <input
                  required
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                  placeholder="you@email.com"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Travelers</label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={form.travelers}
                    onChange={(e) => setForm({ ...form, travelers: parseInt(e.target.value) || 1 })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Budget (USD)</label>
                  <input
                    type="number"
                    min={100}
                    value={form.budgetUSD}
                    onChange={(e) => setForm({ ...form, budgetUSD: parseInt(e.target.value) || 0 })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Preferred Dates</label>
                <input
                  type="text"
                  value={form.preferredDates}
                  onChange={(e) => setForm({ ...form, preferredDates: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                  placeholder="e.g. October 2026, flexible"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Message (optional)</label>
                <textarea
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  rows={3}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none resize-none"
                  placeholder="Any special requirements, questions, or preferences..."
                />
              </div>

              {status === "error" && (
                <p className="text-red-600 text-xs bg-red-50 p-2 rounded-lg">{errorMsg}</p>
              )}

              <Button
                type="submit"
                disabled={status === "loading"}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold gap-2"
              >
                {status === "loading" ? (
                  <><Loader2 className="h-4 w-4 animate-spin" /> Sending...</>
                ) : (
                  <><Send className="h-4 w-4" /> Send Inquiry</>
                )}
              </Button>

              <p className="text-xs text-slate-400 text-center">
                We&apos;ll connect you with a verified local guide. No spam, ever.
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────
export default function NepalPage() {
  const season = getCurrentSeasonInfo();

  return (
    <div className="min-h-screen bg-white">

      {/* Hero */}
      <div className="relative h-[70vh] min-h-[500px] flex items-end">
        <Image
          src="https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=1600&q=80&fit=crop"
          alt="Nepal Himalayas"
          fill
          className="object-cover"
          priority
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
        <div className="relative z-10 mx-auto max-w-4xl px-4 pb-12 w-full">
          <Badge className="mb-4 bg-emerald-500 text-white border-0">Nepal Trek Confidence Planner</Badge>
          <h1 className="text-4xl md:text-6xl font-extrabold text-white leading-tight drop-shadow-lg">
            Nepal trips you can<br />actually take
          </h1>
          <p className="mt-4 text-white/80 text-lg max-w-xl">
            Match your days, budget, fitness, season, and altitude comfort to the right trek before you commit.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a href="#quiz">
              <Button size="lg" className="bg-emerald-500 hover:bg-emerald-600 text-white font-semibold gap-2">
                Check Trek Readiness Free <ArrowRight className="h-4 w-4" />
              </Button>
            </a>
            <Link href="/trek">
              <Button size="lg" variant="outline" className="border-white/40 text-white hover:bg-white/10 bg-transparent">
                Compare All Treks
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Seasonal banner */}
      <div className={`py-3 px-4 text-center text-sm font-medium ${season.best ? "bg-emerald-600 text-white" : "bg-amber-500 text-white"}`}>
        {season.emoji} <strong>Right now in Nepal — {season.season}:</strong> {season.tip}
      </div>

      {/* Stats */}
      <section className="py-14 bg-slate-50">
        <div className="mx-auto max-w-4xl px-4 grid grid-cols-2 md:grid-cols-4 gap-6">
          {STATS.map((s) => (
            <div key={s.label} className="text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100">
                <s.icon className="h-5 w-5 text-emerald-600" />
              </div>
              <p className="text-2xl font-bold text-slate-900">{s.value}</p>
              <p className="text-xs text-slate-500 mt-1">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Trek Matcher Quiz + Best Time side by side */}
      <section id="quiz" className="py-16">
        <div className="mx-auto max-w-5xl px-4 grid md:grid-cols-2 gap-8 items-start">

          {/* Quiz */}
          <div className="rounded-2xl bg-gradient-to-br from-slate-900 to-emerald-900 p-8">
            <p className="text-emerald-400 text-xs font-bold uppercase tracking-widest mb-1">Trek Matcher</p>
            <h2 className="text-xl font-bold text-white mb-6">Which Nepal trek is realistic for you?</h2>
            <TrekQuiz />
          </div>

          {/* Best time */}
          <div>
            <p className="text-emerald-600 text-xs font-bold uppercase tracking-widest mb-1">Best Time to Visit</p>
            <h2 className="text-xl font-bold text-slate-900 mb-6">Season confidence by month</h2>
            <div className="grid grid-cols-6 gap-2">
              {MONTHS.map(({ m, q }) => (
                <div key={m} className="text-center">
                  <div className={`h-16 rounded-lg mb-1 flex items-end justify-center pb-1 ${
                    q === 5 ? "bg-emerald-500" :
                    q === 4 ? "bg-emerald-300" :
                    q === 3 ? "bg-amber-300" :
                    q === 2 ? "bg-slate-200" : "bg-slate-100"
                  }`} style={{ height: `${q * 14 + 20}px` }} />
                  <p className="text-xs text-slate-500">{m}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-3 text-xs">
              <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-emerald-500 inline-block" />Best</span>
              <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-emerald-300 inline-block" />Good</span>
              <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-amber-300 inline-block" />Fair</span>
              <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-slate-200 inline-block" />Off-season</span>
            </div>
            <div className="mt-8 space-y-3">
              {[
                { season: "🌸 Spring (Mar-May)", tip: "Best for EBC & Annapurna. Rhododendrons in bloom." },
                { season: "🍂 Fall (Sep-Nov)", tip: "Clearest skies of the year. Most popular season." },
                { season: "❄️ Winter (Dec-Feb)", tip: "Cold at altitude. Kathmandu & Pokhara still great." },
                { season: "🌧️ Monsoon (Jun-Aug)", tip: "Lush green. Upper Mustang stays dry — hidden gem." },
              ].map((s) => (
                <div key={s.season} className="flex gap-3 text-sm">
                  <span className="font-semibold text-slate-800 w-44 shrink-0">{s.season}</span>
                  <span className="text-slate-500">{s.tip}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Trek Directory */}
      <section id="treks" className="py-16 bg-slate-50">
        <div className="mx-auto max-w-5xl px-4">
          <div className="text-center mb-10">
            <p className="text-emerald-600 text-xs font-bold uppercase tracking-widest mb-1">All Treks</p>
            <h2 className="text-2xl font-bold text-slate-900 mb-2">Himalayan Trek Reality Checks</h2>
            <p className="text-slate-500 max-w-xl mx-auto">15 curated treks from beginner-friendly Poon Hill to the extreme Three Passes circuit. Compare difficulty, altitude, cost, and season before you choose.</p>
          </div>
          <TrekDirectory />
        </div>
      </section>

      {/* Why Nepal */}
      <section className="py-16">
        <div className="mx-auto max-w-4xl px-4">
          <h2 className="text-2xl font-bold text-slate-900 mb-8 text-center">Why Nepal is unlike anywhere else</h2>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              { emoji: "🏔️", title: "The Himalayas", body: "8 of the world's 14 peaks above 8000m including Everest (8849m), Kangchenjunga, Lhotse, and Makalu. Nowhere else on Earth comes close." },
              { emoji: "🕌", title: "Living Culture", body: "Kathmandu valley holds 7 UNESCO World Heritage sites. Buddhist monasteries, Hindu temples, and Newari architecture have been unchanged for centuries." },
              { emoji: "🦏", title: "Wildlife & Jungle", body: "Chitwan National Park is home to one-horned rhinos, Bengal tigers, and 600+ bird species. A completely different Nepal most tourists miss." },
              { emoji: "🏡", title: "Teahouse Culture", body: "Nepal invented the trekking teahouse — warm meals, local families, and community lodging at every trail stop. The most authentic travel experience in Asia." },
              { emoji: "💰", title: "Incredible Value", body: "Dal bhat refills for $4. Teahouse beds for $8. Full EBC trek under $1500 all-in. Nepal gives more per dollar than anywhere in the Himalayas." },
              { emoji: "🛡️", title: "Safety & Support", body: "Well-marked trails, teahouse networks, helicopter rescue services, and a culture of trekker safety. Nepal is far safer than its reputation suggests." },
            ].map((c) => (
              <div key={c.title} className="bg-white rounded-2xl p-6 border border-slate-100">
                <p className="text-3xl mb-3">{c.emoji}</p>
                <h3 className="font-bold text-slate-900 mb-2">{c.title}</h3>
                <p className="text-sm text-slate-500 leading-relaxed">{c.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Book a Guide CTA Banner */}
      <section className="py-16 bg-gradient-to-r from-emerald-50 to-sky-50">
        <div className="mx-auto max-w-4xl px-4 text-center">
          <p className="text-emerald-600 text-xs font-bold uppercase tracking-widest mb-2">Local Expertise</p>
          <h2 className="text-2xl font-bold text-slate-900 mb-4">Want a local guide for your trek?</h2>
          <p className="text-slate-500 mb-8 max-w-lg mx-auto">
            We connect you directly with verified Nepali trek guides — no middlemen, no upfront payment. Just experienced locals who know every trail.
          </p>
          <div className="grid sm:grid-cols-3 gap-4 max-w-2xl mx-auto mb-8">
            {[
              { icon: "🏔️", title: "5+ Years Experience", desc: "All guides are certified with years of high-altitude trekking" },
              { icon: "💬", title: "24hr Response", desc: "Get a personalized quote within 24 hours of inquiry" },
              { icon: "💰", title: "Pay Direct", desc: "No agency markup — pay your guide directly on arrival" },
            ].map((t) => (
              <div key={t.title} className="bg-white rounded-xl p-4 border border-slate-100">
                <p className="text-2xl mb-2">{t.icon}</p>
                <h4 className="font-semibold text-slate-900 text-sm mb-1">{t.title}</h4>
                <p className="text-xs text-slate-500">{t.desc}</p>
              </div>
            ))}
          </div>
          <a href="#treks">
            <Button size="lg" className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold gap-2">
              Browse Treks & Book a Guide <ArrowRight className="h-4 w-4" />
            </Button>
          </a>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-16 bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-900 text-center">
        <div className="mx-auto max-w-2xl px-4">
          <h2 className="text-3xl font-bold text-white mb-4">Ready to choose the right Nepal route?</h2>
          <p className="text-slate-300 mb-8">SnapTrip matches your days, budget, fitness, season, altitude comfort, permit needs, and teahouse costs before building the itinerary.</p>
          <Link href="/trek">
            <Button size="lg" className="bg-emerald-500 hover:bg-emerald-600 text-white font-semibold gap-2 text-base px-8">
              Check Trek Readiness Free <ArrowRight className="h-5 w-5" />
            </Button>
          </Link>
          <p className="mt-4 text-slate-400 text-xs">No signup required · Takes 30 seconds</p>
        </div>
      </section>

    </div>
  );
}
