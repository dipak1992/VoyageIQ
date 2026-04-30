"use client";

import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import {
  Sparkles,
  Camera,
  Shield,
  Globe,
  Zap,
  Star,
} from "lucide-react";

// ─── Social Icons (inline SVGs for smaller bundle) ────────────────
function IconX({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function IconInstagram({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z" />
    </svg>
  );
}

function IconTikTok({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.88 2.89 2.89 0 01-2.88-2.88 2.89 2.89 0 012.88-2.88c.28 0 .56.04.82.11V9.4a6.33 6.33 0 00-.82-.05A6.34 6.34 0 003.15 15.7a6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.34-6.34V9.42a8.16 8.16 0 004.76 1.52v-3.4a4.85 4.85 0 01-1-.85z" />
    </svg>
  );
}

function IconYouTube({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M23.498 6.186a3.016 3.016 0 00-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 00.502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 002.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 002.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
    </svg>
  );
}

// ─── Footer Component ─────────────────────────────────────────────
export function Footer() {
  return (
    <footer className="border-t border-slate-100 bg-gradient-to-b from-slate-50/80 to-white">
      {/* ── CTA Block ── */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-16 pb-12">
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-violet-600 via-purple-600 to-pink-600 p-8 sm:p-10 text-center shadow-xl shadow-violet-500/10">
          {/* Decorative elements */}
          <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4wMyI+PHBhdGggZD0iTTM2IDM0djItSDJ2LTJoMzR6bTAtMzBWMkgydjJoMzR6Ii8+PC9nPjwvZz48L3N2Zz4=')] opacity-50" />
          <div className="relative">
            <h3 className="text-2xl sm:text-3xl font-bold text-white mb-3">
              Ready to plan your next adventure?
            </h3>
            <p className="text-white/80 text-sm sm:text-base mb-6 max-w-lg mx-auto">
              Join thousands of travelers using AI to create perfect itineraries in seconds.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link href="/auth/signup">
                <Button
                  size="lg"
                  className="h-11 px-6 rounded-xl bg-white text-violet-700 font-bold text-[15px] hover:bg-white/90 shadow-lg hover:shadow-xl hover:-translate-y-[1px] transition-all duration-200"
                >
                  <Sparkles className="h-4 w-4 mr-2" />
                  Start Planning — Free
                </Button>
              </Link>
              <Link href="/snap-trip">
                <Button
                  variant="ghost"
                  size="lg"
                  className="h-11 px-6 rounded-xl text-white/90 font-semibold text-[15px] border border-white/20 hover:bg-white/10 hover:text-white transition-all duration-200"
                >
                  <Camera className="h-4 w-4 mr-2" />
                  Try Snap Trip
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* ── Main Grid ── */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 pb-12">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-5">
          {/* Column 1: Brand */}
          <div className="lg:col-span-1">
            <Logo size="sm" />
            <p className="mt-3 text-[13px] text-slate-500 leading-relaxed max-w-[240px]">
              AI-powered travel planning that actually works. Personalized itineraries, budgets, and local tips in seconds.
            </p>
            {/* Social icons */}
            <div className="mt-5 flex items-center gap-3">
              <a
                href="https://x.com/snaptripai"
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-700 transition-colors"
                aria-label="X (Twitter)"
              >
                <IconX className="h-3.5 w-3.5" />
              </a>
              <a
                href="https://instagram.com/snaptripai"
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-700 transition-colors"
                aria-label="Instagram"
              >
                <IconInstagram className="h-3.5 w-3.5" />
              </a>
              <a
                href="https://tiktok.com/@snaptripai"
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-700 transition-colors"
                aria-label="TikTok"
              >
                <IconTikTok className="h-3.5 w-3.5" />
              </a>
              <a
                href="https://youtube.com/@snaptripai"
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-700 transition-colors"
                aria-label="YouTube"
              >
                <IconYouTube className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          {/* Column 2: Product */}
          <div>
            <h4 className="mb-4 text-[12px] font-bold uppercase tracking-[0.08em] text-slate-500">
              Product
            </h4>
            <ul className="space-y-2.5">
              <li>
                <Link href="/dashboard" className="text-[13px] text-slate-600 hover:text-slate-900 transition-colors">
                  Plan a Trip
                </Link>
              </li>
              <li>
                <Link href="/snap-trip" className="text-[13px] text-slate-600 hover:text-slate-900 transition-colors">
                  Snap Trip
                </Link>
              </li>
              <li>
                <Link href="/chat?prompt=What%20should%20I%20check%20before%20I%20book%20this%20trip%3F" className="text-[13px] text-slate-600 hover:text-slate-900 transition-colors">
                  Maya Trip Help
                </Link>
              </li>
              <li>
                <Link href="/pricing" className="text-[13px] text-slate-600 hover:text-slate-900 transition-colors">
                  Pricing
                </Link>
              </li>
              <li>
                <Link href="/trips" className="text-[13px] text-slate-600 hover:text-slate-900 transition-colors">
                  My Trips
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Explore */}
          <div>
            <h4 className="mb-4 text-[12px] font-bold uppercase tracking-[0.08em] text-slate-500">
              Explore
            </h4>
            <ul className="space-y-2.5">
              <li>
                <Link href="/plan/Nepal" className="text-[13px] text-slate-600 hover:text-slate-900 transition-colors">
                  Nepal Planner
                </Link>
              </li>
              <li>
                <Link href="/plan/Japan" className="text-[13px] text-slate-600 hover:text-slate-900 transition-colors">
                  Japan Guide
                </Link>
              </li>
              <li>
                <Link href="/plan/Indonesia" className="text-[13px] text-slate-600 hover:text-slate-900 transition-colors">
                  Bali & Indonesia
                </Link>
              </li>
              <li>
                <Link href="/nepal" className="text-[13px] text-slate-600 hover:text-slate-900 transition-colors">
                  Himalayan Treks
                </Link>
              </li>
              <li>
                <Link href="/explore" className="text-[13px] text-slate-600 hover:text-slate-900 transition-colors">
                  All Destinations →
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Company */}
          <div>
            <h4 className="mb-4 text-[12px] font-bold uppercase tracking-[0.08em] text-slate-500">
              Company
            </h4>
            <ul className="space-y-2.5">
              <li>
                <Link href="/about" className="text-[13px] text-slate-600 hover:text-slate-900 transition-colors">
                  About Us
                </Link>
              </li>
              <li>
                <Link href="/blog" className="text-[13px] text-slate-600 hover:text-slate-900 transition-colors">
                  Blog
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="text-[13px] text-slate-600 hover:text-slate-900 transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="text-[13px] text-slate-600 hover:text-slate-900 transition-colors">
                  Terms of Service
                </Link>
              </li>
              <li>
                <a href="mailto:hello@snaptripai.com" className="text-[13px] text-slate-600 hover:text-slate-900 transition-colors">
                  Contact
                </a>
              </li>
            </ul>
          </div>

          {/* Column 5: Newsletter */}
          <div>
            <h4 className="mb-4 text-[12px] font-bold uppercase tracking-[0.08em] text-slate-500">
              Stay Inspired
            </h4>
            <p className="text-[13px] text-slate-500 mb-3 leading-relaxed">
              Weekly AI travel tips and destination inspiration.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                // Newsletter signup — can integrate with email service later
              }}
              className="flex gap-2"
            >
              <input
                type="email"
                placeholder="your@email.com"
                className="flex-1 min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px] text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20 focus:border-violet-300 transition-all"
              />
              <button
                type="submit"
                className="shrink-0 rounded-lg bg-slate-900 px-3 py-2 text-[12px] font-semibold text-white hover:bg-slate-800 transition-colors"
              >
                Join
              </button>
            </form>
            <p className="mt-2 text-[11px] text-slate-400">
              Join 2,400+ travelers. No spam, ever.
            </p>
          </div>
        </div>
      </div>

      {/* ── Trust Bar ── */}
      <div className="border-t border-slate-100">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-6">
          <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6 text-[12px] sm:text-[13px] text-slate-400">
            <span className="flex items-center gap-1.5">
              <Shield className="h-3.5 w-3.5 text-emerald-500" />
              Secure & Private
            </span>
            <span className="hidden sm:inline text-slate-200">·</span>
            <span className="flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5 text-blue-500" />
              Realistic Trip Checks
            </span>
            <span className="hidden sm:inline text-slate-200">·</span>
            <span className="flex items-center gap-1.5">
              <Zap className="h-3.5 w-3.5 text-amber-500" />
              12,800+ Trips Planned
            </span>
            <span className="hidden sm:inline text-slate-200">·</span>
            <span className="flex items-center gap-1.5">
              <Star className="h-3.5 w-3.5 text-yellow-500" />
              4.8/5 Rating
            </span>
          </div>
        </div>
      </div>

      {/* ── Copyright ── */}
      <div className="border-t border-slate-100">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-5">
          <div className="flex flex-col items-center gap-2 sm:flex-row sm:justify-between">
            <p className="text-[12px] text-slate-400">
              &copy; {new Date().getFullYear()} SnapTrip AI. All rights reserved.
            </p>
            <p className="text-[12px] text-slate-400">
              Powered by Claude AI · Payments secured by Stripe
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
