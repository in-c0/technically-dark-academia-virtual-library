# TDA Virtual Library v2 — build spec and status (2026-12-02)

Owner directive: `docs/` product docs + the implementation directive preserved in the PR body.
Evidence grades follow Project-harness: DESIGN_ONLY / SYNTHETIC / MEASURED_UNREPRODUCED / REPRODUCED.

## Be-ambitious frame
- Goal beyond the goal: a curious person gets from "what are people reading / discovering right now?" to holding the real thing (library copy, bookshop, open-access PDF) in under 30 seconds, every day, with no account.
- Altitude: (1) real shelves instead of fixtures → (2) every item resolves to an access path → (3) the library rebuilds itself daily with no human (Worker cron → Pages build → static JSON).
- Depth: raw records from Open Library and OpenAlex, not digests; labels state exactly what each ranking measures; citation counts are never called importance; preprint vs peer-reviewed from location metadata.
- Outside judge: `scripts/judge.py` recounts the rail counts from the snapshot, checks today's covers load, that Living Shelf lanes are per item (no title pasted on >10% of shelves), no document scroll at 1440×900 / 1280×720 / 390×844, zero console errors; plus an independent visual slop-gate judge against the reference set.

## Acts (living-data-hud)
1. **Arrival** — photoreal hall plate (Higgsfield Nano Banana 2.1, 2 stills, 4 credits) + WebGL row of today's most-opened real covers standing on the front table (MotionSites "Bookshop" pattern). One button: Enter the Library. Returning visitors get "Continue: <last item>". Deep links skip the entrance.
2. **Library** — one screen, panels scroll inside: rooms Book Hall / Research Wing / Living World; rail of shelves; filter.
3. **Living Shelf** — opening a book shows More by this author, Related (its most specific subject) and Latest on that subject; a paper shows Related, Prior work (its most-cited references), Replies & critiques (citing works whose titles say comment/reply/replication) and Latest citing works. No opposing-views lane for books: no open source gives per-book counter-arguments.

## Data
| Shelf | Source | What the order means |
|---|---|---|
| On the front table | repo `content/catalogue/au-bestsellers-2026-12-02.json` (ABA/BookScan, Readings, Dymocks, Penguin) | editorial; chart evidence per work |
| Most opened today / week / month | Open Library trending | reader activity on openlibrary.org, not sales |
| New in last two years | Open Library search, first_publish_year | reading-log activity |
| 13 bookshop sections | Open Library search by subject, 2000– | reading-log activity |
| Research Wing × 10 fields | OpenAlex | this week (core journals + preprints, newest first), frontiers (18 months, cited often — labelled as attention), landmark (most-cited — labelled), replications & replies (title keywords) |
| Recently retracted | OpenAlex `is_retracted` | most-cited first |
| Living World | `data/venues.json`, official tour pages checked 2026-12-02 | only official/listed virtual visits by default |

NYT Books API: no key in INFRA.md → real US bestseller lists are not shown; the AU front table is the dated bestseller evidence.

## Not built yet (honest list)
- Cinematic video arrival (Higgsfield video = 15 credits; balance 7.75 on a free plan → needs a top-up, which is a purchase).
- Active debates / Open problems / Cross-disciplinary shelves; time travel; personal study room; social reading.
- AI librarian: owner chose **rule-based first** (2026-12-02): requests like "start from the basics", "only what I can read now", "what changed in 3 years" rearrange shelves through fixed queries; no LLM, no Claude/ChatGPT API. Not built yet.
- Embedded tours (every venue opens its own official tour in a new tab).
