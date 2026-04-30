"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import type { TripInputData, TripResponse, ApiError, SmartRewriteType } from "@/types/trip";

type Stage = "analyzing" | "finding" | "building" | "enriching" | "done";

const STAGE_TIMING: { stage: Stage; delay: number }[] = [
  { stage: "analyzing", delay: 0 },
  { stage: "finding", delay: 3000 },
  { stage: "building", delay: 8000 },
  { stage: "enriching", delay: 16000 },
];

interface UseTripReturn {
  trip: TripResponse | null;
  loading: boolean;
  error: string | null;
  upgradeRequired: boolean;
  stage: Stage | null;
  lastInput: TripInputData | null;
  generateTrip: (input: TripInputData) => Promise<void>;
  regenerateTrip: (feedback?: string, adjustments?: Partial<TripInputData>, rewriteType?: SmartRewriteType) => Promise<void>;
  retry: () => Promise<void>;
  reset: () => void;
}

export function useTrip(): UseTripReturn {
  const [trip, setTrip] = useState<TripResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [upgradeRequired, setUpgradeRequired] = useState(false);
  const [stage, setStage] = useState<Stage | null>(null);
  const [lastInput, setLastInput] = useState<TripInputData | null>(null);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  // Clean up timers
  useEffect(() => {
    return () => timersRef.current.forEach(clearTimeout);
  }, []);

  const startStages = useCallback(() => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
    STAGE_TIMING.forEach(({ stage: s, delay }) => {
      const timer = setTimeout(() => setStage(s), delay);
      timersRef.current.push(timer);
    });
  }, []);

  const stopStages = useCallback(() => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  }, []);

  const generateTrip = useCallback(async (input: TripInputData) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 65_000);
    setLoading(true);
    setError(null);
    setUpgradeRequired(false);
    setTrip(null);
    setLastInput(input);
    startStages();

    try {
      const res = await fetch("/api/trip/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const err = await res.json();
        if (res.status === 401 && err.authRequired) {
          setError(err.error || "Please sign in to generate your trip.");
          setUpgradeRequired(true);
          return;
        }
        if (res.status === 403 && err.upgradeRequired) {
          setUpgradeRequired(true);
          setError(err.error || "Trip limit reached. Upgrade to Pro for unlimited trips.");
          return;
        }
        if (res.status === 429) {
          setError("You're generating trips too fast. Please wait a moment and try again.");
          return;
        }
        throw new Error(err.error || "Failed to generate trip");
      }

      const data: TripResponse = await res.json();
      setStage("done");
      setTrip(data);
    } catch (err) {
      setError(err instanceof DOMException && err.name === "AbortError"
        ? "Trip generation timed out. Please try again."
        : err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      clearTimeout(timeout);
      stopStages();
      setLoading(false);
    }
  }, [startStages, stopStages]);

  const regenerateTrip = useCallback(
    async (feedback?: string, adjustments?: Partial<TripInputData>, rewriteType?: SmartRewriteType) => {
      if (!trip) return;

      setLoading(true);
      setError(null);
      setUpgradeRequired(false);
      startStages();

      try {
        const res = await fetch("/api/trip/regenerate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tripId: trip.id,
            feedback,
            adjustments,
            rewriteType,
            originalInput: trip.input,
          }),
        });

        if (!res.ok) {
          const err: ApiError = await res.json();
          if (res.status === 401 && err.authRequired) {
            setUpgradeRequired(true);
            setError(err.error || "Please sign in to continue.");
            return;
          }
          if (res.status === 403 && err.upgradeRequired) {
            setUpgradeRequired(true);
            setError(err.error || "Upgrade to continue improving this trip.");
            return;
          }
          throw new Error(err.error || "Failed to regenerate trip");
        }

        const data: TripResponse = await res.json();
        setStage("done");
        setTrip(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
      } finally {
        stopStages();
        setLoading(false);
      }
    },
    [trip, startStages, stopStages]
  );

  const retry = useCallback(async () => {
    if (lastInput) {
      await generateTrip(lastInput);
    }
  }, [lastInput, generateTrip]);

  const reset = useCallback(() => {
    setTrip(null);
    setError(null);
    setLoading(false);
    setUpgradeRequired(false);
    setStage(null);
    stopStages();
  }, [stopStages]);

  return { trip, loading, error, upgradeRequired, stage, lastInput, generateTrip, regenerateTrip, retry, reset };
}
