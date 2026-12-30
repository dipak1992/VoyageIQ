"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Button as Action, ButtonLink } from "@/experience/ui/button";
import { useSyntheticTravel } from "@/components/synthetic-travel";
import { Card, CardContent } from "@/components/ui/card";
import {
  AlertTriangle,
  Brain,
  Check,
  Compass,
  CreditCard,
  Crown,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Save,
  Shield,
  SlidersHorizontal,
  Trash2,
  User,
} from "lucide-react";

interface Profile {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  isPremium: boolean;
  plan: string;
  createdAt: string;
  tripCount: number;
  savedTripCount: number;
}

interface Preferences {
  defaultBudget: number | null;
  travelerType: string | null;
  interests: string[];
  preferredPace: string | null;
}

const INTEREST_OPTIONS = ["Adventure", "Food", "Culture", "Nature", "Beaches", "Luxury", "Budget", "Family", "Nightlife", "Wellness"];

export default function AccountPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const router = useRouter();
  const synthetic = useSyntheticTravel();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);

  // Name editing
  const [name, setName] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [nameMsg, setNameMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Travel preference editing
  const [defaultBudget, setDefaultBudget] = useState("");
  const [travelerType, setTravelerType] = useState("solo");
  const [preferredPace, setPreferredPace] = useState("balanced");
  const [interests, setInterests] = useState<string[]>([]);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefsMsg, setPrefsMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Password change
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Account deletion
  const [showDelete, setShowDelete] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) router.replace("/auth/login?redirect=/account");
  }, [user, authLoading, router]);

  useEffect(() => {
    if (!user || authLoading) return;
    const controller = new AbortController();
    fetch("/api/user/profile", { cache: "no-store", signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!controller.signal.aborted && data?.user?.id === user.id) {
          setProfile(data.user);
          setName(data.user.name);
          const preferences = data.preferences as Preferences | null;
          if (preferences) {
            setDefaultBudget(preferences.defaultBudget ? String(preferences.defaultBudget) : "");
            setTravelerType(preferences.travelerType || "solo");
            setPreferredPace(preferences.preferredPace || "balanced");
            setInterests(Array.isArray(preferences.interests) ? preferences.interests : []);
          }
        }
      })
      .catch(() => {})
      .finally(() => { if (!controller.signal.aborted) setLoadingProfile(false); });
    return () => controller.abort();
  }, [authLoading, user]);

  if (authLoading || loadingProfile || !user) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-sea" />
      </div>
    );
  }

  if (!profile || profile.id !== user.id) {
    return <div className="mx-auto max-w-xl space-y-5 p-6">
      <h1 className="st-title">Account Settings</h1>
      <p role="alert">Your account details couldn’t load. Reconnect and reload this page.</p>
      <Action onClick={() => void logout()}>Log Out</Action>
    </div>;
  }

  const handleSaveName = async () => {
    if (!name.trim() || name.trim().length < 2) {
      setNameMsg({ type: "error", text: "Name must be at least 2 characters" });
      return;
    }
    setSavingName(true);
    setNameMsg(null);
    try {
      const res = await fetch("/api/user/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() }),
      });
      const data = await res.json();
      if (res.ok) {
        setNameMsg({ type: "success", text: "Name updated!" });
        setProfile((p) => (p ? { ...p, name: name.trim() } : p));
      } else {
        setNameMsg({ type: "error", text: data.error });
      }
    } catch {
      setNameMsg({ type: "error", text: "Failed to update" });
    } finally {
      setSavingName(false);
    }
  };

  const toggleInterest = (interest: string) => {
    setPrefsMsg(null);
    setInterests((current) =>
      current.includes(interest)
        ? current.filter((item) => item !== interest)
        : [...current, interest].slice(0, 6)
    );
  };

  const handleSavePreferences = async () => {
    setPrefsMsg(null);
    const budgetNumber = defaultBudget.trim() ? Number(defaultBudget) : null;
    if (budgetNumber !== null && (!Number.isFinite(budgetNumber) || budgetNumber < 100)) {
      setPrefsMsg({ type: "error", text: "Enter a realistic default budget." });
      return;
    }

    setSavingPrefs(true);
    try {
      const res = await fetch("/api/user/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          preferences: {
            defaultBudget: budgetNumber,
            travelerType,
            preferredPace,
            interests,
          },
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setPrefsMsg({ type: "success", text: "Travel memory updated." });
      } else {
        setPrefsMsg({ type: "error", text: data.error || "Failed to update preferences." });
      }
    } catch {
      setPrefsMsg({ type: "error", text: "Failed to update preferences." });
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleChangePassword = async () => {
    setPasswordMsg(null);
    if (newPassword.length < 8) {
      setPasswordMsg({ type: "error", text: "Password must be at least 8 characters" });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordMsg({ type: "error", text: "Passwords don't match" });
      return;
    }
    setSavingPassword(true);
    try {
      const res = await fetch("/api/user/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (res.ok) {
        setPasswordMsg({ type: "success", text: "Password changed!" });
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      } else {
        setPasswordMsg({ type: "error", text: data.error });
      }
    } catch {
      setPasswordMsg({ type: "error", text: "Failed to change password" });
    } finally {
      setSavingPassword(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirm !== "DELETE") return;
    setDeleting(true);
    try {
      const res = await fetch("/api/user/profile", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: "DELETE" }),
      });
      if (res.ok) {
        await logout();
      } else {
        setDeleteError((await res.json()).error || "Deletion failed. Try again.");
      }
    } catch {
      setDeleteError("Could not confirm deletion. Check your connection.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="min-h-[60vh] bg-paper [overflow-wrap:anywhere]">
      <div className="mx-auto max-w-2xl px-4 py-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <h1 className="st-title">Account Settings</h1>
          <Action kind="secondary" onClick={() => void logout()}>Log Out</Action>
        </div>

        {/* Profile Overview */}
        <Card className="mb-6">
          <CardContent className="p-6">
            <div className="flex items-center gap-4 mb-6">
              <div className="hidden sm:flex shrink-0 h-16 w-16 items-center justify-center rounded-full bg-sea-tint text-sea">
                <User className="h-7 w-7" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-ink">{profile?.name}</h2>
                <p className="text-sm text-ink-2 flex flex-wrap items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5" />
                  {profile?.email}
                  {profile?.emailVerified ? (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                      <Check className="h-2.5 w-2.5" /> Verified
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-700">
                      Unverified
                    </span>
                  )}
                </p>
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-4 rounded-xl bg-sunk p-4">
              <div className="text-center">
                <p className="text-2xl font-bold text-ink">{profile?.tripCount ?? 0}</p>
                <p className="text-xs text-ink-2">Trip records</p>
              </div>
              <div className="text-center sm:border-x border-line-strong">
                <p className="text-2xl font-bold text-ink">{profile?.savedTripCount ?? 0}</p>
                <p className="text-xs text-ink-2">Trips Saved</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold text-ink">
                  {profile?.isPremium ? (
                    <span className="flex items-center justify-center gap-1 text-tight">
                      <Crown className="h-5 w-5" /> Pro
                    </span>
                  ) : (
                    "Free"
                  )}
                </p>
                <p className="text-xs text-ink-2">Plan</p>
              </div>
            </div>

            <ButtonLink href="/pricing" full kind="secondary" className="mt-4">
              View plans and billing
            </ButtonLink>

            <p className="mt-4 text-xs text-ink-3 text-center">
              Member since {new Date(profile?.createdAt ?? "").toLocaleDateString("en-US", { month: "long", year: "numeric" })}
            </p>
          </CardContent>
        </Card>

        {/* Security and Billing Clarity */}
        <Card className="mb-6 border-line">
          <CardContent className="p-6">
            <h3 className="text-sm font-semibold text-ink mb-4 flex items-center gap-2">
              <Shield className="h-4 w-4 text-sea" />
              Security & Billing
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-line bg-sunk p-4">
                <div className="flex items-center gap-2 text-sm font-bold text-ink">
                  <Mail className="h-4 w-4 text-ink-2" />
                  Account access
                </div>
                <p className="mt-2 text-[13px] leading-relaxed text-ink-2">
                  {profile?.emailVerified
                    ? "Your email is verified. Password changes are protected by current-password confirmation."
                    : synthetic ? "Verification emails are disabled in this demo." : "Verify your email to help with account recovery."}
                </p>
              </div>
              <div className="rounded-xl border border-line bg-sunk p-4">
                <div className="flex items-center gap-2 text-sm font-bold text-ink">
                  <CreditCard className="h-4 w-4 text-ink-2" />
                  Billing
                </div>
                <p className="mt-2 text-[13px] leading-relaxed text-ink-2">
                  {synthetic ? "Purchases and billing are disabled in this demo."
                    : "Open plans and billing to review your available benefits and any subscription."}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Travel Preferences */}
        <Card id="travel-preferences" className="mb-6 border-line">
          <CardContent className="p-6">
            <div className="mb-5 flex items-start justify-between gap-3">
              <div>
                <h3 className="flex items-center gap-2 text-base font-bold text-ink">
                  <Brain className="h-4 w-4 text-violet-600" />
                  Travel Memory
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-ink-2">
                  These preferences prefill planners and shape dashboard recommendations.
                </p>
              </div>
              <div className="hidden rounded-xl bg-sea-tint p-3 text-sea sm:block">
                <SlidersHorizontal className="h-5 w-5" />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-wide text-ink-2">Default budget</span>
                <input
                  type="number"
                  min="100"
                  value={defaultBudget}
                  onChange={(e) => { setDefaultBudget(e.target.value); setPrefsMsg(null); }}
                  placeholder="3000"
                  className="mt-2 w-full rounded-lg border border-line-strong px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sea"
                />
              </label>

              <label className="block">
                <span className="text-xs font-bold uppercase tracking-wide text-ink-2">Traveler type</span>
                <select
                  value={travelerType}
                  onChange={(e) => { setTravelerType(e.target.value); setPrefsMsg(null); }}
                  className="mt-2 w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sea"
                >
                  <option value="solo">Solo</option>
                  <option value="couple">Couple</option>
                  <option value="family">Family</option>
                  <option value="friends">Friends</option>
                  <option value="business">Business</option>
                </select>
              </label>

              <label className="block sm:col-span-2">
                <span className="text-xs font-bold uppercase tracking-wide text-ink-2">Preferred pace</span>
                <select
                  value={preferredPace}
                  onChange={(e) => { setPreferredPace(e.target.value); setPrefsMsg(null); }}
                  className="mt-2 w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sea"
                >
                  <option value="relaxed">Relaxed</option>
                  <option value="balanced">Balanced</option>
                  <option value="packed">Packed</option>
                  <option value="slow">Slow travel</option>
                </select>
              </label>
            </div>

            <div className="mt-5">
              <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-ink-2">
                <Compass className="h-3.5 w-3.5" />
                Interests
              </div>
              <div className="flex flex-wrap gap-2">
                {INTEREST_OPTIONS.map((interest) => {
                  const selected = interests.includes(interest);
                  return (
                    <button
                      key={interest}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleInterest(interest)}
                      className={`min-h-11 rounded-full border px-3 py-1.5 text-sm font-semibold transition ${
                        selected
                          ? "border-sea bg-sea text-white"
                          : "border-line-strong bg-surface text-slate-700 hover:border-blue-200 hover:text-sea"
                      }`}
                    >
                      {interest}
                    </button>
                  );
                })}
              </div>
            </div>

            <Button
              onClick={handleSavePreferences}
              disabled={savingPrefs}
              className="mt-5 w-full bg-sea hover:bg-sea-deep"
            >
              {savingPrefs ? <Loader2 className="mr-2 h-3 w-3 animate-spin" /> : <Save className="mr-2 h-3 w-3" />}
              Save Travel Memory
            </Button>
            {prefsMsg && (
              <p role="status" className={`mt-3 text-xs ${prefsMsg.type === "success" ? "text-fits" : "text-over"}`}>
                {prefsMsg.text}
              </p>
            )}
          </CardContent>
        </Card>

        {/* Edit Name */}
        <Card className="mb-6">
          <CardContent className="p-6">
            <h3 className="text-sm font-semibold text-ink mb-3 flex items-center gap-2">
              <User className="h-4 w-4 text-ink-2" />
              Display Name
            </h3>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={name}
                onChange={(e) => { setName(e.target.value); setNameMsg(null); }}
                aria-label="Display name"
                className="min-w-0 flex-1 rounded-lg border border-line-strong px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sea"
              />
              <Button
                onClick={handleSaveName}
                disabled={savingName || name.trim() === profile?.name}
                size="sm"
              >
                {savingName ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : <Save className="mr-1 h-3 w-3" />}
                Save
              </Button>
            </div>
            {nameMsg && (
              <p role="status" className={`mt-2 text-xs ${nameMsg.type === "success" ? "text-fits" : "text-over"}`}>
                {nameMsg.text}
              </p>
            )}
          </CardContent>
        </Card>

        {/* Change Password */}
        <Card className="mb-6">
          <CardContent className="p-6">
            <div className="flex flex-wrap items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-ink flex items-center gap-2">
                <Lock className="h-4 w-4 text-ink-2" />
                Change Password
              </h3>
              <button
                onClick={() => setShowPasswords(!showPasswords)}
                className="min-h-11 text-sm text-ink-2 hover:text-ink flex items-center gap-1"
              >
                {showPasswords ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                {showPasswords ? "Hide" : "Show"}
              </button>
            </div>
            <div className="space-y-3">
              <input
                type={showPasswords ? "text" : "password"}
                value={currentPassword}
                onChange={(e) => { setCurrentPassword(e.target.value); setPasswordMsg(null); }}
                aria-label="Current password"
                autoComplete="current-password"
                placeholder="Current password"
                className="w-full rounded-lg border border-line-strong px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sea"
              />
              <input
                type={showPasswords ? "text" : "password"}
                value={newPassword}
                onChange={(e) => { setNewPassword(e.target.value); setPasswordMsg(null); }}
                aria-label="New password (min 8 characters)"
                autoComplete="new-password"
                placeholder="New password (min 8 characters)"
                className="w-full rounded-lg border border-line-strong px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sea"
              />
              <input
                type={showPasswords ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => { setConfirmPassword(e.target.value); setPasswordMsg(null); }}
                aria-label="Confirm new password"
                autoComplete="new-password"
                placeholder="Confirm new password"
                className="w-full rounded-lg border border-line-strong px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sea"
              />
              <Button
                onClick={handleChangePassword}
                disabled={savingPassword || !currentPassword || !newPassword || !confirmPassword}
                size="sm"
                className="w-full"
              >
                {savingPassword ? <Loader2 className="mr-2 h-3 w-3 animate-spin" /> : <Shield className="mr-2 h-3 w-3" />}
                Update Password
              </Button>
              {passwordMsg && (
                <p role="status" className={`text-xs ${passwordMsg.type === "success" ? "text-fits" : "text-over"}`}>
                  {passwordMsg.text}
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Danger Zone */}
        <Card className="border-red-200">
          <CardContent className="p-6">
            <h3 className="text-sm font-semibold text-over mb-1 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" />
              Danger Zone
            </h3>
            <p className="text-xs text-ink-2 mb-3">
              Permanently remove your account, owned trips and sharing links. This action cannot be undone.
            </p>

            {!showDelete ? (
              <Button
                variant="outline"
                size="sm"
                className="border-red-200 text-over hover:bg-red-50 hover:text-red-700"
                onClick={() => setShowDelete(true)}
              >
                <Trash2 className="mr-2 h-3 w-3" />
                Delete My Account
              </Button>
            ) : (
              <div className="rounded-lg border border-red-200 bg-red-50 p-4 space-y-3">
                <p className="text-sm text-red-800 font-medium">
                  Are you sure? This will permanently delete:
                </p>
                {deleteError && <p role="alert">{deleteError}</p>}
                <ul className="text-xs text-red-700 space-y-1 list-disc pl-4">
                  <li>Your profile and login credentials</li>
                  <li>All {profile?.tripCount ?? 0} trip records</li>
                  <li>All {profile?.savedTripCount ?? 0} saved trips</li>
                  <li>Shared access to your plans</li>
                </ul>
                <p className="text-xs text-red-700">
                  Subscriptions and unused credits require a billing review. Billing records and separate trek inquiries are handled separately. Type <strong>DELETE</strong> to confirm:
                </p>
                <input
                  type="text"
                  value={deleteConfirm}
                  onChange={(e) => setDeleteConfirm(e.target.value)}
                  aria-label="Type DELETE"
                autoComplete="off"
                placeholder="Type DELETE"
                  className="w-full rounded-md border border-red-300 bg-surface px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    onClick={handleDeleteAccount}
                    disabled={deleteConfirm !== "DELETE" || deleting}
                    size="sm"
                    className="bg-red-600 hover:bg-red-700"
                  >
                    {deleting ? <Loader2 className="mr-2 h-3 w-3 animate-spin" /> : <Trash2 className="mr-2 h-3 w-3" />}
                    Permanently Delete
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => { setShowDelete(false); setDeleteConfirm(""); }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
