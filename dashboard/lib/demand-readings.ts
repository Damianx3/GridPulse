"use client";

import { useEffect, useState } from "react";

export type DemandReading = {
  timestamp: string;
  demand: number;
  forecast: number | null;
};

export async function fetchDemandReadings(window: "24h" | "30d" | "12m", signal: AbortSignal) {
  const response = await fetch(`/api/demand/history?window=${window}`, { signal });
  if (!response.ok) {
    throw new Error("Demand readings unavailable");
  }
  const data: { readings: DemandReading[] } = await response.json();
  return data.readings;
}

export function useDemandReadings(window: "24h" | "30d" | "12m", refreshIntervalMs: number) {
  const [readings, setReadings] = useState<DemandReading[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    let refreshing = false;

    async function refresh() {
      if (refreshing || document.visibilityState !== "visible") return;
      refreshing = true;
      try {
        const nextReadings = await fetchDemandReadings(window, controller.signal);
        if (!controller.signal.aborted) setReadings(nextReadings);
      } catch {
        // Keep the last successful readings while the next refresh retries.
      } finally {
        refreshing = false;
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void refresh();
    const timer = setInterval(refresh, refreshIntervalMs);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [window, refreshIntervalMs]);

  return { readings, loading };
}
