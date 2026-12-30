"use client";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Eye, EyeOff } from "lucide-react";
import { attempt } from "../ui/attempt";
import { focusInvalid } from "../ui/focus";
import { Button, ButtonLink } from "../ui/button";
import { LiveForm } from "../ui/live-form";
import { Notice } from "../ui/feedback";
import { TextField } from "../ui/field";

/** `returnTo` is described in words, so people can see their trip is waiting. The redirect itself stays with the existing auth code. */
export function AuthForm({
  mode,
  onSubmit,
  returnTo,
  redirect,
  googleHref,
}: {
  mode: "login" | "signup";
  onSubmit: (v: { name: string; email: string; password: string }) => Promise<string | null>;
  returnTo?: ReactNode;
  redirect?: string;
  googleHref?: string;
}) {
  const [v, setV] = useState({ name: "", email: "", password: "" }),
    [confirm, setConfirm] = useState(""),
    [show, setShow] = useState(false),
    [tried, setTried] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<string>();
  const signup = mode === "signup",
    q = redirect ? `?redirect=${encodeURIComponent(redirect)}` : "";
  const errors = {
    name: signup && !v.name.trim() ? "Enter your name" : undefined,
    email: !/^\S+@\S+\.\S+$/.test(v.email) ? "Enter an email like name@example.com" : undefined,
    password: !v.password ? "Enter your password" : signup && v.password.length < 6 ? "Use at least 6 characters" : undefined,
    confirm: signup && v.password !== confirm ? "Passwords do not match" : undefined,
  };
  async function submit() {
    if (busy) return;
    setTried(true);
    if (Object.values(errors).some(Boolean)) return focusInvalid();
    setBusy(true);
    setError(undefined);
    const e = await attempt(() => onSubmit(v));
    setBusy(false);
    if (e) setError(e);
  }
  return (
    <div className="w-full max-w-md">
      <h1 className="st-title md:text-[2.75rem]!">{signup ? "Create your account" : "Welcome back"}</h1>
      {returnTo ? (
        <div className="mt-4 rounded-surface bg-sea-tint px-4 py-3">{returnTo}</div>
      ) : (
        <p className="st-lead mt-2">{signup ? "Save trips and come back to them on any device." : "Sign in to see your trips."}</p>
      )}
      <LiveForm className="mt-7 space-y-5" onSubmit={() => void submit()}>
        {error && (
          <Notice tone="error" live title={signup ? "We couldn’t confirm signup" : "We couldn’t sign you in"}>
            {error}
          </Notice>
        )}
        {signup && (
          <TextField
            label="Full name"
            id="name"
            type="text"
            autoComplete="name"
            value={v.name}
            error={tried ? errors.name : undefined}
            onChange={e => setV({ ...v, name: e.target.value })}
          />
        )}
        <TextField
          label="Email"
          id="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          value={v.email}
          error={tried ? errors.email : undefined}
          onChange={e => setV({ ...v, email: e.target.value })}
        />
        <div className="relative">
          <TextField
            label="Password"
            id="password"
            type={show ? "text" : "password"}
            autoComplete={signup ? "new-password" : "current-password"}
            value={v.password}
            error={tried ? errors.password : undefined}
            hint={signup ? "At least 6 characters" : undefined}
            onChange={e => setV({ ...v, password: e.target.value })}
          />
          <button
            type="button"
            aria-pressed={show}
            aria-label="Show password"
            onClick={() => setShow(!show)}
            className="absolute right-0.5 top-[1.9375rem] grid size-11 place-items-center rounded-control text-ink-2 hover:text-ink"
          >
            {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
          </button>
        </div>
        {signup && (
          <TextField
            label="Confirm password"
            id="confirmPassword"
            type={show ? "text" : "password"}
            autoComplete="new-password"
            value={confirm}
            error={tried ? errors.confirm : undefined}
            onChange={e => setConfirm(e.target.value)}
          />
        )}
        {!signup && (
          <p className="-mt-2">
            <Link
              href="/auth/forgot-password"
              className="inline-flex min-h-8 items-center font-medium text-sea underline underline-offset-4"
            >
              Forgot your password?
            </Link>
          </p>
        )}
        <Button type="submit" full busy={busy ? (signup ? "Creating account" : "Signing in") : undefined}>
          {signup ? "Create account" : "Sign in"}
        </Button>
        {googleHref && (
          <ButtonLink href={googleHref} prefetch={false} kind="secondary" full>
            Continue with Google
          </ButtonLink>
        )}
      </LiveForm>
      <p className="mt-6 text-ink-2">
        {signup ? "Already have an account?" : "New to SnapTrip?"}{" "}
        <Link href={(signup ? "/auth/login" : "/auth/signup") + q} className="font-semibold text-sea underline underline-offset-4">
          {signup ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </div>
  );
}
