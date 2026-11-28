import argparse
import os
import subprocess
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from tempfile import mkdtemp


def main():
    parser = argparse.ArgumentParser(
        description="Extract, clean, and load one UTC date window into PostgreSQL."
    )
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--start", type=date.fromisoformat)
    mode.add_argument(
        "--recent",
        action="store_true",
        help="Load today and the preceding two UTC dates.",
    )
    parser.add_argument("--end", type=date.fromisoformat)
    args = parser.parse_args()
    if args.recent:
        if args.end is not None:
            parser.error("--end cannot be used with --recent")
        end = datetime.now(timezone.utc).date()
        start = end - timedelta(days=2)
    else:
        start, end = args.start, args.end
        if end is None:
            parser.error("--start requires --end")
        if start > end:
            parser.error("--start must be on or before --end")

    print(f"Loading UTC dates {start} through {end}", flush=True)
    root = Path(__file__).resolve().parents[2]
    batches = root / "data" / "processed"
    batches.mkdir(parents=True, exist_ok=True)
    batch = Path(mkdtemp(prefix="hourly-batch-", dir=batches))
    raw = batch / "raw.json"
    clean = batch / "hourly.csv"
    print(f"Batch files: {batch}", flush=True)

    subprocess.run(
        [
            sys.executable, str(root / "src/gridpulse/ingestion/eia.py"),
            "--start", start.isoformat(),
            "--end", end.isoformat(),
            "--output", str(raw),
        ],
        cwd=root,
        check=True,
    )
    subprocess.run(
        [
            sys.executable, str(root / "src/gridpulse/processing/clean.py"),
            "--input", str(raw), "--output", str(clean),
        ],
        cwd=root,
        check=True,
    )
    load_command = ["psql", "-X", "--no-password", "-f", str(root / "sql/load_hourly_batch.sql")]
    if database_url := os.environ.get("DATABASE_URL"):
        load_command.extend(["--dbname", database_url])

    with clean.open() as batch_file:
        result = subprocess.run(load_command, stdin=batch_file)
    if result.returncode:
        raise SystemExit(result.returncode)


if __name__ == "__main__":
    main()
