"use client";

import { Lock, ArrowRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";

interface UpgradeGateProps {
  /** Whether the user has paid access */
  isPremium: boolean;
  /** Feature name shown in the CTA */
  feature?: string;
  /** Custom title */
  title?: string;
  /** Custom description */
  description?: string;
  /** The gated content — always rendered, blurred for free users */
  children: React.ReactNode;
}

/**
 * Wraps content with a blur overlay + upgrade CTA for free users.
 * The content is VISIBLE but not interactive — users see what they're missing.
 */
export function UpgradeGate({
  isPremium,
  feature = "this feature",
  title,
  description,
  children,
}: UpgradeGateProps) {
  if (isPremium) return <>{children}</>;

  return (
    <div className="relative rounded-2xl overflow-hidden">
      {/* Blurred content — visible but not interactive */}
      <div className="pointer-events-none select-none" aria-hidden="true">
        <div className="blur-[3px] opacity-60">
          {children}
        </div>
      </div>

      {/* Overlay CTA */}
      <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-t from-white/90 via-white/70 to-white/50 backdrop-blur-[1px]">
        <div className="mx-4 max-w-sm rounded-2xl border border-violet-200 bg-white p-6 text-center shadow-2xl">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-violet-100 to-pink-100">
            <Lock className="h-5 w-5 text-violet-600" />
          </div>
          <h4 className="font-bold text-slate-900 text-base">
            {title || `Unlock ${feature}`}
          </h4>
          <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">
            {description || `Upgrade to Pro to ${feature}. Compare tradeoffs, improve the plan, and reduce budget or logistics surprises.`}
          </p>
          <Link href={`/pricing?checkout=pro_monthly&feature=${encodeURIComponent(feature)}`} className="block mt-4">
            <Button
              size="sm"
              className="w-full bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-700 hover:to-pink-700 text-white font-semibold"
            >
              <Sparkles className="mr-1.5 h-3.5 w-3.5" />
              Upgrade to Pro
              <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
            </Button>
          </Link>
          <p className="text-[11px] text-slate-400 mt-2">Compare mode + smart rewrites + export</p>
        </div>
      </div>
    </div>
  );
}
