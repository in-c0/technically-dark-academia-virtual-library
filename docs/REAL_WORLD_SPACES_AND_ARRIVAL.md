# Real-world experiences, spatial composition & arrival routing

Date: 2026-12-02. Status: proposed implementation requirements, not shipped. Companion to [product vision](PRODUCT_EXPERIENCE_VISION_2026-12-02.md), [art direction](ART_DIRECTION.md) and [creative handoff](CLAUDE_CREATIVE_HANDOFF.md).

## User intent (verbatim)

> 저장소에 그대로 업로드해.
>
> 실제로 존재하는 서점, 도서관들의 경험을 어떻게 가져오고 확장하지?
> 들어오자마자 어느 공간을 보게될지 어떻게 정해지지?

## 1. Experience, not directory

Extract each venue's unique discovery mechanisms, editorial voice, collections, services and culture rather than indiscriminately cloning interiors. A venue may have only a location link, or a rich verified collection. These are not equivalent.

| Venue | Existing experience | TDA extension |
|---|---|---|
| Dymocks | Bestseller/new-release shelves, staff picks, Booklover Top 101 vote | Time- and region-comparable shelves; original ordering retained |
| Books Kinokuniya | Multilingual books, manga, art/design, bookstore culture | Compare reading cultures, languages and editions; explore connected subjects |
| British Library | Special collections, manuscripts, specialist reading rooms, research guides | Cross-institution historical exhibits, timelines, original-vs-modern interpretation |
| New York Public Library | Special collections, exhibitions, digital collections, reading rooms | Curator-guided discovery across connected collections |
| Universities | Discipline-specific holdings, research help, quiet study | Cross-campus research rooms, field-specific learning and evidence trails |
| Independent bookstores | Distinctive curation and local culture | Visit editorially distinct shelves worldwide, discover recommendations and events |
| Local public libraries | Familiarity, borrowing, community services | Find nearby borrowing options and events and continue the same reading journey |

Verified public examples (not integrations): https://www.dymocks.com.au/top101 ; https://www.dymocks.com.au/recommendations ; https://kinokuniya.com.au/pages/about-us ; https://www.bl.uk/collection/explore-the-collection ; https://www.bl.uk/visit/reading-rooms ; https://visitorcenter.nypl.org/ . Academic metadata: https://help.openalex.org/data/works/ ; https://help.openalex.org/data/topics/ .

### Three coexisting spatial families

- Real-world Spaces: actual bookstores/libraries and their attributable public collections, recommendations, services, events, addresses and external access routes. A reconstructed or inspired scene is explicitly labeled; never represent inferred shelves as actual branch stock, or claim partnership.
- TDA Spaces: authored permanent rooms combining the best experience patterns, including Everyday Bookshop (default), Grand Entrance, Research Wing, Great Archive, The Living World, The Unsolved, Personal Study. Grand architecture is aspirational; book visibility takes priority.
- Emergent Spaces: reversible, dynamically assembled collections based on a question, selected work, topic, comparison, time period, or research trail. Materialize semantic shelves first; atmosphere/3D optional. Never generate fake bibliographic records.

A venue can be explored through an authentic published collection without replicating its building. Curated TDA experiences may combine institutions while preserving attribution at item and shelf level. A licensed official virtual tour or verified floor plan can be used if available; otherwise do not imply a digital twin.

### Venue capability ladder

L0 directory: identity, official link and address, as-of date.
L1 discovery: venue-level public curated lists or catalogue links.
L2 title-level bridge: canonical work/edition to venue catalogue/product search, clearly labeled as lookup rather than stock.
L3 source-backed holdings or offer: exact matching edition, source timestamp, explicit availability semantics; no extrapolation from a chain-wide list to branch inventory.
L4 rich experience: verified collection/exhibit/event/curator content and valid external action, licensed visuals if appropriate.
L5 authorized live integration: only with actual permission/API and verification.

Keep counts separate by ladder level; a venue address does not count as a title-specific connection or an integrated experience. A shared library catalogue may cover many branches without proving local stock. Retain the 2,000+ real-world connection objective, report L0 vs L2+ separately, and validate actual title-to-venue journeys.

### Data/adapter contract

Venue(id, name, type, locale, official_url, address, capabilities, provenance, last_verified)
Work(id, title, contributors, subjects, language, canonical_ids)
Edition(id, work_id, ISBN, publisher, date, language, cover_source, rights)
ResearchWork(id, DOI/arXiv/OpenAlex identifiers, version, type, publication_date, topics, evidence_status, source)
Collection(id, venue_id?, title, curator, scope, ranking_method, source_url, as_of, expiry, items[])
AccessRoute(work_or_edition_id, venue_id, kind, url, status, as_of, source)
Space(id, family, layout, shelves, entry_anchors, provenance)
Shelf(id, collection_id?, filter, ordering, source, as_of, reason)
Session(last_space, anchor, reading_position, mode, navigation_trail, optional_user_preferences)

Build adapters for public/authorized book charts, publishers, library catalogues, scholarly indexes, and events. Track source-specific terms, attribution and refresh intervals. Preserve original rank and distinguish reader votes, editorial recommendations, sales ranks and attention. Deduplicate works vs editions; no fictional fallback in production shelves. Provide lawful previews only; fallback to explicit external access links and unknown availability. Candidate data sources do not establish rights or integration.

## 2. Arrival decision engine

First-time general entry is the familiar, human-scale Everyday Bookshop: real covers, inviting display tables, recognizable recent and enduring popular books, nearby glimpses into research and other spaces. It is not a portal-selection screen, empty grand hall, menu, onboarding survey or mandatory sign-in.

Resolution order (first valid match wins):
1. Explicit navigation/deep link: book, paper, collection, topic, venue or room. Open the referenced object in its semantic spatial context. Do not override with personalization.
2. Explicit user-defined start location, if valid (honor resume preference if selected).
3. Existing session with unfinished reading/study/research: restore exact space and reading position when resume is enabled; allow one-action return to central bookshop.
4. Returning visitor with no active task: central bookshop with fresh displays and a discreet resume shortcut. An opt-in preference may select a personalized entry.
5. Anonymous/new visitor: central bookshop, editorially balanced general entrance. Use language/region only as coarse optional cues, never infer sensitive interests or require exact location.
6. Missing/invalid target or unavailable data: fallback to central bookshop with a clear explanation and optional nearby relevant links. Never substitute invented items.

Example cases:
- Shared book URL: open that book, within its relevant shelf, with a return route.
- Shared paper URL: research wing, exact paper and evidence links.
- Venue URL: that venue's verified collection if available; otherwise venue profile and official link.
- Previously reading a chapter: restore exact page, shelf anchor and mode.
- Browsing without purpose: current displays and invitations to wander.

Modes (Explore/Study/Research/Quiet) remain orthogonal to location. Keep navigation history, notes and back-stack across room transitions. Provide visible Home, back, search, location breadcrumb, and a usable flat view. No obligatory 3D navigation or animation. Never infer that a referrer wants a venue room unless an explicit supported route or target exists.

## 3. First 30 seconds (new general visitor)

0–3 s: display a usable shelf without waiting for a cinematic intro; first viewport prioritizes actual covers and titles.
3–10 s: foreground current popular books, new arrivals, staff/curator picks, genre diversity; visible doorway or equivalent preview to academic discoveries.
10–20 s: selecting a book reveals metadata, why it is displayed, access options and contextual neighboring works.
20–30 s: choose to read a permitted preview, continue to a real venue, unfold related research, or simply return to the same shelf. All times are design targets, not measured performance.

No forced choices. The first view should communicate abundance and utility rather than expose every feature. Mobile equivalent: covers and clear shelf headings, fast access and progressive disclosure.

## 4. Research space depth

At least cover AI/computing, mathematics, physics/astronomy, life sciences/medicine, neuroscience/psychology, engineering/materials/energy, earth/climate, social sciences/economics, humanities/history/philosophy and arts/design. Avoid a STEM-only or AI-only library. Candidate adapters include OpenAlex for metadata and topics, arXiv and domain-specific indexes, Crossref, PubMed/Europe PMC, and discipline-specific institutional sources; verify access and licensing.

Per field, curate new work, major advances, foundational papers, open questions, active debates, methods, replications/refutations, and cross-disciplinary connections. Show publication dates and source/version (preprint vs peer-reviewed), not only raw citation counts. Label attention as attention, evidence as evidence. Distinguish verified claims from editorial speculation, show opposing sources and uncertainty. Don't fabricate research summaries or invent novelty. Each item must have a real source and actionable access route.

## 5. Acceptance checklist / work-session execution

P0:
- Compare the first view with a real mainstream bookshop; recognizable real books, covers and current source-dated lists, no fictional primary shelf.
- Validate each title/author/edition/link in a representative sample; measure coverage against independent current bestseller lists by region and genre. A Top 101 reader poll is not a weekly sales chart.
- Include research fields above with recent source-dated records, curated depth and article-level links; verify field distribution and sample freshness.
- Exercise arrival cases above on desktop/mobile and keyboard, including deep links, anonymous visitor, returning session, invalid target, and data-source failure.
- Inspect actual rendered first viewport and interaction recordings; a concept image or directory count is not implementation evidence.
P1:
- Implement venue capability records; report unique venues by L0–L5 and separately count tested title-to-venue links. Preserve provenance; do not report a partner count without partnerships.
- Build dynamic contextual shelves, source-backed comparisons, and explicit world navigation; preserve reading position across transitions.
- Add user-controlled personal study and cross-venue collections.
P2:
- Explore temporal exhibits, interactive explainers and shared rooms only after core browsing/research quality works.

Decision made without explicit approval: the default is Everyday Bookshop, matching existing art direction, rather than Grand Entrance as mandatory scene; the grand hall remains an optional destination. Routing order, capability ladder and first-30-second targets are proposals to validate. No implementation, asset generation, live data import, actual stock verification or deployment is implied.
