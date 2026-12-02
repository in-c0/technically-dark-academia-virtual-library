"""Build read-only bookstore indexes from the local ministry CSV and magOSM extract."""
import csv
import hashlib
import ipaddress
import json
import math
import re
import sys
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path
from urllib.parse import urlencode, urlsplit

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "content" / "places"
SOURCE = ROOT / "sources" / "france"
MINISTRY = "https://www.data.gouv.fr/datasets/base-des-librairies-en-france/"
MAGOSM = "https://www.data.gouv.fr/datasets/localisations-des-magasins-dans-openstreetmap/"
OPEN_LICENCE = "https://www.data.gouv.fr/pages/legal/licences/etalab-2-0"
OSM_LICENCE = "https://www.openstreetmap.org/copyright"


def fold(text):
    decomposed = unicodedata.normalize("NFKD", text.casefold())
    plain = "".join(char for char in decomposed if not unicodedata.combining(char))
    return " ".join(re.findall(r"[^\W_]+", plain))


def write(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


def map_search(query):
    return "https://www.google.com/maps/search/?" + urlencode({"api": 1, "query": query})


def website(value):
    if not value or any(char.isspace() for char in value) or "\\" in value:
        return None
    try:
        parsed = urlsplit(value)
        host = parsed.hostname
        if parsed.scheme not in {"http", "https"} or not host or "." not in host:
            return None
        if parsed.username is not None or parsed.password is not None or parsed.port not in {None, 80, 443}:
            return None
        if host.endswith((".local", ".localhost", ".example", ".test", ".invalid", ".internal")):
            return None
        try:
            if not ipaddress.ip_address(host).is_global:
                return None
        except ValueError:
            pass
        return value
    except ValueError:
        return None


def ministry(csv_path):
    grouped = {}
    with csv_path.open(encoding="utf-8-sig", newline="") as stream:
        rows = list(csv.DictReader(stream, delimiter=";"))
    for raw in rows:
        row = {key.strip(): value.strip() for key, value in raw.items()}
        name, city, postcode = row["librairie"], row["Commune"], row["Code_postal"]
        key = (fold(name), row["code_commune"], postcode)
        if not all(key) or not city:
            raise ValueError(f"Missing location data: {row}")
        if key not in grouped:
            grouped[key] = {
                "id": "fr-mc-" + hashlib.sha256("|".join(key).encode()).hexdigest()[:18],
                "kind": "bookshop", "name": name, "country": "FR", "city": city,
                "communeCode": row["code_commune"], "postcode": postcode,
                "department": row["Departement"], "region": row["Region"],
                "locationPrecision": "commune_postcode", "assortments": [], "labels": [],
                "sourceRows": 0,
                "mapUrl": map_search(f"{name}, {postcode} {city}, France")
            }
        place = grouped[key]
        place["sourceRows"] += 1
        for value, field in ((row["assortiment"], "assortments"), (row["label"], "labels")):
            if value and value not in place[field]:
                place[field].append(value)
    return len(rows), sorted(grouped.values(), key=lambda place: (place["region"], fold(place["city"]), fold(place["name"])))


def meters(a, b):
    mean_latitude = math.radians((a[1] + b[1]) / 2)
    return 111_195 * math.hypot((a[0] - b[0]) * math.cos(mean_latitude), a[1] - b[1])


def magosm(geojson_path):
    raw = json.loads(geojson_path.read_text(encoding="utf-8"))
    features = raw["features"]
    if raw.get("numberMatched") != len(features) or raw.get("numberReturned") != len(features):
        raise ValueError("Incomplete magOSM export")
    records = {}
    for feature in features:
        p = feature["properties"]
        name = (p.get("name") or "").strip()
        osm_type = p["osm_type"]
        if not fold(name) or p["shop"] != "books" or osm_type not in {"node", "way", "relation"}:
            continue
        lon, lat = feature["geometry"]["coordinates"]
        if not (41 <= lat <= 52 and -6 <= lon <= 10):
            raise ValueError("Expected a metropolitan France coordinate")
        identifier = f'{osm_type}/{p["osm_id"]}'
        address = " ".join(filter(None, [p.get("addr-housenumber"), p.get("addr-street")]))
        links = (website(p.get(key)) for key in ("website", "contact-website", "url"))
        records[identifier] = {
            "id": "osm-" + identifier.replace("/", "-"),
            "kind": "bookshop", "name": name, "country": "FR",
            "latitude": lat, "longitude": lon, "locationPrecision": "mapped_point",
            "address": address or None, "city": p.get("addr-city"), "postcode": p.get("addr-postcode"),
            "websiteUrl": next((url for url in links if url), None),
            "mapUrl": f"https://www.openstreetmap.org/{identifier}",
            "sourceUpdatedAt": p.get("osm_timestamp")
        }
    named = sorted(records.values(), key=lambda place: (
        not bool(place["websiteUrl"]), not bool(place["address"]), place["id"]
    ))
    kept = []
    grids = defaultdict(list)
    for place in named:
        point = (place["longitude"], place["latitude"])
        x, y = (math.floor(value * 1000) for value in point)
        name = fold(place["name"])
        neighbors = (
            earlier for dx in (-1, 0, 1) for dy in (-1, 0, 1)
            for earlier in grids.get((name, x + dx, y + dy), ())
        )
        if any(meters(point, earlier) <= 45 for earlier in neighbors):
            continue
        grids[(name, x, y)].append(point)
        kept.append(place)
    return raw["timeStamp"], len(features), len(named), sorted(kept, key=lambda place: (fold(place["name"]), place["id"]))


def main():
    csv_path = SOURCE / "fr-ministry-original.csv"
    geojson_path = Path(sys.argv[1])
    output_dir = Path(sys.argv[2]) if len(sys.argv) > 2 else DATA
    output_dir.mkdir(parents=True, exist_ok=True)
    raw_count, fr_ministry = ministry(csv_path)
    queried_at, feature_count, named_count, fr_osm = magosm(geojson_path)
    if len(fr_ministry) < 2000 or len(fr_osm) < 2000:
        raise ValueError("Expected at least 2,000 usable locations in each France index")

    write(output_dir / "fr-ministry.json", {
        "source": MINISTRY, "license": OPEN_LICENCE,
        "attribution": "Ministère de la Culture · Base des librairies en France · mise à jour du 20 avril 2026",
        "sourceUpdatedAt": "2026-04-20", "places": fr_ministry
    })
    write(output_dir / "fr-openstreetmap.json", {
        "source": MAGOSM, "license": OSM_LICENCE,
        "attribution": "© OpenStreetMap contributors · ODbL · extract via magOSM",
        "retrievedAt": queried_at, "places": fr_osm
    })
    write(output_dir / "bookshop-coverage.json", {
        "ministry": {"rawRows": raw_count, "normalizedEntries": len(fr_ministry),
                     "communes": len({place["communeCode"] for place in fr_ministry})},
        "openstreetmap": {"rawFeatures": feature_count, "namedFeatures": named_count,
                          "mappedStores": len(fr_osm),
                          "websiteListed": sum(bool(place["websiteUrl"]) for place in fr_osm),
                          "streetListed": sum(bool(place["address"]) for place in fr_osm),
                          "nearbySameNameRecordsSuppressed": named_count - len(fr_osm)},
        "overlap": "The France datasets overlap. Do not add their counts or automatically join them by name."
    })


if __name__ == "__main__":
    main()
