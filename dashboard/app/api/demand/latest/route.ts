import { connection } from "next/server";
import { Pool } from "pg";

const headers = { "Cache-Control": "no-store" };
let pool: Pool | undefined;

export async function GET() {
  await connection();

  if (!process.env.DATABASE_URL && !process.env.PGDATABASE) {
    return Response.json({ reading: null }, { headers, status: 503 });
  }

  try {
    pool ??= new Pool({
      connectionString: process.env.DATABASE_URL,
      connectionTimeoutMillis: 3000,
      statement_timeout: 3000,
      max: 3,
    }).on("error", () => console.error("GridPulse PostgreSQL connection lost"));

    const { rows } = await pool.query<{ timestamp: Date; demand: number }>(`
      SELECT timestamp, demand
      FROM ercot_demand_forecast
      WHERE demand IS NOT NULL
      ORDER BY timestamp DESC
      LIMIT 1
    `);

    return Response.json({ reading: rows[0] ?? null }, { headers });
  } catch {
    console.error("GridPulse could not read the latest actual demand");
    return Response.json({ reading: null }, { headers, status: 503 });
  }
}
