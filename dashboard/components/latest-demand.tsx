"use client";

import { useEffect, useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { fetchDemandReadings, type DemandReading } from "../lib/demand-readings";

const texasTime = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Chicago",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZoneName: "short",
});

export function LatestDemand() {
  const [readings, setReadings] = useState<DemandReading[] | null | undefined>(undefined);
  const reading = readings?.at(-1);
  const chartRows = readings?.map((row) => ({
    time: Date.parse(row.timestamp),
    demand: row.demand,
  }));
  const ticks = chartRows?.filter((_, index) => (chartRows.length - 1 - index) % 6 === 0)
    .map(({ time }) => time);

  useEffect(() => {
    const controller = new AbortController();

    async function loadReadings() {
      try {
        setReadings(await fetchDemandReadings("24h", controller.signal));
      } catch {
        if (!controller.signal.aborted) {
          setReadings(null);
        }
      }
    }

    void loadReadings();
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
            {readings === undefined ? "Loading latest reading…" : "Latest reading unavailable."}
          </p>
        )}
      </div>
      {chartRows && chartRows.length > 1 && (
        <>
          <h3 className="mt-5 text-sm font-medium">Demand over the last 24 reported hours</h3>
          <div className="mt-2 h-52">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartRows} accessibilityLayer>
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis
                  dataKey="time"
                  type="number"
                  domain={["dataMin", "dataMax"]}
                  ticks={ticks}
                  tickFormatter={(time) => texasTime.format(time)}
                  minTickGap={36}
                  tick={{ fill: "var(--muted)", fontSize: 11 }}
                />
                <YAxis
                  domain={["auto", "auto"]}
                  tickFormatter={(demand) => `${Math.round(demand / 1000)}k`}
                  tick={{ fill: "var(--muted)", fontSize: 11 }}
                />
                <Tooltip labelFormatter={(time) => texasTime.format(Number(time))} />
                <Line dataKey="demand" name="Demand (MW)" stroke="var(--chart-actual)" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </section>
  );
}
