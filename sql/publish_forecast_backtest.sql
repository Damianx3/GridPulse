\set ON_ERROR_STOP on
BEGIN;

CREATE TABLE IF NOT EXISTS public.forecast_backtest (
    timestamp TIMESTAMPTZ PRIMARY KEY,
    demand INTEGER NOT NULL,
    forecast INTEGER,
    baseline_prediction DOUBLE PRECISION NOT NULL,
    gridpulse_prediction DOUBLE PRECISION NOT NULL,
    published_at TIMESTAMPTZ NOT NULL DEFAULT transaction_timestamp()
);

CREATE TEMP TABLE backtest_batch (LIKE public.forecast_backtest INCLUDING ALL) ON COMMIT DROP;
\copy backtest_batch (timestamp, demand, forecast, baseline_prediction, gridpulse_prediction) FROM pstdin WITH (FORMAT csv, HEADER MATCH)

LOCK TABLE public.forecast_backtest IN SHARE ROW EXCLUSIVE MODE;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM backtest_batch) THEN
        RAISE EXCEPTION 'Refusing to publish an empty forecast backtest';
    END IF;

    IF (SELECT max(timestamp) FROM backtest_batch)
        < (SELECT max(timestamp) FROM public.forecast_backtest) THEN
        RAISE EXCEPTION 'Refusing to replace a newer forecast backtest';
    END IF;

    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gridpulse_dashboard') THEN
        GRANT SELECT ON public.forecast_backtest TO gridpulse_dashboard;
    END IF;
END $$;

DELETE FROM public.forecast_backtest;
INSERT INTO public.forecast_backtest (timestamp, demand, forecast, baseline_prediction, gridpulse_prediction)
SELECT timestamp, demand, forecast, baseline_prediction, gridpulse_prediction
FROM backtest_batch;

COMMIT;
