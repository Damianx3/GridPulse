"use client";

import { useEffect, useState } from "react";

type Reading = {
  timestamp: string;
  demand: number;
};

const texasTime = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Chicago",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZoneName: "short",
});

export function LatestDemand() {
  const [reading, setReading] = useState<Reading | null | undefined>(undefined);

  useEffect(() => {
    const controller = new AbortController();

    async function loadReading() {
      try {
        const response = await fetch("/api/demand/latest", { signal: controller.signal });
        if (!response.ok) {
          throw new Error("Latest demand unavailable");
        }
        const data: { reading: Reading | null } = await response.json();
        setReading(data.reading);
      } catch {
        if (!controller.signal.aborted) {
          setReading(null);
        }
      }
    }

    void loadReading();
    return () => controller.abort();
  }, []);

  return (
    <section className="my-5 rounded-lg border border-neutral-200 p-4 dark:border-neutral-800">
      <h2 className="text-sm font-medium">Latest reported demand</h2>
      <div aria-live="polite">
        {reading ? (
          <>
            <p className="mt-1 text-2xl font-semibold tabular-nums">
              {reading.demand.toLocaleString("en-US")} MW
            </p>
            <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
              EIA hourly reading for{" "}
              <time dateTime={reading.timestamp}>{texasTime.format(new Date(reading.timestamp))}</time>
            </p>
          </>
        ) : (
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            {reading === undefined ? "Loading latest reading…" : "Latest reading unavailable."}
          </p>
        )}
      </div>
    </section>
  );
}
