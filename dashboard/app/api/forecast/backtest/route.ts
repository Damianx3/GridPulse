import { connection } from "next/server";
import { demandDatabase } from "../../../../lib/demand-database";

const headers = { "Cache-Control": "no-store" };
const staleAfterMs = 2 * 60 * 60 * 1000;

export async function GET() {
  await connection();

  try {
    const pool = demandDatabase();
    if (pool) {
      const { rows } = await pool.query<{
        timestamp: Date;
        demand: number;
        forecast: number | null;
        baseline_prediction: number;
        gridpulse_prediction: number;
        published_at: Date;
        latest_actual: Date | null;
      }>(`
        SELECT timestamp, demand, forecast, baseline_prediction, gridpulse_prediction, published_at,
          (SELECT max(timestamp) FROM public.ercot_demand_forecast WHERE demand IS NOT NULL) AS latest_actual
        FROM public.forecast_backtest
        ORDER BY timestamp
      `);

      const latest = rows.at(-1);
      if (latest) {
        const isBehind = latest.latest_actual !== null && latest.timestamp < latest.latest_actual;
        const isOverdue = Date.now() - latest.published_at.getTime() >= staleAfterMs;
        const csv = [
          "timestamp,demand,forecast,baseline_prediction,gridpulse_prediction",
          ...rows.map((row) => [
            row.timestamp.toISOString(), row.demand, row.forecast,
            row.baseline_prediction, row.gridpulse_prediction,
          ].join(",")),
        ].join("\n");
        return new Response(csv, {
          headers: {
            ...headers,
            "Content-Type": "text/csv; charset=utf-8",
            "X-Backtest-Published-At": latest.published_at.toISOString(),
            "X-Backtest-Freshness": isBehind ? "behind" : isOverdue ? "overdue" : "current",
          },
        });
      }
    }
  } catch {
    console.error("GridPulse could not read the published forecast backtest");
  }

  return Response.json({ error: "Forecast backtest unavailable." }, { headers, status: 503 });
}
