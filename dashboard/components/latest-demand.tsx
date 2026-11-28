import type { DemandReading } from "../lib/demand-readings";

const texasTime = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Chicago",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZoneName: "short",
});

export function LatestDemand({ reading, loading }: {
  reading: DemandReading | undefined;
  loading: boolean;
}) {
  return (
    <section className="my-5 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-surface)] p-4 text-[var(--foreground)]">
      <h2 className="text-sm font-medium text-[var(--accent)]">Latest reported demand</h2>
      <div aria-live="polite">
        {reading ? (
          <>
            <p className="mt-1 text-2xl font-semibold tabular-nums">
              {reading.demand.toLocaleString("en-US")} MW
            </p>
            <p className="mt-1 text-sm text-[var(--muted)]">
              EIA hourly reading for{" "}
              <time dateTime={reading.timestamp}>{texasTime.format(new Date(reading.timestamp))}</time>
            </p>
          </>
        ) : (
          <p className="mt-1 text-sm text-[var(--muted)]">
            {loading ? "Loading latest reading…" : "Latest reading unavailable."}
          </p>
        )}
      </div>
    </section>
  );
}
