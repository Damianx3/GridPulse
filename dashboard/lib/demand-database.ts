import { Pool } from "pg";

let pool: Pool | undefined;

export function demandDatabase() {
  if (!process.env.DATABASE_URL && !process.env.PGDATABASE) {
    return undefined;
  }

  pool ??= new Pool({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 3000,
    statement_timeout: 3000,
    max: 3,
  }).on("error", () => console.error("GridPulse PostgreSQL connection lost"));

  return pool;
}
