"""Refresh a small, source-attributed research discovery feed from OpenAlex.

OpenAlex records are discovery metadata, not a peer-review verdict. This script
keeps only recent works for which OpenAlex lists an open-access location and
stores the query, retrieval date, OpenAlex ID, DOI and source URL for auditing.
It deliberately does not copy abstracts or full text.
"""
from __future__ import annotations

import json
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "content" / "research" / "frontiers.json"
API = "https://api.openalex.org/works"
DOCS = "https://docs.openalex.org/api-entities/works"
FROM = "2024-01-01"
LIMIT = 5
FIELDS = ",".join((
    "id", "doi", "title", "publication_year", "publication_date", "authorships",
    "type", "cited_by_count", "primary_location", "best_oa_location", "open_access",
))
DISCIPLINES = [
    {"id": "artificial-intelligence", "name": "Artificial Intelligence", "query": "artificial intelligence reasoning world models"},
    {"id": "life-sciences", "name": "Life Sciences", "query": "regenerative biology cellular reprogramming aging"},
    {"id": "physics-cosmology", "name": "Physics & Cosmology", "query": "quantum information cosmology physics"},
    {"id": "materials-science", "name": "Materials Science", "query": "advanced materials solid state battery"},
    {"id": "energy", "name": "Energy", "query": "energy storage solar photovoltaics"},
    {"id": "neuroscience", "name": "Neuroscience", "query": "neuroscience brain plasticity cognition"},
    {"id": "mathematics", "name": "Mathematics", "query": "mathematics automated theorem proving"},
    {"id": "climate", "name": "Climate & Earth Systems", "query": "climate change adaptation resilience"},
    {"id": "medicine", "name": "Medicine & Biotechnology", "query": "gene therapy precision medicine"},
    {"id": "society", "name": "Society & Technology", "query": "artificial intelligence labor social inequality"},
]


def fetch(query: str) -> dict:
    params = {
        "search": query,
        "filter": f"from_publication_date:{FROM},to_publication_date:{date.today().isoformat()},open_access.is_oa:true",
        "sort": "publication_date:desc",
        "per-page": str(LIMIT),
        "select": FIELDS,
    }
    req = urllib.request.Request(
        f"{API}?{urllib.parse.urlencode(params)}",
        headers={"User-Agent": "TDA-Virtual-Library/1.0 (metadata discovery; no full text)"},
    )
    with urllib.request.urlopen(req, timeout=30) as response:
        return json.load(response)


def clean(item: dict, discipline: dict) -> dict | None:
    title = (item.get("title") or "").strip()
    oa = item.get("open_access") or {}
    loc = item.get("best_oa_location") or item.get("primary_location") or {}
    source = loc.get("source") or {}
    if not title or not item.get("id") or not oa.get("is_oa"):
        return None
    authors = [
        ((entry.get("author") or {}).get("display_name") or "").strip()
        for entry in item.get("authorships", [])
    ]
    return {
        "id": item["id"].rsplit("/", 1)[-1],
        "title": title,
        "authors": [name for name in authors if name][:8],
        "publicationDate": item.get("publication_date"),
        "year": item.get("publication_year"),
        "type": item.get("type"),
        "doi": item.get("doi"),
        "openAlexUrl": item["id"],
        "sourceName": source.get("display_name"),
        "sourceUrl": source.get("homepage_url"),
        "landingPageUrl": loc.get("landing_page_url"),
        "pdfUrl": loc.get("pdf_url"),
        "openAccessStatus": oa.get("oa_status"),
        "license": loc.get("license"),
        "citedByCount": item.get("cited_by_count", 0),
        "disciplineId": discipline["id"],
        "evidenceNote": "OpenAlex lists an open-access location; verify the copy's terms on the source page.",
    }


def main() -> None:
    collections = []
    for index, discipline in enumerate(DISCIPLINES):
        response = fetch(discipline["query"])
        works = []
        for item in response.get("results", []):
            record = clean(item, discipline)
            if record and record["id"] not in {work["id"] for work in works}:
                works.append(record)
        collections.append({
            **discipline,
            "recordsReturned": len(works),
            "records": works,
        })
        print(f"{discipline['name']}: {len(works)} current records (query hits: {response.get('meta', {}).get('count', 0)})")
        if index < len(DISCIPLINES) - 1:
            time.sleep(1.1)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({
        "schemaVersion": 1,
        "source": "OpenAlex Works API",
        "sourceDocs": DOCS,
        "retrievedOn": date.today().isoformat(),
        "publicationDateFrom": FROM,
        "method": "Ten topical text queries, newest first, max five per topic; OpenAlex marks an open-access location. This is a discovery sample, not a ranking or quality assessment.",
        "totalRecords": sum(len(group["records"]) for group in collections),
        "disciplines": collections,
    }, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {OUT}")


if __name__ == "__main__":
    try:
        main()
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
        raise SystemExit(f"Research refresh failed without replacing the existing snapshot: {exc}")
