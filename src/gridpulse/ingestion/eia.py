import argparse
import json
import os
from datetime import date
from pathlib import Path

import requests
from dotenv import load_dotenv


# =========================================================
# CONFIGURATION
# =========================================================

parser = argparse.ArgumentParser(description="Extract hourly ERCOT records from EIA.")
parser.add_argument("--start", required=True, type=date.fromisoformat, help="Start date (YYYY-MM-DD, UTC)")
parser.add_argument("--end", required=True, type=date.fromisoformat, help="End date (YYYY-MM-DD, UTC)")
parser.add_argument(
    "--output",
    required=True,
    type=Path,
    help="Path for the extracted JSON batch",
)
args = parser.parse_args()

if args.start > args.end:
    parser.error("--start must be on or before --end")

load_dotenv()

eia_key = os.getenv("EIA_API_KEY")

if not eia_key:
    raise ValueError("EIA_API_KEY was not found in the environment.")


data_url = (
    "https://api.eia.gov/v2/"
    "electricity/rto/region-data/data/"
)

length = 5000
offset = 0


# =========================================================
# REQUEST PARAMETERS
# =========================================================

data_params = {
    "api_key": eia_key,

    "data[]": "value",

    # Keep UTC as the canonical time source.
    "frequency": "hourly",

    # ERCOT only.
    "facets[respondent][]": "ERCO",

    # Demand + day-ahead demand forecast.
    "facets[type][]": [
        "D",
        "DF",
    ],

    # EIA hourly bounds include the hour. Include the entire requested UTC date.
    "start": f"{args.start.isoformat()}T00",
    "end": f"{args.end.isoformat()}T23",

    "length": length,
    "offset": offset,
    "sort[0][column]": "period",
    "sort[0][direction]": "asc",
    "sort[1][column]": "type",
    "sort[1][direction]": "asc",
}


# =========================================================
# GET TOTAL RECORD COUNT
# =========================================================

data_response = requests.get(
    data_url,
    params=data_params,
    timeout=60,
)

data_response.raise_for_status()

data_info = (
    data_response
    .json()["response"]
)

total_records = int(
    data_info["total"]
)

print(
    f"Total records available: "
    f"{total_records}"
)


# =========================================================
# DOWNLOAD ALL RECORDS
# =========================================================

all_records = []


while offset < total_records:

    data_params["offset"] = (
        offset
    )

    data_response = requests.get(
        data_url,
        params=data_params,
        timeout=60,
    )

    data_response.raise_for_status()

    data_info = (
        data_response
        .json()["response"]
    )

    batch = data_info["data"]

    all_records.extend(batch)

    print(
        f"Downloaded "
        f"{len(all_records)} "
        f"of {total_records} records"
    )

    offset += length


# =========================================================
# VALIDATE DOWNLOAD
# =========================================================

if len(all_records) != total_records:

    raise ValueError(
        f"Expected "
        f"{total_records} records, "
        f"but downloaded "
        f"{len(all_records)}."
    )


# =========================================================
# SAVE RAW DATA
# =========================================================

output_path = args.output
output_path.parent.mkdir(parents=True, exist_ok=True)


with open(
    output_path,
    "w",
) as file:

    json.dump(
        all_records,
        file,
    )


print(
    f"Raw data saved to "
    f"{output_path}"
)
