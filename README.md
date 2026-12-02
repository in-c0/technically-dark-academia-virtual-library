# Technically Dark Academia — Virtual Library

A virtual bookshop and library where curiosity becomes an explorable place.

## Current product direction (2026-12-02)

**Read these before continuing the work session.** The production discovery experience must prioritize real contemporary books, bestseller/new-release curation, and diverse current academic research, not fictional reading fixtures or address-directory size. The original fixtures remain explicitly fictional interaction tests.

- [Product experience vision (original conversation design)](docs/PRODUCT_EXPERIENCE_VISION_2026-12-02.md)
- [Real-world experiences, spatial composition and arrival routing](docs/REAL_WORLD_SPACES_AND_ARRIVAL.md) — current proposed acceptance criteria, venue capability ladder, and first-visit/resume rules.

- [Experience import, expansion & arrival engine](docs/EXPERIENCE_IMPORT_EXPANSION_ARRIVAL.md) — consolidated subsequent design; spatial experience ladder, real-world expansion, five arrival modes and content composition.
- [Global Virtual Venue Network](docs/GLOBAL_VIRTUAL_VENUE_NETWORK.md) — **required CareerUniverse interactive-globe reference**, verified virtual-venue eligibility, interactions and acceptance criteria.

The existing prototype description below is not evidence that these new requirements are implemented.

## v2 implementation (2026-12-02)

Live: https://tda-virtual-library.pages.dev · spec and status: [docs/V2_SPEC.md](docs/V2_SPEC.md) · reference ledger: [docs/BORROW.md](docs/BORROW.md)

- **Arrival:** photoreal hall plate (`assets/env/`, Higgsfield Nano Banana 2.1) with today's most-opened real covers standing on the front table in WebGL (`hero.js`). Deep links skip it.
- **Book Hall / Research Wing / Living World** in one screen (`app.js`, `world.js`); every book and paper opens a Living Shelf.
- **Data:** `scripts/build-data.mjs` (shared collector `lib/collect.mjs`) pulls Open Library + OpenAlex into `data/snapshot.json` and `data/living.json` on every Pages build. Worker `tda-refresh` (`worker/`, cron 19:17 UTC) triggers a fresh production build daily. A collapsed pull keeps the committed snapshot.
- **Check:** `python3 -m http.server 8811` then `python3 scripts/judge.py http://localhost:8811/` (3 viewports, recounts, covers, Living Shelf, globe, deep links, console).
- The source-led directory app built earlier today (U.S./France library & bookshop directories, My study) is served at `/classic/`, built by `scripts/build-site.mjs` inside `scripts/build.sh`.

## Directory app (/classic/)

From the repository root, run `python -m http.server 8000` and open <http://localhost:8000>. The reader has five original fictional volumes with opening passages, marginalia and related reading threads. Notes can be saved to this browser or downloaded as Markdown.

The real-world directory links nine City of Sydney libraries to their official branch pages and shared catalogue, and Kinokuniya Sydney to its bookshop site. The U.S. directory contains 16,823 public library buildings across 56 jurisdictions, with address-based map links. Stock, borrowing and current hours are handled by the venue. The directory does not imply a partnership or inventory integration.

### Refresh the U.S. directory

Download the FY 2024 CSV archive from the [IMLS Public Libraries Survey](https://www.imls.gov/research-evaluation/surveys/public-libraries-survey-pls) and run `python scripts/import-places.py pls_fy2024_csv.zip`. The importer retains central and branch outlets with street-address fields, excluding temporary closures reported in the survey. It uses survey outlet IDs and generates one file per jurisdiction plus a count index. The snapshot reflects the reporting period and individual venues can change.

## Materials

- [Art direction and everyday-bookshop product anchor](docs/ART_DIRECTION.md): primary visual and browsing principles.
- [Player-facing content pack](docs/CONTENT_PACK.md): draft copy and sample journals.
- [Claude creative handoff](docs/CLAUDE_CREATIVE_HANDOFF.md): implementation review criteria.
- [Existing concept-art set](assets/concept/): everyday bookshop, grand bookshop and living page.
- [Experience and content design v0.1](content/experience-seed-v0.1.md): narrative premise, rooms, first 90 seconds, modes, interaction contracts and MVP checks.
- [Original fictional volume seed data](content/books.seed.json): five fictional **demo reading fixtures (not real books for sale)** with opening passages, marginalia and research threads.
- [Margin Table — reading alcove concept](art/concepts/tda-margin-table-v01.png): additional environment concept for the deep-reading interaction, **not** a functional UI screenshot.
- [Index Alcove — additional environment concept](art/concepts/tda-index-alcove-v01.png): concept illustration for spatial and material direction; **not** a finished game level or asset pack.

## Design commitments

- A functional reading experience matters more than elaborate ambient decoration.
- Readers control the depth of disclosure and own their notes.
- Simulated books, actual bibliographic records and sourced real-world facts are never conflated.
- Keyboard access, legibility, optional low-motion viewing and graceful 2D inspection are first-class requirements.
- UI strings stay in data/localisation files, not baked into art.
- Any future public-domain book text must be verified per work, edition, country, and rights status.

## For implementers

Start with P0 in the current product-direction documents above: genuine contemporary books, dated editorial sources, diverse current research and actual browsing/arrival verification. The existing seed JSON is a fictional interaction fixture only. Follow with the Global Virtual Venue Network using the actual CareerUniverse reference; do not treat directory entries as visitable environments. Keep content loading engine-agnostic and schema versioned. Do not treat the concept illustration as measured architecture or a finished 3D model.

## Rights

Original writing and generated concept imagery are provided here as in-progress project materials. No open-source licence or broad reuse permission is implied by their presence in a public repository; the owner will determine publishing and reuse terms.

## Runnable experience and data refresh

`npm ci && npm run build` creates `dist/`. Run the site locally with `npm run dev`. `npm run verify` validates the current source-linked catalog, research discovery sample, virtual-tour set, and address-directory totals. `python3 scripts/refresh-research.py` refreshes a small OpenAlex discovery sample; review it before publication.

The implementation snapshot and explicit target gaps are in [docs/IMPLEMENTATION_STATUS_2026-12-02.md](docs/IMPLEMENTATION_STATUS_2026-12-02.md). The current collection contains 19 chart-backed editions, 41 research records in ten topic areas, seven verified library tours, and 16,823 separate U.S. public-library address records. These are data counts, not user, return-rate or sales outcomes.
