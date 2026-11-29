import os
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

import pandas as pd


def psql(command, **kwargs):
    args = ["psql", "-X", "--no-password", "-v", "ON_ERROR_STOP=1"]
    if database_url := os.environ.get("DATABASE_URL"):
        args.extend(["--dbname", database_url])
    result = subprocess.run([*args, *command], **kwargs)
    if result.returncode:
        raise SystemExit(result.returncode)


def main():
    root = Path(__file__).resolve().parents[3]
    source = root / "dashboard/public/ercot_demand_forecast_clean.csv"

    with TemporaryDirectory(prefix="gridpulse-backtest-") as directory:
        batch = Path(directory)
        recent = batch / "neon.csv"
        training = batch / "training.csv"
        predictions = batch / "predictions.csv"

        with recent.open("w") as csv_file:
            psql(
                ["-c", """COPY (
                    SELECT timestamp, demand, forecast
                    FROM public.ercot_demand_forecast
                    WHERE timestamp >= '2025-01-01T00:00:00Z'
                    ORDER BY timestamp
                ) TO STDOUT WITH (FORMAT CSV, HEADER)"""],
                stdout=csv_file,
            )

        archive = pd.read_csv(source, index_col="timestamp")
        current = pd.read_csv(recent, index_col="timestamp")
        if current.empty or current["demand"].isna().all():
            raise SystemExit("PostgreSQL has no reported demand to evaluate")

        for dataset in (archive, current):
            dataset.index = pd.to_datetime(dataset.index, utc=True, format="mixed")
        current.combine_first(archive).sort_index().to_csv(training)

        subprocess.run(
            [
                sys.executable, str(root / "src/gridpulse/modeling/train.py"),
                "--input", str(training), "--output", str(predictions),
            ],
            check=True,
        )

        latest_actual = current.index[current["demand"].notna()].max()
        published_hours = pd.read_csv(predictions, usecols=["timestamp"])["timestamp"]
        if pd.to_datetime(published_hours, utc=True).max() < latest_actual:
            raise SystemExit("The backtest does not cover the latest reported demand")

        with predictions.open() as csv_file:
            psql(["-f", str(root / "sql/publish_forecast_backtest.sql")], stdin=csv_file)


if __name__ == "__main__":
    main()
