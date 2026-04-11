"use client";

import Link from "next/link";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Camera, Crown, LogOut, User } from "lucide-react";
import { Logo } from "@/components/brand/logo";

export function Header() {
  const { user, logout } = useAuth();

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/80">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link href={user ? "/dashboard" : "/"}>
          <Logo size="md" />
        </Link>

        <nav className="flex items-center gap-1.5 sm:gap-3">
          {user ? (
            <>
              <Link
                href="/explore"
                className="hidden sm:inline text-sm font-medium text-slate-600 hover:text-emerald-600 transition-colors"
              >
                Explore
              </Link>
              <Link
                href="/nepal"
                className="hidden sm:inline text-sm font-medium text-emerald-600 hover:text-emerald-700 transition-colors"
              >
                🏔️ Nepal
              </Link>
              <Link
                href="/trips"
                className="text-xs sm:text-sm font-medium text-slate-600 hover:text-blue-600 transition-colors"
              >
                My Trips
              </Link>
              <Link
                href="/snap-trip"
                className="flex items-center gap-1 sm:gap-1.5 text-xs sm:text-sm font-medium text-slate-600 hover:text-pink-600 transition-colors"
              >
                <Camera className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Snap Trip</span>
              </Link>
              <Link
                href="/pricing"
                className="hidden sm:flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-amber-600 transition-colors"
              >
                <Crown className="h-3.5 w-3.5" />
                Pricing
              </Link>
              <div className="flex items-center gap-1.5 sm:gap-2.5 ml-1.5 sm:ml-3 border-l border-slate-200 pl-2 sm:pl-4">
                <Link href="/account" className="flex items-center gap-2 hover:opacity-80 transition-opacity" title="Account Settings">
                  <div className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full bg-blue-100">
                    <User className="h-4 w-4 text-blue-600" />
                  </div>
                  <span className="hidden text-sm font-semibold text-slate-900 sm:inline">
                    {user.name.split(" ")[0]}
                  </span>
                </Link>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => logout()}
                  className="h-8 w-8 sm:h-9 sm:w-9 p-0 text-slate-400 hover:text-red-500"
                  title="Log out"
                >
                  <LogOut className="h-4 w-4" />
                </Button>
              </div>
            </>
          ) : (
            <>
              <Link
                href="/explore"
                className="text-sm font-medium text-slate-600 hover:text-emerald-600 transition-colors"
              >
                Explore
              </Link>
              <Link
                href="/nepal"
                className="text-sm font-medium text-emerald-600 hover:text-emerald-700 transition-colors"
              >
                🏔️ Nepal
              </Link>
              <Link
                href="/pricing"
                className="text-sm font-medium text-slate-600 hover:text-amber-600 transition-colors"
              >
                Pricing
              </Link>
              <Link href="/auth/login">
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-slate-600 font-medium"
                >
                  Log In
                </Button>
              </Link>
              <Link href="/auth/signup">
                <Button
                  size="sm"
                  className="rounded-lg bg-blue-600 hover:bg-blue-700 font-medium"
                >
                  Sign Up
                </Button>
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
