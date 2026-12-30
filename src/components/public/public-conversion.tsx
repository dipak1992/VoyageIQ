import { PlanningLink } from "@/components/public/planning-link";
import Link from "next/link";
import { ArrowRight, Camera, CheckCircle2, CreditCard, Lock, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

type PublicConversionStripProps = {
  title?: string;
  description?: string;
  primaryHref?: string;
  primaryLabel?: string;
  secondaryHref?: string;
  secondaryLabel?: string;
  variant?: "light" | "blue" | "dark" | "emerald";
};

const variantClass = {
  light: "border-slate-200 bg-white text-slate-950",
  blue: "border-blue-200 bg-blue-50 text-slate-950",
  dark: "border-slate-800 bg-slate-950 text-white",
  emerald: "border-emerald-200 bg-emerald-50 text-slate-950",
};

export function PublicConversionStrip({
  title = "Turn this inspiration into a real trip",
  description = "SnapTrip checks cost, ease, season, hidden-cost risk, and fit before building the plan.",
  primaryHref = "/snap-trip",
  primaryLabel = "Preview SnapTrip Free",
  secondaryHref = "/dashboard",
  secondaryLabel = "Plan by preferences",
  variant = "light",
}: PublicConversionStripProps) {
  const dark = variant === "dark";

  return (
    <section className={`rounded-2xl border p-5 shadow-sm sm:p-6 ${variantClass[variant]}`}>
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-2xl">
          <div className={`mb-3 inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${
            dark ? "bg-white/10 text-white/80" : "bg-blue-50 text-blue-700"
          }`}>
            <Sparkles className="h-3.5 w-3.5" />
            First trip free
          </div>
          <h2 className={`text-2xl font-extrabold tracking-tight ${dark ? "text-white" : "text-slate-950"}`}>
            {title}
          </h2>
          <p className={`mt-2 text-[15px] leading-relaxed ${dark ? "text-white/70" : "text-slate-600"}`}>
            {description}
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row lg:shrink-0">
          <PlanningLink href={primaryHref}>
            <Button className="h-11 w-full bg-blue-600 px-5 font-bold hover:bg-blue-700 sm:w-auto">
              <Camera className="mr-2 h-4 w-4" />
              {primaryLabel}
            </Button>
          </PlanningLink>
          <Link href={secondaryHref}>
            <Button variant="outline" className={`h-11 w-full px-5 font-bold sm:w-auto ${dark ? "border-white/20 bg-white/10 text-white hover:bg-white/15" : "bg-white"}`}>
              {secondaryLabel}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </Link>
        </div>
      </div>
    </section>
  );
}

export function PublicTrustBar() {
  return (
    <div className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-3">
      {[
        { icon: CheckCircle2, title: "No credit card required", text: "Preview without signup. Free account includes 1 full trip/month." },
        { icon: Lock, title: "Private by default", text: "You choose what to save or share." },
        { icon: CreditCard, title: "Secure checkout", text: "Paid plans use Stripe billing." },
      ].map(({ icon: Icon, title, text }) => (
        <div key={title} className="rounded-xl bg-white px-4 py-3">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Icon className="h-4 w-4 text-blue-700" />
            {title}
          </div>
          <p className="mt-1 text-[13px] leading-relaxed text-slate-500">{text}</p>
        </div>
      ))}
    </div>
  );
}

export function JourneySteps() {
  return (
    <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
      {[
        ["1", "Upload or choose", "Start from a photo, a country, or your travel preferences."],
        ["2", "SnapTrip checks reality", "Review cost estimates, seasonal suggestions and tradeoffs."],
        ["3", "Improve or save", "Save or share the plan. Pro includes rewrites and partner access."],
      ].map(([step, title, text]) => (
        <div key={step} className="flex gap-3 rounded-xl bg-slate-50 p-4">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-600 text-sm font-extrabold text-white">
            {step}
          </div>
          <div>
            <p className="font-bold text-slate-950">{title}</p>
            <p className="mt-1 text-[13px] leading-relaxed text-slate-500">{text}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
