CREATE TABLE IF NOT EXISTS ercot_demand_forecast (
    timestamp TIMESTAMPTZ PRIMARY KEY,
    demand INTEGER,
    forecast INTEGER
);

-- Forecasts can arrive before measured demand for the same hour.
ALTER TABLE ercot_demand_forecast ALTER COLUMN demand DROP NOT NULL;
