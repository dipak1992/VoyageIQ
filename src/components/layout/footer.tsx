"use client";

import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { Mail, MapPin, Camera, Crown, Globe, MessageCircle } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-12">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {/* Brand */}
          <div className="sm:col-span-2 lg:col-span-1">
            <Logo size="sm" />
            <p className="mt-3 text-sm text-slate-500 leading-relaxed max-w-xs">
              AI-powered travel planning. Get personalized destinations,
              itineraries, and budget breakdowns in seconds.
            </p>
          </div>

          {/* Product */}
          <div>
            <h4 className="mb-3 text-sm font-semibold text-slate-900">
              Product
            </h4>
            <ul className="space-y-2">
              <li>
                <Link
                  href="/explore"
                  className="flex items-center gap-2 text-sm text-slate-500 hover:text-emerald-600 transition-colors"
                >
                  <Globe className="h-3.5 w-3.5" />
                  Explore Trips
                </Link>
              </li>
              <li>
                <Link
                  href="/destinations"
                  className="flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600 transition-colors"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  Destinations
                </Link>
              </li>
              <li>
                <Link
                  href="/dashboard"
                  className="flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600 transition-colors"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  Plan a Trip
                </Link>
              </li>
              <li>
                <Link
                  href="/snap-trip"
                  className="flex items-center gap-2 text-sm text-slate-500 hover:text-pink-600 transition-colors"
                >
                  <Camera className="h-3.5 w-3.5" />
                  Snap Trip
                </Link>
              </li>
              <li>
                <Link
                  href="/chat"
                  className="flex items-center gap-2 text-sm text-slate-500 hover:text-violet-600 transition-colors"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  Ask Maya
                </Link>
              </li>
              <li>
                <Link
                  href="/pricing"
                  className="flex items-center gap-2 text-sm text-slate-500 hover:text-amber-600 transition-colors"
                >
                  <Crown className="h-3.5 w-3.5" />
                  Pricing
                </Link>
              </li>
            </ul>
          </div>

          {/* Company */}
          <div>
            <h4 className="mb-3 text-sm font-semibold text-slate-900">
              Company
            </h4>
            <ul className="space-y-2">
              <li>
                <Link
                  href="/about"
                  className="text-sm text-slate-500 hover:text-violet-600 transition-colors"
                >
                  About Us
                </Link>
              </li>
              <li>
                <Link
                  href="/blog"
                  className="text-sm text-slate-500 hover:text-blue-600 transition-colors"
                >
                  Blog
                </Link>
              </li>
              <li>
                <Link
                  href="/privacy"
                  className="text-sm text-slate-500 hover:text-slate-900 transition-colors"
                >
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link
                  href="/terms"
                  className="text-sm text-slate-500 hover:text-slate-900 transition-colors"
                >
                  Terms of Service
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="mb-3 text-sm font-semibold text-slate-900">
              Contact Us
            </h4>
            <a
              href="mailto:hello@snaptripai.com"
              className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600 transition-colors"
            >
              <Mail className="h-4 w-4" />
              hello@snaptripai.com
            </a>
            <p className="mt-3 text-xs text-slate-400 leading-relaxed">
              Have questions, feedback, or partnership inquiries? We&apos;d love
              to hear from you.
            </p>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-10 flex flex-col items-center gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:justify-between">
          <p className="text-xs text-slate-400">
            &copy; {new Date().getFullYear()} SnapTrip. All rights reserved.
          </p>
          <p className="text-xs text-slate-400">
            Powered by AI &middot; Built for travelers
          </p>
        </div>
      </div>
    </footer>
  );
}
