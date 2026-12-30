"use client";
import { generationAttempt, finishGeneration } from "@/lib/browser-privacy";
import { note, requested, generated } from "@/lib/measurement/browser";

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
  acceptTrip: (trip: TripResponse) => void;
  trip: TripResponse | null;
  loading: boolean;
  error: string | null;
  planningDisabled: boolean;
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
  const [planningDisabled, setPlanningDisabled] = useState(false);
  const [upgradeRequired, setUpgradeRequired] = useState(false);
  const [stage, setStage] = useState<Stage | null>(null);
  const [lastInput, setLastInput] = useState<TripInputData | null>(null);
  const pending = useRef<{ input: string; id: string } | null>(null);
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
    setPlanningDisabled(false);
    const body = JSON.stringify(input);
    if (pending.current?.input !== body) pending.current = { input: body, id: generationAttempt(!pending.current) };
    const operationId = pending.current.id;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 65_000);
    setLoading(true);
    setError(null);
    setUpgradeRequired(false);
    setTrip(null);
    setLastInput(input);
    startStages();

    try {
      requested(input, operationId);
      const res = await fetch("/api/trip/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input, operationId, timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone }),
        signal: controller.signal,
      });

      if (!res.ok) {
        note("decision_failed", {failure: res.status < 500 ? "rejected" : "unavailable"}, undefined, operationId);
        if (res.status === 409 || res.status === 410) {
          finishGeneration(operationId);
          pending.current = null;
          setError((await res.json().catch(() => null))?.error || "A previous request used different details or was discarded. Check My Trips before starting again.");
          return;
        }
        const err = await res.json();
        if (res.status === 503 && err.planningDisabled === true) {
          finishGeneration(operationId);
          pending.current = null;
          setPlanningDisabled(true);
          setError(err.error);
          return;
        }
        if (res.status === 401 && err.authRequired) {
          setError(err.error || "Please sign in to generate your trip.");
          setUpgradeRequired(true);
          return;
        }
        if (res.status === 403 && err.upgradeRequired) {
          setUpgradeRequired(true);
          setError(err.error || "Trip limit reached. Upgrade to Pro for higher limits.");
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
      finishGeneration(operationId);
      generated(data, operationId);
      if (pending.current?.id === operationId) pending.current = null;
      setTrip(data);
    } catch (err) {
      note("decision_failed", { failure: controller.signal.aborted ? "timeout" : "unavailable" }, undefined, operationId);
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

      if (trip.rights?.creditRequired && !window.confirm("Use one trip credit for this change? Future revisions of this trip are included.")) return;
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
            sequence: trip.rights?.sequence,
            confirmCredit:!!trip.rights?.creditRequired,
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
    if (pending.current) finishGeneration(pending.current.id);
    pending.current = null;
    setTrip(null);
    setError(null);
    setPlanningDisabled(false);
    setLoading(false);
    setUpgradeRequired(false);
    setStage(null);
    stopStages();
  }, [stopStages]);

  return { acceptTrip: setTrip, trip, loading, error, planningDisabled, upgradeRequired, stage, lastInput, generateTrip, regenerateTrip, retry, reset };
}
