"use client";

import { useEffect, useMemo, useState } from "react";
import { Download, Zap } from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { DashboardNav } from "../components/dashboard-nav";
import { LatestDemand } from "../components/latest-demand";
import { ThemeToggle } from "../components/theme-toggle";
import { fetchDemandReadings, type DemandReading } from "../lib/demand-readings";

const rangeHours = { "24H": 24, "7D": 168, "30D": 720 };
const hourMs = 60 * 60 * 1000;
const ranges = ["24H", "7D", "30D"] as const;
const series = [
  { key: "demand", label: "Actual demand", color: "var(--chart-demand-overview)" },
  { key: "forecast", label: "ERCOT forecast", color: "var(--chart-ercot)" },
] as const;

type Range = (typeof ranges)[number];

const texasDate = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Chicago",
  dateStyle: "medium",
});
const texasHour = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Chicago",
  month: "short",
  day: "numeric",
  hour: "numeric",
  timeZoneName: "short",
});
const megawatts = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

function rangeData(readings: DemandReading[], range: Range) {
  const latest = readings.at(-1);
  if (!latest) {
    return { rows: [], points: [], ticks: [], peak: undefined };
  }

  const lastTime = Date.parse(latest.timestamp);
  const cutoff = lastTime - rangeHours[range] * hourMs;
  const rows = readings.filter((row) => Date.parse(row.timestamp) > cutoff);
  const byTime = new Map(rows.map((row) => [Date.parse(row.timestamp), row]));
  const points = [];

  // Keep missing hours visible as gaps.
  for (let time = Date.parse(rows[0].timestamp); time <= lastTime; time += hourMs) {
    const row = byTime.get(time);
    points.push({ time, demand: row?.demand ?? null, forecast: row?.forecast ?? null });
  }

  const tickHours = { "24H": 6, "7D": 24, "30D": 120 }[range];
  const ticks = points.filter(({ time }) => (lastTime - time) % (tickHours * hourMs) === 0)
    .map(({ time }) => time);
  const peak = rows.reduce((highest, row) => row.demand > highest.demand ? row : highest);
  return { rows, points, ticks, peak };
}

export default function Home() {
  const [readings, setReadings] = useState<DemandReading[]>([]);
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState<Range>("7D");
  const [visible, setVisible] = useState({ demand: true, forecast: true });
  const { rows, points, ticks, peak } = useMemo(() => rangeData(readings, range), [readings, range]);
  const latest = readings.at(-1);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        setReadings(await fetchDemandReadings("30d", controller.signal));
      } catch {
        if (!controller.signal.aborted) {
          setReadings([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void load();
    return () => controller.abort();
  }, []);

  const selectedPeriod = latest && rows.length > 0
    ? texasDate.formatRange(new Date(rows[0].timestamp), new Date(latest.timestamp))
    : null;
  const comparisons = rows.flatMap(({ demand, forecast }) => (
    forecast === null ? [] : [Math.abs(demand - forecast)]
  ));
  const ercotMae = comparisons.length > 0
    ? comparisons.reduce((total, error) => total + error, 0) / comparisons.length
    : null;
  const csv = [
    "timestamp,demand,forecast",
    ...rows.map(({ timestamp, demand, forecast }) => `${timestamp},${demand},${forecast ?? ""}`),
  ].join("\n");

  return (
    <main className="min-h-screen">
      <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
        <header className="mb-6 flex flex-wrap items-start justify-between gap-x-4 gap-y-3 sm:flex-nowrap">
          <div>
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--accent-border)] bg-[var(--accent-surface)] text-[var(--accent)]">
                <Zap size={20} aria-hidden="true" />
              </span>
              <h1 className="text-3xl font-semibold tracking-tight">GridPulse</h1>
              <span className="rounded-full border border-[var(--border)] px-2.5 py-1 text-xs text-[var(--muted)]">
                ERCOT
              </span>
            </div>
            <p className="mt-2 text-sm text-[var(--muted)]">Texas Grid Intelligence</p>
            <p className="mt-4 max-w-2xl text-sm leading-6 text-[var(--muted)]">
              Explore hourly electricity demand and forecasts for the Texas grid.
            </p>
          </div>
          <ThemeToggle />
        </header>

        <DashboardNav />
        <LatestDemand reading={latest} loading={loading} />

        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div role="group" aria-label="Demand chart range" className="flex w-fit rounded-lg border border-[var(--border)] p-1">
            {ranges.map((option) => (
              <button
                type="button"
                key={option}
                aria-pressed={range === option}
                onClick={() => setRange(option)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  range === option
                    ? "bg-[var(--accent-surface)] text-[var(--accent)]"
                    : "text-[var(--muted)] hover:text-[var(--foreground)]"
                }`}
              >
                {option}
              </button>
            ))}
          </div>
          {selectedPeriod && (
            <p className="text-xs text-[var(--muted)]" aria-live="polite">
              Texas time · {selectedPeriod} · {rows.length} hourly readings
            </p>
          )}
        </div>

        {peak && (
          <dl className="mb-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-4">
              <dt className="text-sm text-[var(--muted)]">Peak Demand</dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums">{megawatts.format(peak.demand)} MW</dd>
              <dd className="mt-1 text-xs text-[var(--muted)]">{texasHour.format(new Date(peak.timestamp))}</dd>
            </div>
            <div className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-4">
              <dt className="text-sm text-[var(--muted)]">ERCOT Forecast MAE</dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums">
                {ercotMae === null ? "Unavailable" : `${megawatts.format(ercotMae)} MW`}
              </dd>
              <dd className="mt-1 text-xs text-[var(--muted)]">{comparisons.length} comparable hours</dd>
            </div>
          </dl>
        )}

        <section className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-medium">Demand &amp; Forecasts</h2>
              <p className="mt-1 text-xs text-[var(--muted)]">
                Actual demand and ERCOT&apos;s day-ahead forecast · Texas time
              </p>
            </div>
            {rows.length > 0 && (
              <a
                className="flex items-center gap-2 rounded-md border border-[var(--border)] px-3 py-1.5 text-xs font-medium text-[var(--muted)] hover:text-[var(--foreground)]"
                href={`data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`}
                download={`ercot-demand-${range.toLowerCase()}.csv`}
              >
                <Download size={14} aria-hidden="true" /> Export CSV
              </a>
            )}
          </div>

          {rows.length === 0 ? (
            <p className="mt-5 text-sm text-[var(--muted)]">
              {loading ? "Loading hourly demand…" : "Hourly demand data is unavailable."}
            </p>
          ) : (
            <>
              <div className="mt-5 flex flex-wrap gap-2">
                {series.map(({ key, label, color }) => (
                  <button
                    type="button"
                    key={key}
                    aria-pressed={visible[key]}
                    onClick={() => setVisible((current) => ({ ...current, [key]: !current[key] }))}
                    className={`flex items-center gap-2 rounded-md border border-[var(--border)] px-3 py-1.5 text-xs ${
                      visible[key] ? "text-[var(--foreground)]" : "text-[var(--muted)]"
                    }`}
                  >
                    <span className="h-2 w-2 rounded-full" style={{ background: color }} />
                    {label}
                  </button>
                ))}
              </div>
              <div className="mt-4 h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={points} margin={{ top: 25, right: 15, bottom: 5 }} accessibilityLayer>
                    <CartesianGrid stroke="var(--border)" vertical={false} />
                    <XAxis dataKey="time" type="number" domain={["dataMin", "dataMax"]} ticks={ticks}
                      tickFormatter={(time) => (range === "24H" ? texasHour : texasDate).format(time)}
                      minTickGap={32} tick={{ fill: "var(--muted)", fontSize: 11 }} />
                    <YAxis width={54} domain={["auto", "auto"]} tick={{ fill: "var(--muted)", fontSize: 11 }}
                      tickFormatter={(value) => `${Math.round(value / 1000)}k`} />
                    <Tooltip
                      contentStyle={{ background: "var(--card)", borderColor: "var(--border)", color: "var(--foreground)" }}
                      labelFormatter={(time) => texasHour.format(Number(time))}
                      formatter={(value) => `${megawatts.format(Number(value))} MW`}
                    />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    {peak && visible.demand && (
                      <ReferenceDot
                        x={Date.parse(peak.timestamp)} y={peak.demand} r={4}
                        fill="var(--chart-demand-overview)" stroke="var(--card)"
                        label={{ value: `Peak ${megawatts.format(peak.demand)} MW`, position: "top", fill: "var(--muted)", fontSize: 11 }}
                      />
                    )}
                    {series.filter(({ key }) => visible[key]).map(({ key, label, color }) => (
                      <Line key={key} type="monotone" dataKey={key} name={label}
                        stroke={color} strokeWidth={2} strokeDasharray={key === "forecast" ? "5 4" : undefined}
                        dot={points.length === 1} isAnimationActive={false} />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
        </section>

        <footer className="mt-10 border-t border-[var(--border)] py-6 text-xs text-[var(--muted)]">
          GridPulse · Texas Grid Intelligence
        </footer>
      </div>
    </main>
  );
}
