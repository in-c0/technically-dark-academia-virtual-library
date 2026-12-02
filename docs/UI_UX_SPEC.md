# TDA Virtual Library — UI/UX implementation specification

Owner intent (verbatim):
> 실제 서점/도서관에 연결되게 하는거 저번에 하려다가 말았는데 오늘 2000여곳 이상에 연결 가능해?
> 사이트 설계
> 구체적 유저 인터페이스 설계
> 저장소 반영

## Scope and precedence
This specification advances real-world institution discovery into the initial release, superseding the earlier simulated-only launch scope in README. Preserve ART_DIRECTION, original fictional fixtures and creative handoff. No claim of partnership, holdings, live inventory or digital twin without evidence. Target 2,000 unique real institutions, not 2,000 generated pages with invented data. Zero incremental spend. CareerUniverse interactive globe is the reference for global network discovery; inspect its actual implementation before reuse. No low-quality procedural art or substitute 3D. Use existing approved imagery and rights-cleared photographs; cinematic visual quality is an acceptance gate, not a claim of completion.

## Experience architecture
One primary experience per screen, not a SaaS dashboard. Spatial objects are navigation affordances, with equivalent accessible direct navigation. Progressive disclosure; preserve context on back, mode switches and exploration. Guest-first; no login wall. Desktop and mobile parity.

| Route | Experience | Primary action |
|---|---|---|
| / | Entry | Enter library / Resume |
| /library | Spatial exploration | Select shelf, desk, atlas or doorway |
| /shelf/:subject | Book discovery | Pick a book |
| /book/:id | Book inspection | Open available edition |
| /read/:id | Reading room | Read / select passage |
| /atlas | Global institution network | Discover a place |
| /place/:id | Real institution | Visit official catalog/site or available virtual tour |
| /discover/:id | Research and curiosity | Follow question |
| /journal | Personal library | Resume or revisit |
| /research | Research Wing | Discover scholarly materials |

## Screen contracts
### Entry
Full-bleed cinematic bookshop entrance at blue hour, warm interior visible through doorway. Minimal wordmark top left; audio/settings top right. Center/bottom headline “Where shall your curiosity take you?” and Enter, subline “A library without borders.” No pricing, signup or feature cards. Returning guest sees Resume. Audio opt-in, reduced-motion alternative, keyboard focus and fast static fallback. Do not gate entry on video load.

### Library
Eye-level human-scale bookstore, oak shelves, warm lamps and reading alcoves. Main viewport occupies most screen. Hotspots for shelves, desk, world atlas, doors. Hover/focus reveals labels; tap selects; directional movement only where supported. Persistent unobtrusive search, bookmarks, settings. Library / Atlas / Study / Journal navigation; Research Wing accessible through space and direct link. Back restores camera/view and scroll. Quiet mode hides ambient UI and sound.

### Shelf
Breadcrumb and search, subject switcher, book covers with title and author, real edition metadata. Desktop horizontal shelf/cover grid; mobile 2–3 columns. Filters for subject, era, language, author, question and institution when evidence exists. Examples: Philosophy (Republic, Meditations, Utopia), Science (Origin of Species, Dialogue, Chemical History of a Candle), Literature (Frankenstein, Dorian Gray, Pride and Prejudice). Examples are not inventory. Distinguish fictional fixtures. Loading, empty, retry, missing-cover text fallback. Selecting a book opens inspection and back preserves filters.

### Book inspection
Cover, title, author, date/edition, concise description, provenance. Primary action Open Book only for accessible text; otherwise Preview or Find edition. Secondary actions Find physical copy, Find bookshop, save, share. Related ideas as optional progressive disclosure. ISBN-based outbound search where supported, no false availability. Rights and jurisdiction checked per edition.

### Reading room
Centered legible ivory page on dark walnut surroundings; title, back, typography, bookmark, progress and navigation. Read / Explore / Notes modes. Text selection reveals contextual concepts, background, counterarguments, authors, related books and note action. Desktop side panel; mobile bottom sheet; close returns to same passage. Notes and reading position persist locally; export Markdown. No invented quotation or page count. Show actual source and edition. Research threads preserve origin and history.

### World Atlas
CareerUniverse-inspired interactive globe, with accessible list fallback and search for book, institution, city, country. All places / Libraries / Bookshops filters; additional virtual-tour and catalog filters only when verified. Zoom country → city → institution; cluster markers and query viewport, never render all 2,000 markers simultaneously. Desktop map + results panel; mobile map/list toggle and selected-place bottom sheet. Search by book returns verified holdings/sales separately from general institution discovery. Selecting marker shows name, city, type, evidence-backed photo and open-place action. Shareable URLs retain filters/selection. Loading, no results, offline, missing coordinates and failed map states handled. No fabricated globe implementation or placeholder geometry passed off as final quality.

### Place
Breadcrumb country/city, actual rights-cleared hero photo if available, name/type/address, official website, visit planning, catalog link, save/share. Show virtual tour only when verified; distinguish external 360 tour, gallery, and genuine navigable space. Show catalog/holdings/stock only with corresponding evidence and freshness. If absent, omit or explicitly state unavailable. Unclaimed listing label: “Independent directory listing · Not an official partnership.” Optional Manage this bookshop/library claim flow later. Do not use fictional images as real institution photographs. No generic mock inventory. Stable deep link per institution.

### Discovery / Research Wing
Start with question or selected passage. Show a small set of relevant follow-up questions, sources, opposing perspectives, related books and scholarly materials; each selection updates actual results, not fixed cards. Breadcrumb/history and return to original passage. Research Wing supports subject, paper title, author, year, source and access filters; distinguish abstract from full text. Thought Tree integration optional, not launch dependency.

### Journal
Guest-local personal library: resume reading, saved books, notes, discoveries and places to visit. Actual counts only. Account prompt only when sync needed; export and delete controls. No fake progress. Desktop personal shelf; mobile scrollable sections.

## Visual and responsive system
Dark walnut #191713, warm ivory #EEE3CC, antique brass #C8B38B, muted divider #4B4336. Cormorant Garamond headings, Source Serif 4 reading, Inter functional UI (verify licenses and fallbacks). Cinematic real imagery, subtle motion, no gratuitous cards or visual noise. Desktop immersive scene; mobile touch and direct navigation; reading single-column on mobile. Accessible contrast, keyboard, focus, screen-reader labels, reduced motion, touch targets >=44 CSS px. Verify at 390px and 1440px plus intermediate widths. No horizontal overflow.

## Institution data and ingestion
Use permitted sources such as OSM (ODbL attribution and applicable database obligations), official library directories and official institution sites. Open Library for bibliographic metadata; WorldCat public search as outbound discovery, not proof of institution-specific holdings. Trove/Bookshop.org/other providers only under confirmed terms. Respect rate limits, cache and retry. Collect >=3,000 candidates, normalize and deduplicate to >=2,000 validated institutions. Schema: stable id, name, type, address, country, lat/lon, official URL, source URL/source ID, checked_at, verification status, catalog URL, tour URL, image rights/provenance, partnership status. Separate holdings records with ISBN/edition, institution ID, evidence URL, observed_at and availability semantics. Missing values null; no invented values. Validate source, identity and location; link status separately; exclude closed/duplicate/invalid records. Report source counts, duplicates, valid records, link coverage, tour coverage and holdings coverage separately. Do not count branches twice unless physically distinct.

## Launch priorities and acceptance
P0: entry, library, shelf, book inspection, accessible reading fixtures, Atlas with >=2,000 verified unique institutions, place pages, ISBN discovery/outbound links, share URLs, Research Wing discovery. P1: journal sync, institution claims and curator tools. P2: real-time stock, direct transactions and real-space digital twins. Guest local persistence may ship P0.
E2E: guest enters → shelf → book → read → select passage → explore → return; Atlas → search/filter → marker/list → place → verified outbound link; shared place/book URL opens directly; guest saves/resumes; no-data institution displays truthful fallback; mobile and keyboard journeys; verify source attribution, links, unique counts and no fake holdings. Instrument human visits, activation, outbound clicks, shares, return visits separately; bots excluded where feasible. No success claim until real deployment, screenshot inspection and functional tests. 10k human users is a separate growth target, not implied by directory size.

## Implementation handoff
Inspect current branches and existing deployment before changing code; reuse existing CareerUniverse globe where compatible. Consult Project-harness INFRA.md for existing provider configuration without exposing secrets. No paid service or prohibited model API. Implement, test, fix, deploy and report evidence. Record ETA and actual in CVF data/eta-log.jsonl for work exceeding one minute. This document is a specification, not implementation or proof of data collection.
