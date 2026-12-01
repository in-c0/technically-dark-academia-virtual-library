"""Build the US public library directory from the official FY 2024 CSV zip."""
import csv
import io
import json
import sys
import zipfile
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "content" / "places"


def write(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


def main(archive):
    states = defaultdict(list)
    ids = set()
    with zipfile.ZipFile(archive) as source:
        with source.open("CSV/pls_fy24_outlet_pud24i.csv") as raw:
            for row in csv.DictReader(io.TextIOWrapper(raw, encoding="cp1252")):
                if row["C_OUT_TY"] not in {"CE", "BR"} or row["STATSTRU"] == "23":
                    continue
                parts = [row[field].strip() for field in ("LIBNAME", "ADDRESS", "CITY", "ZIP")]
                if any(not part or part.startswith("-") for part in parts):
                    continue
                identifier = f'{row["FSCSKEY"]}-{row["FSCS_SEQ"]}'
                if identifier in ids:
                    raise ValueError(f"Duplicate outlet {identifier}")
                ids.add(identifier)
                states[row["STABR"]].append([identifier, *parts])
    if len(ids) < 2000:
        raise ValueError(f"Expected at least 2,000 records; found {len(ids)}")
    ROOT.mkdir(parents=True, exist_ok=True)
    for state, records in sorted(states.items()):
        write(ROOT / f"{state}.json", sorted(records, key=lambda place: (place[2], place[1], place[0])))
    write(ROOT / "index.json", {state: len(records) for state, records in sorted(states.items())})
    print(f"{len(ids):,} physical outlets across {len(states)} jurisdictions")


if __name__ == "__main__":
    main(sys.argv[1])
