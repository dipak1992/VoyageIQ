"use client";

import Link from "next/link";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Bot, Camera, Compass, Crown, LogOut, User } from "lucide-react";

export function Header() {
  const { user, logout } = useAuth();

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/80">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link
          href={user ? "/dashboard" : "/"}
          className="flex items-center gap-2.5"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600">
            <Compass className="h-5 w-5 text-white" />
          </div>
          <span className="text-xl font-bold text-slate-900">VoyageIQ</span>
        </Link>

        <nav className="flex items-center gap-3">
          {user ? (
            <>
              <Link
                href="/dashboard"
                className="text-sm font-medium text-slate-600 hover:text-blue-600 transition-colors"
              >
                Explore
              </Link>
              <Link
                href="/trips"
                className="text-sm font-medium text-slate-600 hover:text-blue-600 transition-colors"
              >
                My Trips
              </Link>
              <Link
                href="/snap-trip"
                className="flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-pink-600 transition-colors"
              >
                <Camera className="h-3.5 w-3.5" />
                Snap Trip
              </Link>
              <Link
                href="/chat"
                className="flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-violet-600 transition-colors"
              >
                <Bot className="h-3.5 w-3.5" />
                Maya
              </Link>
              <Link
                href="/pricing"
                className="flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-amber-600 transition-colors"
              >
                <Crown className="h-3.5 w-3.5" />
                Pricing
              </Link>
              <div className="flex items-center gap-2.5 ml-3 border-l border-slate-200 pl-4">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100">
                  <User className="h-4 w-4 text-blue-600" />
                </div>
                <span className="hidden text-sm font-semibold text-slate-900 sm:inline">
                  {user.name.split(" ")[0]}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => logout()}
                  className="h-9 w-9 p-0 text-slate-400 hover:text-red-500"
                  title="Log out"
                >
                  <LogOut className="h-4 w-4" />
                </Button>
              </div>
            </>
          ) : (
            <>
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
