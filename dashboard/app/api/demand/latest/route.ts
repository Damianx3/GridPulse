import { connection } from "next/server";
import { demandDatabase } from "../../../../lib/demand-database";

const headers = { "Cache-Control": "no-store" };

export async function GET() {
  await connection();

  try {
    const pool = demandDatabase();
    if (pool) {
      const { rows } = await pool.query<{ timestamp: Date; demand: number }>(`
        SELECT timestamp, demand
        FROM ercot_demand_forecast
        WHERE demand IS NOT NULL
        ORDER BY timestamp DESC
        LIMIT 1
      `);
      return Response.json({ reading: rows[0] ?? null }, { headers });
    }
  } catch {
    console.error("GridPulse could not read the latest actual demand");
  }

  return Response.json({ reading: null }, { headers, status: 503 });
}
