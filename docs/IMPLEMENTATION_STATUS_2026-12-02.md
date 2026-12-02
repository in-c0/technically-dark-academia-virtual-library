# Implementation status — 2026-12-02

This is an implementation snapshot, not a claim that the launch targets have been reached. Counts refer to records in this repository, not people or commercial outcomes.

## Available in the current implementation

- A responsive, source-led book hall using 19 edition-level Australian chart records. Each retained record has at least one dated chart evidence reference and verified edition purchase links. One older candidate (`Atomic Habits`) is retained in `excludedRecords` because this snapshot contains no qualifying chart citation. Jacket display permission remains unverified, so no cover images are shown.
- A book inspection panel with edition ISBN, chart provenance, and retailer/publisher routes, plus stable `/book/:id` URLs. Each virtual visit has a stable `/place/:id` URL.
- A dated discovery sample of 41 OpenAlex works across 10 topic areas. These are records marked as having an open-access location, not 41 quality-reviewed articles or proof that every copy is freely reusable.
- Seven source-linked 360° virtual library visits, six in California and one in Qatar. Links open on the official or tour-host page; this site does not claim embedding rights or a partnership.
- A globe drawn from the open `world-atlas` Natural Earth boundaries, with drag, keyboard rotation, zoom, selectable venue markers, and a searchable list. The globe lists only the seven tour-verified venues.
- A separate place directory: 16,823 U.S. public-library address records across 56 jurisdictions plus a small Sydney starting set. Addresses do not represent tour availability, current holdings, or commercial purchase routes.
- A searchable directory also includes 4,025 mapped French bookshop records from an OSM-derived magOSM snapshot (1,880 list a syntactically valid website URL), 3,173 normalized Ministry of Culture records kept as an overlapping but separate index, and seven additional Sydney bookshop branches. Venue-specific OSM map links are included. Listed websites do not guarantee an active shop, inventory, or online checkout.
- Book details can hand off an ISBN to a participating French booksellers' search portal. The portal handles stock and ordering; this does not prove branch-level availability. Australian edition routes remain the retailer/publisher links on each record.
- Device-local saved books and papers, a device-local private note, and share links that let another visitor save a copy of a shared shelf.
- Optional, consent-gated PostHog product analytics. The implementation is designed not to send user notes, search text, email, or item titles. Events include anonymous visits, item saves/opens, venue tours, purchase-link clicks, and share actions. The project uses the existing shared PostHog project and records `product=tda`.
- A reproducible production bundle, source-data checks, and browser E2E runner.

## Not yet delivered or measurable

| Target or feature | Current state |
|---|---|
| 50,000 verified bestseller editions | 19 chart-backed editions in the current snapshot. A larger retailer/industry feed needs a licensed, auditable source and a repeatable import. |
| 2,000 bookstore locations | 4,025 OSM-mapped `shop=books` records are available. They are source-listed locations, not individually checked for current operation; the mapped dataset's freshness is 1 December 2026. 1,880 carry a website URL, not all manually audited or confirmed as direct sellers. The Ministry index overlaps and is not added. |
| Purchase path at 2,000 individual shops | Not reached. All 4,025 records have OSM map-object links; 1,880 list websites, only some with ecommerce. The French ISBN portal and exact Australian edition links provide purchase discovery, not verified branch stock. |
| Real virtual visits | 7 verified library tours. No 2,000-tour source was established. |
| 10+ academic fields | Ten topic areas have a total of 41 discovery records; the topic labels do not imply expert review or exhaustive coverage. |
| Real account sign-up and cross-device sync | Not connected. The shelf and note remain on the visitor's device. |
| Paid products and checkout | No price, entitlements, or checkout are enabled. No price has been selected for this release. |
| D1 / D7 returning users, 2,000 signups, 1,000 returners, 200 paying customers | Not measured yet. These require live consented traffic, account identity, and a billing system. |
| Human E2E observation with 10–20 people | Not conducted. The automated browser run is not a substitute for real participant observation. |
| Cinematic video or photoreal rendered rooms | Not included. The hero uses the repository's existing concept artwork; it is labelled as concept art, not as a rendered product screenshot or a finished virtual environment. |
| Book cover display | Not included because the catalog marks image display permission as unverified. |
| Bookshop/library partnerships | None claimed. |

## Build and refresh

- `npm ci && npm run build` creates the static production output in `dist/`.
- `npm run verify` checks catalog evidence, purchase-link protocols, research records, verified tour entries, separate U.S. library addresses, and both France bookstore sources and attribution.
- `npm run refresh:france-bookshops` fetches a new public magOSM WFS extract and rebuilds the French mapped directory and separate Ministry index. Review counts, timestamps and links before publishing; it has not been run against the live WFS during this turn.
- `npm run judge` runs the local browser E2E script when the host has Playwright and a Chromium browser available. Set `TDA_URL` and `CHROMIUM_PATH` to override its defaults.
- `python3 scripts/refresh-research.py` retrieves a new small OpenAlex discovery snapshot. Review its subject relevance, source routes, and terms before publication.
- Analytics are off when the build environment does not provide `POSTHOG_PUBLIC_KEY` and `POSTHOG_API_HOST`; the site remains usable.

## Evidence and refresh limitations

Book evidence dates and retailer/publisher edition links are stored in `content/catalogue/au-bestsellers-2026-12-02.json`. Research API query definitions and retrieval date are stored in `content/research/frontiers.json` and `scripts/refresh-research.py`. Virtual-tour verification and the original official-source links are in `content/places/virtual-tours.json`. The address directory has a different source and schema under `content/places/`.

Before claiming a metric, use observed event definitions, a unique human-visitor/account definition, and a stated cohort window. D1 and D7 are separate return measures; visits alone do not prove registration, purchases, or a returning human.
