"use client";

import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Share2, X, ThumbsUp, ThumbsDown, Copy, Check } from "lucide-react";
import posthog from "posthog-js";

interface ShareExperiencePromptProps {
  tripId?: string | null;
  destinationName?: string;
  shareUrl?: string | null;
  sessionKey?: string; // unique key per trip to show once per session
}

export function ShareExperiencePrompt({
  tripId,
  destinationName,
  shareUrl,
  sessionKey = "share_prompt_shown",
}: ShareExperiencePromptProps) {
  const [visible, setVisible] = useState(false);
  const [rated, setRated] = useState<"up" | "down" | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const key = tripId ? `${sessionKey}_${tripId}` : sessionKey;
    const alreadyShown = sessionStorage.getItem(key);
    if (!alreadyShown) {
      // Small delay so it appears after results render
      const t = setTimeout(() => setVisible(true), 1200);
      return () => clearTimeout(t);
    }
  }, [tripId, sessionKey]);

  const dismiss = () => {
    const key = tripId ? `${sessionKey}_${tripId}` : sessionKey;
    sessionStorage.setItem(key, "1");
    setVisible(false);
  };

  const handleRating = (rating: "up" | "down") => {
    setRated(rating);
    posthog.capture("trip_plan_rated", {
      rating,
      tripId: tripId ?? null,
      destination: destinationName ?? null,
    });
    // Auto-dismiss after rating (with small delay)
    setTimeout(dismiss, 2000);
  };

  const handleShare = async () => {
    const url = shareUrl ?? window.location.href;
    const title = destinationName ? `My ${destinationName} trip plan on SnapTrip` : "Check out my AI trip plan on SnapTrip!";
    const text = "I just planned a trip with SnapTrip AI — it built a full day-by-day itinerary in seconds!";

    posthog.capture("trip_plan_shared", {
      tripId: tripId ?? null,
      destination: destinationName ?? null,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      method: (navigator as any).share ? "native" : "clipboard",
    });

    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      if ((navigator as any).share) {
        await navigator.share({ title, text, url });
      } else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      }
    } catch (e: unknown) {
      if (e instanceof Error && e.name !== "AbortError") {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      }
    }
  };

  if (!visible) return null;

  return (
    <div className="mt-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
      <Card className="border-violet-200 bg-gradient-to-r from-violet-50 to-pink-50">
        <CardContent className="p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1">
              {!rated ? (
                <>
                  <p className="font-semibold text-slate-800">
                    How was your trip plan?
                  </p>
                  <p className="mt-0.5 text-sm text-slate-500">
                    Your feedback helps us improve SnapTrip
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleRating("up")}
                      className="border-emerald-200 hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-700"
                    >
                      <ThumbsUp className="mr-1.5 h-4 w-4" />
                      Loved it
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleRating("down")}
                      className="border-slate-200 hover:bg-slate-100"
                    >
                      <ThumbsDown className="mr-1.5 h-4 w-4" />
                      Needs work
                    </Button>
                    <div className="h-4 w-px bg-slate-200" />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleShare}
                      className="border-violet-200 hover:bg-violet-50 hover:border-violet-300 hover:text-violet-700"
                    >
                      {copied ? (
                        <>
                          <Check className="mr-1.5 h-4 w-4 text-emerald-500" />
                          Copied!
                        </>
                      ) : (
                        <>
                          <Share2 className="mr-1.5 h-4 w-4" />
                          Share this plan
                        </>
                      )}
                    </Button>
                  </div>
                </>
              ) : (
                <div className="flex items-center gap-2">
                  {rated === "up" ? (
                    <>
                      <span className="text-2xl">🎉</span>
                      <div>
                        <p className="font-semibold text-emerald-700">Thanks for the feedback!</p>
                        <p className="text-sm text-slate-500">Glad you enjoyed your plan — share it with friends!</p>
                      </div>
                    </>
                  ) : (
                    <>
                      <span className="text-2xl">🙏</span>
                      <div>
                        <p className="font-semibold text-slate-700">Thanks for letting us know</p>
                        <p className="text-sm text-slate-500">We&apos;re always working to improve.</p>
                      </div>
                    </>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleShare}
                    className="ml-auto shrink-0"
                  >
                    {copied ? (
                      <><Check className="mr-1.5 h-4 w-4 text-emerald-500" />Copied!</>
                    ) : (
                      <><Copy className="mr-1.5 h-4 w-4" />Copy link</>
                    )}
                  </Button>
                </div>
              )}
            </div>
            {!rated && (
              <button
                onClick={dismiss}
                className="shrink-0 rounded-md p-1 text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
                aria-label="Dismiss"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
