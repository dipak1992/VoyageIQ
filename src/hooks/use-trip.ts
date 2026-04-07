"use client";

import { useState, useCallback } from "react";
import type { TripInputData, TripResponse, ApiError } from "@/types/trip";

interface UseTripReturn {
  trip: TripResponse | null;
  loading: boolean;
  error: string | null;
  upgradeRequired: boolean;
  generateTrip: (input: TripInputData) => Promise<void>;
  regenerateTrip: (feedback?: string, adjustments?: Partial<TripInputData>) => Promise<void>;
  reset: () => void;
}

export function useTrip(): UseTripReturn {
  const [trip, setTrip] = useState<TripResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [upgradeRequired, setUpgradeRequired] = useState(false);

  const generateTrip = useCallback(async (input: TripInputData) => {
    setLoading(true);
    setError(null);
    setUpgradeRequired(false);

    try {
      const res = await fetch("/api/trip/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input }),
      });

      if (!res.ok) {
        const err = await res.json();
        if (res.status === 403 && err.upgradeRequired) {
          setUpgradeRequired(true);
          setError(err.error || "Trip limit reached");
          return;
        }
        throw new Error(err.error || "Failed to generate trip");
      }

      const data: TripResponse = await res.json();
      setTrip(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }, []);

  const regenerateTrip = useCallback(
    async (feedback?: string, adjustments?: Partial<TripInputData>) => {
      if (!trip) return;

      setLoading(true);
      setError(null);
      setUpgradeRequired(false);

      try {
        const res = await fetch("/api/trip/regenerate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tripId: trip.id,
            feedback,
            adjustments,
            originalInput: trip.input,
          }),
        });

        if (!res.ok) {
          const err: ApiError = await res.json();
          throw new Error(err.error || "Failed to regenerate trip");
        }

        const data: TripResponse = await res.json();
        setTrip(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong");
      } finally {
        setLoading(false);
      }
    },
    [trip]
  );

  const reset = useCallback(() => {
    setTrip(null);
    setError(null);
    setLoading(false);
    setUpgradeRequired(false);
  }, []);

  return { trip, loading, error, upgradeRequired, generateTrip, regenerateTrip, reset };
}
