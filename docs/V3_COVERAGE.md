# TDA Virtual Library V3 — requirement coverage (2026-12-02)

This table is what the outside judge checks. Every requirement in the three vision docs (and, once pasted, the
ChatGPT audit of V2) is one row. Status is one of **build** (V3 ships it), **partial** (V3 ships a stated subset),
**deferred** (later, with the reason), **cut** (will not be built, with the reason). Any P0 row that is not **build**
needs Ji's OK in the live session; the OK (or her words) is recorded in the row.

Sources: `PV` = `docs/PRODUCT_EXPERIENCE_VISION_2026-12-02.md`, `EX` = `docs/EXPERIENCE_IMPORT_EXPANSION_ARRIVAL.md`,
`GV` = `docs/GLOBAL_VIRTUAL_VENUE_NETWORK.md`, `JI` = Ji's V3 directive (this session, 2026-12-02 18:30 AEST),
`AU` = ChatGPT audit of V2 (pending paste). `L` = line in that file.

Priority comes from JI first (her order: P0 spatial bookshop → P0 Living Shelf → P0 question-led Research Wing →
P1 one real bookshop), then PV §9 / EX §E.

How to read "Judge check": the measurable thing the outside judge (a different model, screenshots + interaction
recording + `scripts/judge.mjs` output) looks at. "Recount" means the judge recounts from `data/*.json`, not from the
page.

## 0. Keep from V2 (JI)

| ID | Requirement | P | Status | Note | Judge check |
|---|---|---|---|---|---|
| K1 | Keep `lib/collect.mjs` data pipeline | — | build | extended, not replaced | diff shows existing collectors intact |
| K2 | Keep `tda-refresh` cron Worker | — | build | untouched; the new collectors run inside the same Pages build | `worker/` unchanged; /health 200 |
| K3 | Keep source/edition labelling | — | build | every card keeps its "why on this shelf" + edition note | open 5 random books: provenance line present |
| K4 | Keep `worker/`, `world.js` | — | build | globe reused as the Living World window | globe renders, venue count = recount |
| K5 | Keep hall plate | — | build | the plate becomes the walkable room (stations anchored to its shelves/tables) | first screen uses `assets/env/hall-2k.jpg` |
| K6 | AI librarian = rule-based, no Claude/ChatGPT API (decided 2026-12-02) | — | build | 6 fixed rules (row PV16) | grep: no `openai`/`anthropic` in repo |

## 1. P0 — first screen and browsing feel like walking into a real contemporary bookshop

| ID | Requirement | Src | P | Status | Note | Judge check |
|---|---|---|---|---|---|---|
| S1 | Spatial, not tabs + card rows | JI | P0 | build | One room: the hall plate is the space; real covers stand on its tables and fill its wall bays. Moving = a short camera move to a station (front tables, left bays, right bays, gallery, window), not a tab | first screen has no tab bar and no vertical card rows; recording shows camera moves |
| S2 | No search box first, no portal menu, onboarding, sign-in, long intro, forced 3D locomotion | PV L24, EX L122 | P0 | build | first paint = room with books; every station one click/tap or arrow key; moves ≤ 600 ms, instant under reduced motion | timing from recording; reduced-motion run |
| S3 | Grand Entrance: what the world is reading now | PV L28 | P0 | build | front table = dated AU chart (ABA/BookScan, Readings, Dymocks, Penguin) + Open Library most-opened today | recount vs `content/catalogue/au-bestsellers-*.json` |
| S4 | New Arrivals table (new titles + new papers) | PV L29 | P0 | build | a second table: new books (first published this/last year) and this week's papers | items dated ≤ 2 y / ≤ 7 d |
| S5 | Sections a real bookshop has (genre bays with signage) | PV L40 | P0 | build | 13 sections as wall bays with hanging signs, books face-out + spines | 13 bays reachable; each shows real covers |
| S6 | Staff picks / thematic curation | PV L40,L60 | P0 | partial | thematic tables are rule-built from real lists (e.g. "Explore the nature of intelligence" from subject queries). Real staff picks only for the P1 venue (row P1-3) | label says who curated (TDA rule vs venue) |
| S7 | Weekly country bestsellers that refresh | PV L60 | P0 | partial — **Ji OK 2026-12-02 ("Snapshot + stale flag")** | AU chart is a dated hand-checked snapshot (2026-12-02); no open feed; NYT needs a key that does not exist (INFRA.md). Open Library trending refreshes daily | stamp shows chart date; stale > 14 d shown as stale |
| S8 | Award winners, publisher new releases, indie recommendations | PV L60 | P0 | deferred — **Ji OK 2026-12-02 (same answer as S7)** | no open, dated feed found yet; Wikidata (award received) is rate-limited from this sandbox and unverified from the Pages build | — |
| S9 | Real covers, author, publisher, source, access path on every book | PV L188 | P0 | build | V2 rules kept (edition-true covers, text cover when none, provenance line, WorldCat/Open Library/Bookshop.org/retailer) | 0 broken cover URLs in console; access links present |
| S10 | First viewport: recognisable covers + dated displays + visible research gateway with real discoveries + window to a verified real venue | EX L146 | P0 | build | room shows: front-table covers, the gallery stair labelled with 3 real open questions, the window with the globe | screenshot at 1440×900 and 390×844 shows all four |
| S11 | Spatial content primary, not a decorative hero above tiny books | EX L146 | P0 | build | covers ≥ 64 px tall on phone at the entrance station | measured in judge |
| S12 | No document scroll; fits 1440×900, 1280×720, 390×844 | living-data-hud | P0 | build | panels scroll inside themselves | judge: scrollHeight ≤ innerHeight |
| S13 | Everyday-bookshop anchor (contemporary, warm, human-scale) | EX L164 | P0 | partial | kept hall plate (JI). The plate is grander than `assets/concept/tda-everyday-bookshop.png`; the contemporary feel comes from real current covers, tables and signage | outside judge compares against both images |
| S14 | Accessible: keyboard, focus, reduced motion, list alternative | EX L164, GV L32 | P0 | build | every station and book reachable by Tab/arrow; an "Aisle list" view lists every shelf | keyboard-only run reaches a book |

## 2. P0 — Living Shelf: picking a book reshapes the space

| ID | Requirement | Src | P | Status | Note | Judge check |
|---|---|---|---|---|---|---|
| L1 | Picking a book reshapes the space itself (not a modal over the room) | JI, PV L97 | P0 | build | the picked book goes to the centre lectern; the room's bays re-shelve: left bay = history, right bay = opposing, front table = evidence, gallery = latest research, window = other fields | recording: bays change contents after a pick; back restores |
| L2 | History of the claim | JI | P0 | build | **non-fiction**: earliest highly-cited works on the book's resolved research topic (OpenAlex, sorted by year) + earlier books on the same subject (Open Library). **fiction**: the subject's lineage (earlier books on the subject) — a novel has no claim, said on screen | ≥1 item for ≥90% of non-fiction books; items sorted by year |
| L3 | Evidence | JI | P0 | build | reviews / meta-analyses / systematic reviews on the resolved topic (OpenAlex type `review` or title match), each with an evidence-strength grade (row R4) | items are type review or title says meta-analysis/systematic review |
| L4 | Opposing views | JI, PV L97 | P0 | **cut (Ji, 2026-12-02: "Skip that feature")** | topic-level, not book-level: works on the same topic whose titles argue (critique, limitations, against, myth, reconsidered, reply, rebuttal). No open source lists books that argue with a given book (V2 finding). Fiction: "other perspectives" = same subject from a different era/author country when known | label states "on this topic, matched on title words" |
| L5 | Latest research | JI, PV L97 | P0 | build | newest works on the resolved topic (last 12 months), peer-reviewed vs preprint badge | dates ≤ 12 months |
| L6 | Other fields | JI | P0 | build | works matching the book's subject phrase whose primary field differs from the topic's field, grouped by field | ≥2 distinct fields where available |
| L7 | Cover every book on the shelves | JI | P0 | build | every book on every shelf gets a Living Shelf; when its subject cannot be resolved to a topic, the bookshop section's topic is used and the label says so | judge: coverage = 100% of shelf books have a living entry; % resolved own-topic vs section-fallback reported |
| L8 | Lanes per item, not one list pasted on every book (V2 slop finding) | slop-ledger 12-02 | P0 | build | repetition check: no single lane list on > 10% of books | judge recount |
| L9 | Prior research, related books, more by author (V2 lanes) | PV L97 | P0 | build | kept from V2 as the right-hand "related" shelf | present |
| L10 | Papers get the same reshaping | PV L97 | P0 | build | prior work / replies & critiques / latest citing / related (V2 data) placed in the same bays | present |

## 3. P0 — question-led Research Wing

| ID | Requirement | Src | P | Status | Note | Judge check |
|---|---|---|---|---|---|---|
| R1 | Question-led, not a feed: you enter through questions | JI, PV L115-137 | P0 | build | the gallery is the Research Wing; its shelves are labelled with questions; picking a question re-shelves the gallery with that question's material | first gallery view shows questions, not paper lists |
| R2 | Unsolved problems from real sources | JI, PV L84 | P0 | build | question list from Wikipedia "List of unsolved problems in …" (snapshot with URL + retrieval date, CC BY-SA attribution), papers for each from OpenAlex search | every question has a source URL; ≥1 real paper each |
| R3 | Live debates | JI, PV L83 | P0 | build | per field: topics with the most recent reply/comment/rebuttal titles (last 18 months), shown as target work vs replies; the count is what the order means | count recomputable from data |
| R4 | Evidence strength | JI, PV L89 | P0 | build | rule-based ladder from metadata: retracted < preprint < single peer-reviewed < replicated (a citing work says replication) < review / meta-analysis. Shown on every paper and summarised per question | ladder rules in code match the label |
| R5 | Cross-field discoveries | JI, PV L86 | P0 | build | recent works (18 months) whose OpenAlex topics span ≥2 domains, most cited first, labelled "attention, not importance" | each item's topics span ≥2 domains |
| R6 | Published today / frontiers / landmark / replications (V2 shelves) | PV L80-85 | P0 | build | kept, moved into the field shelves of the gallery | present |
| R7 | Upcoming breakthroughs | PV L87 | P0 | **cut (Ji, 2026-12-02: "Cut it entirely")** | no source predicts breakthroughs; the volume-growth proxy was offered and refused | no such shelf on screen |
| R8 | Don't equate citations/SNS with importance; separate recency, originality, evidence, impact, replication | PV L89 | P0 | partial | recency, evidence strength, citations (as attention), replication shown separately. Originality: cut — no measurable open signal | no "importance" wording anywhere (grep) |
| R9 | Question tree "What is intelligence?" → concept shelves by discipline | PV L117-133 | P0 | build | one authored question tree (intelligence) with biology / computer science / philosophy branches, each branch resolved to real OpenAlex topics + Open Library subjects | every leaf resolves to real records |
| R10 | Depth by level (intro → textbook → frontier) | PV L135, EX L104 | P1 | build | librarian rule "start from the basics" orders: popular books → textbooks (subject textbooks) → reviews → frontier | order visible |
| R11 | Discover questions nobody has synthesised | PV L137 | P2 | deferred | needs a gap measure we cannot validate yet | — |

## 4. P1 — one real bookshop end to end

| ID | Requirement | Src | P | Status | Note | Judge check |
|---|---|---|---|---|---|---|
| P1-1 | One real bookshop: space | JI, EX L41 | P1 | build | venue chosen after verification (candidates: Gleebooks Glebe, The Strand NYC, MIT Press Bookstore). Space = official tour if one exists, else official photos linked (not copied) + E-level stated | E-level and source on screen |
| P1-2 | Curation | JI, EX L45 | P1 | build | the venue's own published list (bestsellers / staff picks), dated, order preserved | recount vs the venue page snapshot |
| P1-3 | Books | JI | P1 | build | each list item resolved to an edition (ISBN) + cover + Living Shelf | 100% resolved or marked unresolved |
| P1-4 | Buying route | JI, PV L145 | P1 | build | link to that venue's own product page for the ISBN (verified to load), else its search | links return 200 |
| P1-5 | Virtual arrangement labelled when branch shelving is unknown | EX L46 | P1 | build | "Arranged by TDA from the shop's online list; not its in-store display" | label present |
| P1-6 | Venue → collection → access → related topic → return with context | EX L164 | P1 | build | journey kept in history; Back returns to the venue station | recording |

## 5. Rest of the vision (not P0)

| ID | Requirement | Src | P | Status | Note |
|---|---|---|---|---|---|
| PV2 | Seven spaces (Entrance, New Arrivals, Research Wing, Great Archive, Living World, Unsolved, Personal Study) as connected starting points | PV L26-34 | P0/P1 | partial | Entrance, New Arrivals, Research Wing (gallery), Unsolved (inside the wing), Living World (window) built; Great Archive = one bay of public-domain readable works from Open Library (build); Personal Study = desk with saved items (row PV17) |
| PV4 | Market data sources, not old free ebooks | PV L62 | P0 | build | entrance is chart + trending since 2005 (V2 rule kept) |
| PV5 | Research fields (AI, life, physics, materials, neuro, math, +) | PV L69-74 | P0 | build | 10 fields kept |
| PV9 | Time Travel | PV L99 | P2 | partial | history lane is year-ordered; a full era walk is deferred (P2) |
| PV10 | Knowledge Constellations | PV L103 | P2 | partial | other-fields lane + cross-field shelf; a constellation view is deferred (P2) |
| PV11 | Beyond the Pages (simulations, experiments) | PV L107 | P2 | deferred | P2 per PV §9 |
| PV12 | Hidden Chambers (fringe, forgotten) | PV L111 | P2 | deferred | open problems built (R2); "forgotten research" needs a sleeping-beauty measure, later |
| PV14 | Real-world doors: buy, borrow, indie editions, editions compare, ebook/audio, courses, institutions | PV L141-151 | P1 | partial | buy / borrow (WorldCat, Open Library) / Bookshop.org / edition count kept; courses and institutions deferred |
| PV15 | 2,000 = title→acquisition paths, not URLs | PV L155 | P1 | deferred | P1 venue proves one path end to end first |
| PV16 | Librarian that rearranges the library (6 requests) | PV L161-170 | P1 | build | rule-based (K6): "start from the basics" (R10), "is this still valid?" (evidence + opposing + latest), "show both sides" (opposing next to the book), "what changed in 3 years" (year timeline of latest), "what am I missing" (other fields), "only what I can read now" (open-access / borrowable only) |
| PV17 | Personal library grows; new research on followed topics; others' shelves | PV L174-178 | P1 | partial | device-local desk: saved books/papers/questions, resume, "new since your last visit" count. Accounts, shared shelves deferred |
| PV19 | Measure coverage of popular books, field diversity, freshness, link accuracy — not volume | PV L194 | P0 | build | judge reports these four numbers |
| PV20 | Magic is function, not decoration; no slow forced 3D | PV L196 | P0 | build | same as S2 |
| EX-A | Import venue components (architecture, layout, displays, catalogue, picks, exhibitions, stock, events, atmosphere, people, buy/borrow) | EX L23-35 | P1 | partial | P1 venue: architecture (link), displays (its list), catalogue (ISBN routes), buy. Others deferred |
| EX-A2 | Verify candidate tours (PHIVE, Bookshop Darwin, Baillieu, LoC) | EX L37 | P1 | partial | LoC verified (V2). Others deferred; Bookshop Darwin: no tour found in search on 2026-12-02 |
| EX-A3 | Four layers (physical, semantic, living, interaction) | EX L39-44 | P1 | build | P1 venue schema has the four layers |
| EX-A5 | Experience Import Engine (manifest → publish), shared schema/renderer | EX L50-52 | P1 | partial | shared venue schema + one renderer; automated import deferred |
| EX-A7 | TDA Space Builder for booksellers | EX L58 | P2 | deferred | needs accounts and venue verification |
| EX-A8 | E0–E5 axis separate from L0–L5, counts per capability | EX L60-70 | P1 | build | `E_experience_level` + capability flags on venues; counts per axis |
| EX-B1 | Doors between bookstores, infinite thematic shelves, cross-institution | EX L78-92 | P2 | deferred | one real venue first |
| EX-B3 | Historical bestseller shelves / future shelves | EX L94-97 | P2 | deferred | no dated historical chart source in repo |
| EX-B5 | One subject, many arrangements (history / difficulty / perspectives / frontier), keep previous arrangement | EX L102-109 | P1 | partial | the Living Shelf is these arrangements; librarian rules switch them; "keep previous for comparison" = Back only |
| EX-B6 | People and social (real opt-in) | EX L111-112 | P2 | deferred | no accounts |
| EX-B7 | Scarcity: rare books via IIIF | EX L114-115 | P2 | deferred | |
| EX-B8 | Uninterrupted journey (Sydney shop → astronomy book → theory → sources → papers → experiment → reader → open problem → personal room) | EX L117-118 | P1 | partial | shop → book → topic → papers → open problem → save is built; experiment and reader are deferred |
| EX-C2 | Five arrival modes | EX L124-129 | P0/P1 | partial | fixed entrance + persistent world (resume) + deep link built; serendipitous / interest / event-driven deferred (one real venue; no preferences store) |
| EX-C3 | Six arrival variables model | EX L131 | P2 | deferred | documented only |
| EX-C4 | Deterministic routing 1–6 | EX L133-139 | P0 | partial | 1 deep link, 3 resume, 4 returning default + discreet resume, 5 first visit, 6 invalid target fallback built; 2 explicit start setting deferred |
| EX-C5 | 85% common / 15% serendipity for anonymous; preserve source-ranked order | EX L143-144 | P1 | build | one daily-seeded "chance find" slot on the entrance; source lists never re-ordered |
| EX-C8 | Living world: changes since last visit, stale status visible | EX L151-152 | P1 | build | "new since your last visit" + per-source date and stale flag |
| GV1 | Globe reachable from the bookstore window, not mandatory first screen | GV L24 | P1 | build | window station |
| GV2 | Progressive clusters | GV L25 | P1 | deferred | 7 verified venues; clustering adds nothing below ~30 |
| GV3 | Search by venue/city/country; coarse location with consent | GV L26 | P1 | partial | text search built; location deferred |
| GV5 | Select → fly-to → inspector → Visit / Collection / Official, with tour type | GV L28 | P1 | build | V2 kept |
| GV6 | Return restores camera, filters, selection | GV L29 | P1 | build | V2 kept |
| GV7 | Semantic network lens | GV L30 | P2 | deferred | no evidenced venue relations yet |
| GV9 | Mobile bottom sheet; WebGL-less list | GV L32 | P1 | build | V2 kept |
| GV11 | One filtered set for markers, list, counts | GV L45 | P1 | build | judge recount |

## 6. ChatGPT audit of V2 (AU)

Pending: Ji is pasting it. Each finding becomes a row here before code that touches it.

## Decisions Ji made in this session

Asked live with AskUserQuestion, 2026-12-02 ~18:50 AEST. Her answers verbatim:
- Opposing views for books (topic-level proxy): **"Skip that feature"** → L4 cut. The Living Shelf has history, evidence, latest research, other fields (+ V2 related/author lanes).
- Bestseller refresh: **"Snapshot + stale flag (Recommended)"** → S7 partial, S8 deferred.
- Upcoming breakthroughs / Rising-fast proxy: **"Cut it entirely"** → R7 cut; originality also cut (R8).
- Design process: **"3 candidates first"** → CVF `ops/incubate/PLAYBOOK.md`: one shared real-content bundle, three directions that differ in kind built by agents that do not see each other, Ji picks with one tap, then the pick is implemented here, judged against this table, merged and deployed.

2026-12-03 14:11 AEST, same session:
- Ji: **"GSAP LENIS REACT-BITS"**, then (AskUserQuestion) picked **C** on the blind pick page (C = candidate `a`, **The Room**; key in CVF `incubation/tda-v3/tournament/.key.json`) and chose **"React로 전환 + 셋 다 그대로"** → the room is a React + Vite app (`room/`) using GSAP (camera, re-shelving timelines), Lenis (contained smooth scrolling in banners and the shelf list; the page itself never scrolls) and React Bits components (SplitFlapText signage, AnimatedContent re-shelving, GradualBlur panel edges, CountUp counts; MIT + Commons Clause, licence kept in `room/src/bits/LICENSE.md`). V2 moves to `/v2/` (its globe stays the Living World behind the window); `/classic/` unchanged.

## Build status (filled at the end of V3; judge = `scripts/judge_v3.py` + outside model)

| ID | Built as |
|---|---|
| S1, S2, S5, S10, S11 | The Room: hall plate as the space, stations by camera move (GSAP ≤ 520 ms, instant under reduced motion), covers anchored to the plate's tables and to its bookcases by a measured homography |
| S3, S7 | front table = dated AU chart, stamp "checked 2 Dec 2026" |
| S9 | Open Library covers; no verifiable cover → a cloth binding with title and author (no invented art); non-English work covers replaced (cover language check) |
| S12 | judge measures no document scroll at 1440×900, 1280×720, 390×844 |
| S14 | Tab/Enter/arrows/Esc; "All shelves" list view of every shelf and book |
| L1–L3, L5–L8, L10 | Living Shelf for all books on all shelves (533 incl. the venue): bays and tables re-shelve; four lanes with their rules on split-flap signs |
| R1–R6, R8, R9 | Upstairs: 10 field banners of open questions + "What is intelligence?" tree banner; debates; across fields; evidence grade on every work |
| P1-1–P1-6 | Harry Hartog (Sydney): "Harry Hartog" control re-furnishes the room with the shop's own Top 50 and 14 booksellers' shelves; price + "Buy or reserve at Harry Hartog" on every book; E1 label "arranged here by TDA, not the shop's in-store display" |
| EX-C4 | deep link `#b=<id>`, `#up`, `#shop`; resume ("Back to <title>"); invalid id falls back to the floor |
| EX-C8 | "N new since your last visit" on the lectern |
| GV1 | the window lists the 4 tour-verified libraries and opens the V2 globe |

### Judge run 2026-12-03 (before merge)
- `scripts/judge_v3.py`: 66/66 (desktop 1440×900, laptop 1280×720, phone 390×844; videos recorded).
- Outside judge (different model, screenshots + recording frames vs the vision docs): SHIP AFTER FIXES. Fixed before merge: relevance gate on every lane (the phrase must appear in the work's own title, English titles, no bare repository deposits); an empty Evidence or Latest table now holds other books the librarian filed under the same phrase, and says so; duplicate books across a bay's rows removed; Open Library `franchise:`/`series:` tags no longer used as topics; shop blurbs read at build time for theme labels (not shipped).
- Left: about half the Harry Hartog books have no Open Library cover (TDA does not copy the shop's images); 49 novels still use the fiction section's phrase; Debates and the question tree were not in the outside judge's frames.
