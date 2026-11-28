-- Pass the cleaned CSV on standard input when running this file with psql.
\set ON_ERROR_STOP on
BEGIN;

CREATE TEMP TABLE hourly_batch (
    timestamp TIMESTAMPTZ PRIMARY KEY,
    demand INTEGER,
    forecast INTEGER
) ON COMMIT DROP;

\copy hourly_batch (timestamp, demand, forecast) FROM pstdin WITH (FORMAT csv, HEADER MATCH)

INSERT INTO ercot_demand_forecast AS stored (timestamp, demand, forecast)
SELECT timestamp, demand, forecast
FROM hourly_batch
WHERE demand IS NOT NULL OR forecast IS NOT NULL
ORDER BY timestamp
ON CONFLICT (timestamp) DO UPDATE SET
    demand = COALESCE(EXCLUDED.demand, stored.demand),
    forecast = COALESCE(EXCLUDED.forecast, stored.forecast)
WHERE (stored.demand, stored.forecast) IS DISTINCT FROM (
    COALESCE(EXCLUDED.demand, stored.demand),
    COALESCE(EXCLUDED.forecast, stored.forecast)
);

COMMIT;
