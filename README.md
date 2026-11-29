# GridPulse

[Open the dashboard](https://grid-pulse-three.vercel.app/)

GridPulse tracks electricity demand on the Texas grid. I built it to follow the data from the EIA API all the way to a dashboard, and to see how a model I trained stacks up against ERCOT's day-ahead forecast and a simple 24-hour baseline.

## Dashboard

| Page | What you can see |
| --- | --- |
| [Overview](https://grid-pulse-three.vercel.app/) | The latest reported demand, actual demand versus forecast over 24 hours, 7 days, or 30 days, and a CSV download for the selected range. |
| [Demand Patterns](https://grid-pulse-three.vercel.app/demand-patterns) | Hourly demand, daily and monthly averages, and the highest-demand hours in the last 30-day window. |
| [Forecast Performance](https://grid-pulse-three.vercel.app/forecast-performance) | Forecast errors for ERCOT, the 24-hour baseline, and the GridPulse model, with timestamps for the latest evaluated hour and the last publish. |

## How the data gets there

The Python job pulls ERCOT demand and day-ahead forecasts from the EIA API. Pandas puts both series into one row per UTC hour. PostgreSQL uses that timestamp as the key, so loading an hour again can fill in a late reading or apply a revision without duplicating the row. The dashboard reads from Neon PostgreSQL and displays timestamps in Central time.

GitHub Actions schedules the job at minute 17 of each hour. Each run rechecks the current UTC date and the previous two, then publishes a new forecast backtest. The Forecast Performance page checks for new results every minute while it’s open. The latest available hour depends on when EIA publishes it and when the job runs.

## The forecast experiment

The baseline predicts the demand recorded 24 hours earlier. The XGBoost model predicts a correction to that baseline using Texas-local calendar features and demand from 24, 48, 72, and 168 hours earlier. Training uses the earliest 80% of eligible hours and evaluates on the remaining 20%.

Forecast Performance compares mean absolute error in megawatts on hours where all three forecasts can be compared. The GridPulse results are a historical backtest.

## Run locally

You’ll need Python 3.11, Node.js 20.9 or newer, PostgreSQL with the `psql` client, and an [EIA API key](https://www.eia.gov/opendata/register.php). Create an empty development database and set `DATABASE_URL` in your shell before running these commands. Copy `.env.example` to `.env` and add your EIA key there.

```bash
python3.11 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
psql -X -v ON_ERROR_STOP=1 --dbname "$DATABASE_URL" -f sql/schema.sql
python src/gridpulse/load_batch.py --recent
```

To load a specific window, replace `--recent` with `--start YYYY-MM-DD --end YYYY-MM-DD`. Dates are UTC. Load at least a week of consecutive recent readings before running the backtest so the latest hour has a full set of lag features.

```bash
python src/gridpulse/modeling/refresh_backtest.py
cd dashboard
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Forecast Performance uses the saved CSV until the database has a published backtest.

## Where to look in the repo

- [Python pipeline](src/gridpulse) for extraction, cleaning, loading, and model training.
- [SQL](sql) for the schema, batch loading, analysis queries, and forecast publishing.
- [Next.js dashboard](dashboard) for the pages and API routes.
- [Hourly workflow](.github/workflows/refresh-hourly.yml) for the schedule and manual backfills. It uses `EIA_API_KEY` and `DATABASE_URL` from GitHub Actions secrets. The production dashboard runs on Vercel with a read-only database login.
