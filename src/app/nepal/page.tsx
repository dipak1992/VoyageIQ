"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, Mountain, Calendar, Shield, MapPin } from "lucide-react";

// ─── Trek Matcher Data ────────────────────────────────────────
const QUIZ_STEPS = [
  {
    question: "How many days do you have for Nepal?",
    options: ["5–7 days", "8–14 days", "15+ days"],
  },
  {
    question: "What's your fitness level?",
    options: ["Casual walker", "Regularly active", "Serious athlete"],
  },
  {
    question: "What excites you most?",
    options: ["Mountain views", "Culture & temples", "Wildlife & jungle"],
  },
];

const TREK_RESULTS: Record<string, { name: string; desc: string; slug: string; image: string }> = {
  "0-0-0": { name: "Pokhara + Chitwan", desc: "Perfect lakeside mountains + jungle safari. No altitude stress, maximum Nepal variety.", slug: "pokhara-chitwan", image: "1539020140153-e479b8c22e70" },
  "0-0-1": { name: "Kathmandu Valley", desc: "7 UNESCO sites, ancient temples, vibrant culture — Nepal's soul in 5–7 days.", slug: "kathmandu", image: "1544735716-392fe2489ffa" },
  "0-0-2": { name: "Pokhara + Chitwan", desc: "Rhinos, elephants, and Annapurna views — the ultimate short Nepal mix.", slug: "pokhara-chitwan", image: "1539020140153-e479b8c22e70" },
  "1-0-0": { name: "Langtang Valley", desc: "Nepal's most accessible high-altitude trek. 7 hours from Kathmandu, stunning and crowd-free.", slug: "langtang", image: "1526392060635-9d6019884377" },
  "1-0-1": { name: "Langtang Valley", desc: "Tamang culture, yak cheese factories, and Himalayan views without the EBC crowds.", slug: "langtang", image: "1526392060635-9d6019884377" },
  "1-0-2": { name: "Pokhara + Chitwan", desc: "Phewa Lake, Sarangkot sunrise, and a full jungle safari — Nepal's greatest hits.", slug: "pokhara-chitwan", image: "1539020140153-e479b8c22e70" },
  "1-1-0": { name: "Everest Base Camp", desc: "The world's most iconic trek. Follow mountaineers' footsteps to 5364m in 12–14 days.", slug: "ebc", image: "1464822759023-fed622ff2c3b" },
  "1-1-1": { name: "Annapurna Circuit", desc: "Complete Himalayan experience — jungle to desert, crossing the 5416m Thorong La Pass.", slug: "annapurna-circuit", image: "1501785888041-af3ef285b470" },
  "1-1-2": { name: "Langtang Valley", desc: "Close Himalayan scenery with Tamang culture and cosy teahouses.", slug: "langtang", image: "1526392060635-9d6019884377" },
  "2-1-0": { name: "Annapurna Circuit", desc: "The most diverse long trek in Nepal — 18–21 days of everything the Himalayas offer.", slug: "annapurna-circuit", image: "1501785888041-af3ef285b470" },
  "2-1-1": { name: "Upper Mustang", desc: "Ancient Kingdom of Lo — Tibetan plateau, medieval monasteries, and a culture unchanged for centuries.", slug: "upper-mustang", image: "1464822759023-fed622ff2c3b" },
  "2-2-0": { name: "Everest Base Camp", desc: "Enough time to do EBC properly with acclimatization days and a rest buffer.", slug: "ebc", image: "1464822759023-fed622ff2c3b" },
};

function getTrekResult(answers: number[]) {
  const key = answers.join("-");
  return TREK_RESULTS[key] ?? TREK_RESULTS["1-1-0"]; // EBC as default
}

// ─── Season helper ────────────────────────────────────────────
function getCurrentSeasonInfo() {
  const m = new Date().getMonth(); // 0-indexed
  if (m >= 2 && m <= 4) return { season: "Spring", emoji: "🌸", best: true, tip: "Best season — clear skies, rhododendrons in bloom. Book teahouses now." };
  if (m >= 5 && m <= 7) return { season: "Monsoon", emoji: "🌧️", best: false, tip: "Rainy season — lush green but trails muddy. Pokhara & Chitwan still great." };
  if (m >= 8 && m <= 10) return { season: "Fall", emoji: "🍂", best: true, tip: "Best season — crystal clear views, ideal for EBC and Annapurna." };
  return { season: "Winter", emoji: "❄️", best: false, tip: "Cold at altitude — but Kathmandu, Pokhara & Chitwan are warm and crowd-free." };
}

const STATS = [
  { icon: Mountain, value: "8", label: "of 14 highest peaks on Earth" },
  { icon: MapPin, value: "8,849m", label: "Everest — world's highest summit" },
  { icon: Calendar, value: "5 treks", label: "matched to your days & fitness" },
  { icon: Shield, value: "Safety first", label: "altitude warnings built-in" },
];

const MONTHS = [
  { m: "Jan", q: 1 }, { m: "Feb", q: 2 }, { m: "Mar", q: 4 }, { m: "Apr", q: 5 },
  { m: "May", q: 4 }, { m: "Jun", q: 2 }, { m: "Jul", q: 1 }, { m: "Aug", q: 1 },
  { m: "Sep", q: 3 }, { m: "Oct", q: 5 }, { m: "Nov", q: 4 }, { m: "Dec", q: 2 },
];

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
        <Link href="/plan/Nepal">
          <Button className="bg-emerald-500 hover:bg-emerald-600 text-white font-semibold gap-2 w-full">
            Plan This Trek Free <ArrowRight className="h-4 w-4" />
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
          <Badge className="mb-4 bg-emerald-500 text-white border-0">Nepal Expert</Badge>
          <h1 className="text-4xl md:text-6xl font-extrabold text-white leading-tight drop-shadow-lg">
            Nepal: Roof of<br />the World
          </h1>
          <p className="mt-4 text-white/80 text-lg max-w-xl">
            Home to 8 of the world&apos;s 14 highest peaks. Ancient temples, jungle safaris, and teahouse trails through the Himalayas.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/plan/Nepal">
              <Button size="lg" className="bg-emerald-500 hover:bg-emerald-600 text-white font-semibold gap-2">
                Plan My Nepal Trip Free <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <a href="#quiz">
              <Button size="lg" variant="outline" className="border-white/40 text-white hover:bg-white/10 bg-transparent">
                Find My Trek
              </Button>
            </a>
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
            <h2 className="text-xl font-bold text-white mb-6">Which Nepal trek is right for you?</h2>
            <TrekQuiz />
          </div>

          {/* Best time */}
          <div>
            <p className="text-emerald-600 text-xs font-bold uppercase tracking-widest mb-1">Best Time to Visit</p>
            <h2 className="text-xl font-bold text-slate-900 mb-6">When to plan your Nepal trek</h2>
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
                { season: "🌸 Spring (Mar–May)", tip: "Best for EBC & Annapurna. Rhododendrons in bloom." },
                { season: "🍂 Fall (Sep–Nov)", tip: "Clearest skies of the year. Most popular season." },
                { season: "❄️ Winter (Dec–Feb)", tip: "Cold at altitude. Kathmandu & Pokhara still great." },
                { season: "🌧️ Monsoon (Jun–Aug)", tip: "Lush green. Upper Mustang stays dry — hidden gem." },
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

      {/* Why Nepal */}
      <section className="py-16 bg-slate-50">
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

      {/* Hidden Gems */}
      <section className="py-16">
        <div className="mx-auto max-w-4xl px-4">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-xs font-bold uppercase tracking-widest text-emerald-600">Off the Beaten Path</span>
          </div>
          <h2 className="text-2xl font-bold text-slate-900 mb-2">Nepal Hidden Gems</h2>
          <p className="text-slate-500 mb-8 max-w-xl">Beyond Everest and Annapurna — these treks see a fraction of the crowds but deliver equal or greater rewards.</p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { title: "Tsum Valley", tag: "Restricted zone", desc: "Sacred Himalayan valley on the Tibet border — Buddhist culture unchanged for centuries. Almost no Western coverage online.", slug: "nepal-tsum-valley-trek-guide", days: "14–16 days" },
              { title: "Rara Lake", tag: "Most remote", desc: "Nepal's largest and deepest lake hidden in the far northwest. Pristine wilderness, almost zero tourists.", slug: "nepal-rara-lake-trek-guide", days: "12–14 days" },
              { title: "Kanchenjunga BC", tag: "3rd highest peak", desc: "Base camp of the world's 3rd highest mountain. Remote, raw, and completely uncrowded.", slug: "nepal-kanchenjunga-base-camp-guide", days: "18–21 days" },
              { title: "Manaslu Circuit", tag: "Growing favourite", desc: "A complete Himalayan circuit around the 8th highest peak. Less crowded than Annapurna, equally stunning.", slug: "nepal-manaslu-circuit-guide", days: "14–16 days" },
              { title: "Dolpo Circuit", tag: "Most remote trek", desc: "The most isolated trek in Nepal — Tibetan plateau culture, crystal mountains, and true wilderness.", slug: "nepal-dolpo-circuit-guide", days: "21–28 days" },
            ].map((g) => (
              <Link key={g.slug} href={`/blog/${g.slug}`}>
                <div className="group rounded-2xl border border-slate-200 bg-white p-5 hover:border-emerald-300 hover:shadow-md transition-all h-full">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">{g.tag}</span>
                    <span className="text-xs text-slate-400">{g.days}</span>
                  </div>
                  <h3 className="font-bold text-slate-900 group-hover:text-emerald-700 transition-colors mb-2">{g.title}</h3>
                  <p className="text-sm text-slate-500 leading-relaxed">{g.desc}</p>
                  <p className="mt-3 text-xs text-emerald-600 font-medium">Read guide →</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-16 bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-900 text-center">
        <div className="mx-auto max-w-2xl px-4">
          <h2 className="text-3xl font-bold text-white mb-4">Ready to plan your Nepal adventure?</h2>
          <p className="text-slate-300 mb-8">SnapTrip matches your days, budget, and fitness to the right trek — real altitude data, permit costs, and teahouse itineraries included.</p>
          <Link href="/plan/Nepal">
            <Button size="lg" className="bg-emerald-500 hover:bg-emerald-600 text-white font-semibold gap-2 text-base px-8">
              Plan My Nepal Trek Free <ArrowRight className="h-5 w-5" />
            </Button>
          </Link>
          <p className="mt-4 text-slate-400 text-xs">No signup required · Takes 30 seconds</p>
        </div>
      </section>

    </div>
  );
}
