import { connection } from "next/server";
import { demandDatabase } from "../../../../lib/demand-database";

const headers = { "Cache-Control": "no-store" };
const intervals = {
  "24h": "24 hours",
  "30d": "720 hours",
  "12m": "12 months",
};

export async function GET(request: Request) {
  await connection();
  const window = new URL(request.url).searchParams.get("window");
  if (window !== "24h" && window !== "30d" && window !== "12m") {
    return Response.json({ error: "Choose window=24h, window=30d, or window=12m." }, { headers, status: 400 });
  }

  try {
    const pool = demandDatabase();
    if (pool) {
      const { rows } = await pool.query<{ timestamp: Date; demand: number; forecast: number | null }>(
        `SELECT timestamp, demand, forecast
         FROM ercot_demand_forecast
         WHERE demand IS NOT NULL
           AND timestamp > (
             SELECT max(timestamp)
             FROM ercot_demand_forecast
             WHERE demand IS NOT NULL
           ) - $1::interval
         ORDER BY timestamp`,
        [intervals[window]],
      );
      return Response.json({ readings: rows }, { headers });
    }
  } catch {
    console.error("GridPulse could not read hourly demand history");
  }

  return Response.json({ error: "Demand readings unavailable." }, { headers, status: 503 });
}
