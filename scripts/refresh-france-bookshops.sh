#!/usr/bin/env sh
set -eu
ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
TMP=$(mktemp)
trap 'rm -f "$TMP"' EXIT HUP INT TERM
sh "$ROOT/sources/france/fetch-fr-osm.sh" "$TMP"
python3 "$ROOT/sources/france/refresh-france-bookshops.py" "$TMP"
