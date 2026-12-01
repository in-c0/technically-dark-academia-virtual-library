# TDA — Experience Import, Expansion & Arrival Engine

2026-12-02 · Product design requirements / not implementation evidence.
Companion to PRODUCT_EXPERIENCE_VISION_2026-12-02.md and REAL_WORLD_SPACES_AND_ARRIVAL.md. This document consolidates the subsequent conversation, including the user's new CareerUniverse reference. Preserve the previous documents as history; where the new design is more specific, follow this document.

## User intent (verbatim)

> 전부 저장소에 반영해.
> 가상환경 제공 되는 실제 서점들을 발견하는 인터페이스는
> CareerUniverse 에 쓰이고 있는 인터랙티브 지구 (글로벌 네트워크) 를 참고하도록해

Earlier questions:
> 실제로 존재하는 서점, 도서관들의 경험을 어떻게 가져오지?
>
> 실제로 존재하는 서점, 도서관들의 경험을 어떻게 확장하지?
>
> 들어오자마자 어느 공간, 무엇을 보게될지 어떻게 정하지?

## A. Import authentic experiences, not merely addresses

The aim is to visit an actual bookshop or library as a living place, not simply retrieve its books or link to its homepage. Bring in each component independently as evidence and permissions allow.

| Component | Acquisition method | Refresh target |
|---|---|---|
| Architecture/interior | Official photographs, plans, 360° tours, authorized capture | On change |
| Shelf layout | Floor guides, on-site photos, venue-supplied data | On change |
| Displayed books | Official curation, product lists, on-site scans | Daily–weekly |
| Catalogue | Library catalogues, bookseller product records | Daily where feasible |
| Staff picks | Published recommendations, staff contributions | On change |
| Exhibitions | Official exhibition pages, digital collections | On change |
| New arrivals/stock | New release lists, authorized inventory feeds | Daily to live if supported |
| Events | Author talks, lectures, schedules | Daily where feasible |
| Atmosphere | Spatial photos, lighting, materials, permitted audio | On change |
| People/community | Actual opt-in participation | Live only if supported |
| Purchasing/borrowing | Official product and lending routes | On request |

Candidate existing tours to verify: Parramatta Library (PHIVE), The Bookshop Darwin, University of Melbourne Baillieu Library Rare Book Room, Library of Congress. These were examples in the conversation, not verified integration targets or proof of current embedding permissions. Find official links, test them, record rights and scope. Prioritize venues with existing virtual environments.

### Four independent layers

1. Physical Space: actual architecture/photo/360 tour or explicitly labeled interpretation.
2. Semantic Spatial: shelves, display tables, rooms, navigation anchors.
3. Living Content: genuine books, current official bestseller/new arrival lists, staff picks, exhibitions and research.
4. Interaction: inspect, read permitted excerpts, buy, borrow, compare and explore related material.

Example: a Dymocks-like venue can combine its authorized interior/tour and its published weekly bestseller, new arrivals, staff picks and book-of-the-month lists. If branch-level shelving is unknown, label the online curation as a virtual arrangement, not the actual display. Keep physical observations distinct from inferred spatial placement. Do not overlay fictitious stock.

### Experience Import Engine

Input official venue URL or source manifest → independently discover spatial assets, catalogue, editorial collections, events/services → normalize and resolve identity → verify provenance, rights and freshness → compose semantic spaces and interaction routes → publish an explorable venue with capability labels → refresh sources and detect changes.

Shared schema and renderer, not one application per venue. Do not require 3D to present a useful experience. Permit external tours when embedding/reuse is not allowed. Only use authorized visual assets. No fake reconstruction, synthetic people masquerading as live visitors, or fabricated metadata. Explicitly record unknown values and partial coverage.

Candidate infrastructure: Bookshop.org (public independent bookseller discovery and curation; partner counts/rights must be checked), WorldCat (holdings lookup; access terms apply), IIIF (permitted manuscript and image viewing), NYPL Digital Collections (https://api.repo.nypl.org/), Library of Congress (https://www.loc.gov/), SRU/Z39.50 (compatible library catalogues), official virtual tours. IIIF enables cross-institution comparison of actual digitized pages, not blanket rights to all objects. Check source terms, APIs and access before use. Avoid mandatory commercial APIs for core browsing; no ChatGPT or Claude APIs.

### TDA Space Builder

Let booksellers and librarians claim and maintain verified venue profiles, register authorized photos/tours, scan ISBNs, attach shelves and recommendations, connect available catalogues, publish exhibitions and events, and correct stale information. Separate contributor identity, verified institutional authorization, submitted content and approved publication. Incentives: actual visitor discovery, legitimate purchase/borrow routes, increased visibility of collections. Do not imply current partnerships.

### Capability model (avoid conflicting ladder definitions)

Earlier REAL_WORLD_SPACES_AND_ARRIVAL.md L0–L5 ladder measures catalogue/access integration. Keep that ladder unchanged. The subsequent conversation's spatial-experience ladder is a **separate axis** E0–E5:
- E0 venue identity + official link
- E1 authentic collection/recommendation browsing
- E2 photo/source-grounded navigable virtual interpretation
- E3 verified actual-space 360°/3D tour, whether external or authorized embed
- E4 continuously refreshed content/exhibition/event/holding experience
- E5 authorized live staff/visitor/stock/purchase/borrowing integration

E levels describe experience depth, not guarantees that all lower data capabilities exist. Track independent flags (tour, embed, curated collection, catalogue, holding, event, live, etc.). Report counts per capability and axis, never inflate an address count into a virtual venue count. Initial strategy: many E1 venues plus a carefully verified E3–E4 cohort; thousands only as source coverage allows. The 2,000+ goal is meaningful title-to-venue connectivity, distinct from the virtual-tour cohort.

## B. Expand real-world experiences by removing constraints

The guiding method is to identify the constraints of the physical experience and remove them without losing authenticity.

| Physical constraint | Virtual expansion |
|---|---|
| A single physical venue | Doors connecting real venues and their corresponding departments |
| Finite floor area | Infinite thematic shelves spanning institutions |
| One current point in time | Historic exhibitions, present collections, clearly labeled future possibilities |
| Fixed shelf order | Reconfigurable shelves organized by question, history, difficulty, perspective, frontier |
| One copy/edition/language at a time | Compare editions, originals/translations and cultural perspectives |
| Static printed page | Related evidence, permitted references, interactive experiments |
| Individual institution's holdings | Cross-institution collections, rare objects and manuscripts |
| Limited expert presence | Real opt-in staff, authors, researchers and readers; transparent assistant support |
| Existing knowledge alone | Open problems and unexplored questions, without claiming future discoveries |

### Spatial expansion
- Infinite Bookshop: a science shelf leads to related science shelves in other actual venues; a whole thematic library can emerge.
- Doors between bookstores: Sydney Kinokuniya → Japan → London, comparing cultures and treatments of the same topic. A link should express a verified relationship or explicit editorial thematic association, not fake physical proximity.
- Impossible specialized libraries: dynamically combine materials from many institutions around intelligence, cosmology, future civilization or any question.
- Persistent authored architecture provides orientation; the semantic content graph provides extensibility.

### Temporal expansion
- Visit historical bestseller/new release shelves (e.g. 1920, 1950, 2000) only from available evidence, with reconstructions labeled.
- Trace theories through original publications, criticism, revisions and current knowledge.
- Future shelves: verified forthcoming titles, public ongoing research, open questions; separate evidence from speculation.

### Beyond the printed page
A table of contents can unfold into thematic spaces; references appear as surrounding shelves; unfamiliar concepts open a small specialist library; figures become interactive explanations when actually implemented; translations/editions can be compared; claims lead to rebuttals, follow-up work and replications; closing a book can create a new shelf around a question. Preserve original page and context; do not assert access to copyrighted text without permission.

### Dynamic curation: one subject, many possible arrangements
Example Intelligence:
- History: ancient philosophy → biological intelligence → computation/AI → cognitive/neuroscience → modern learning/intelligence theories.
- Difficulty: popular introduction → cognitive science basics → math/computation → specialist textbooks → frontier research.
- Perspectives/debate: biology → computationalism → embodied cognition → collective/distributed intelligence → consciousness and understanding.
- Frontier: generalization → reasoning/planning → physical limits → non-biological intelligence → unified theories.

These are conceptual arrangements, not fabricated bibliographic records. Resolve every displayed title and paper to a real source. User can reorganize by author, researcher, era, language, culture, school, question or objective, and retain the previous arrangement for comparison.

### People and social experiences
Real author talks, remote events, reading clubs, librarians, shared study spaces, academic seminars and curator-led exhibitions can connect across geography and institutions. Actual people, recordings, simulated occupants and AI interpretations are clearly distinguished. Presence, visibility, communication and interruption preferences are independent. No mandatory social interaction.

### Scarcity
Bring together permitted digital rare books, out-of-print records, historical manuscripts and dispersed correspondence from multiple institutions. Use verified digital access; do not imply private collections or restricted reading rooms are publicly accessible. Enable side-by-side comparisons without needing physical ownership.

### Example uninterrupted journey
Visit a real Sydney bookstore → discover a staff-recommended astronomy book → choose a theory mentioned in it → enter a historical source reading room → discover current papers → interact with an explanatory experiment → optionally meet an actual reader → find an open problem → save a personal research room. Every transition preserves back/return context and evidence. This is a target journey, not an implemented demo.

## C. Arrival Experience Engine: decide both space and content

Select the discovery experience first, then compose the appropriate space. Maintain stable orientation and familiarity while varying discovery. No mandatory portal menu, onboarding questionnaire, sign-in, long intro or 3D locomotion.

### Five coexisting arrival modes
- Fixed Entrance: familiar central Everyday Bookshop; current displays change.
- Serendipitous Entrance: a different real bookshop/library on each chosen exploration; only verified available venues.
- Interest-driven Entrance: relevant specialist room based on explicit preferences or permitted history.
- Persistent World: exact last space, book, page and open materials.
- Event-driven Entrance: sourced significant discovery, book award, exhibition or other current event.

Model six independent variables: place (real/TDA/emergent), time (present/historical/speculative future), subject (general/discipline/question/person), curation (bestsellers/new arrivals/frontier/staff picks), personalization (none/interest/history), continuity (fresh/resume). Keep reading mode separate from spatial destination. Do not silently turn a preference into a forced redirect.

### Deterministic hard routing before optional ranking
1. Valid explicit deep link opens the requested book/paper/venue/collection/topic in context.
2. Explicit user start setting, including chosen arrival mode, wins over inference.
3. Resume-enabled unfinished activity restores exact anchor, page and mode; Home/New discovery always available.
4. Returning with no unfinished task: default familiar entrance with updated displays and discreet resume/discovery options. If opted into other arrival modes, rank eligible destinations.
5. First anonymous visit: familiar human-scale Everyday Bookshop; current authentic books and research previews visible immediately.
6. Invalid/missing/unavailable target: graceful fallback with explanation, never invented content.

Candidate score after eligibility gates: stated intent, continuity, freshness/importance, unvisited-space discovery, academic/cultural diversity, accessible real content richness and verified rendered quality. Weights are not approved or empirically calibrated; use transparent deterministic rules initially, evaluate alternatives. Explicit intent is never overridden by a higher recommendation score. Require stable navigation and a one-action Home.

### Content composition (illustrative starting experiment)
Returning visitors opting into personalization: 65% common editorial, 20% interests, 15% serendipity. Anonymous: 85% common, 15% serendipity (reallocation of the unavailable personalized share). Percentages are proposed slot targets, not final policy or measured outcome. Preserve source-ranked lists as identifiable sequences; do not silently mix or reorder a retailer's official ranks. Diverse fields, cultures, fiction/nonfiction, accessible material. Users can change or turn off personalization and reset discovery history. Avoid filter bubbles; never use sensitive inferred interests.

First viewport: actual recognizable covers and current source-dated bestseller/new arrival/staff-pick displays; a visible research gateway with real topical discoveries; a window to a verified real library/venue. Example prior illustrative books: Atomic Habits, The Creative Act, The Psychology of Money, The Coming Wave (not verified current ranks). Example research questions: How does life build itself? / The structure of our universe (not specific paper claims). Example venue: The Long Room, Dublin (tour/availability status must be verified). Spatial content must be primary, not a generic dashboard or decorative hero above tiny books.

### Visitor cases
Aimless visitor: rich general bookstore. Daily explorer: changed displays. Venue traveler: new eligible real venue. Researcher: opted-in frontier and active research. Reader: exact last page and room. Student: chosen study. Shared link: target object/context. Persistent world and fixed entrance can coexist; no mandatory random spawn.

### Living world
Maintain source-backed changes while user is absent: new titles, research, exhibitions, newly verified spaces, topical rooms and opt-in user collections. Show changes since last visit without implying unsupported real-time synchronization. Cached source snapshots with date, last successful refresh, failure handling, and visible stale/unknown status. New discovery gives a reason to return; no forced streaks or gamification.

## D. Global Network: interactive globe for discoverable actual virtual venues

User specifically requires the CareerUniverse interactive Earth/global-network reference. See companion GLOBAL_VIRTUAL_VENUE_NETWORK.md for source pointers and detailed interaction contract. This is a separate discovery surface linked from the central bookstore and every venue, not a compulsory landing screen. Optional explicit World Explorer start mode is valid.

## E. Delivery and evidence

P0: real mainstream book coverage, current academic depth across disciplines, accurate covers/metadata and access, functional first-view browsing and deterministic routing. Test actual links and inspect rendered screenshots; do not use concept art as proof. Keep fictional fixtures separate.
P1: verified virtual venue cohort + global network, real title-to-venue routes, contextual shelves, personal study, content freshness and venue capability distinction. Demonstrate real tour access, not just a map pin; network must update from same data as list.
P2: historical and dynamic deep experiences, interactive experiments, shared rooms, venue-authoring tools as feasible.

Acceptance: compare representative first-view book coverage against independent dated sources; verify real academic records, breadth and evidence type; test desktop/mobile keyboard and reduced motion; run cold-entry/deep-link/resume/invalid-target/stale-data scenarios; check visual hierarchy against everyday-bookshop anchor; count verified virtual venue access separately from address inventory; demonstrate venue → real collection → real access → related topic → return with preserved context. No unverified claims of implementation or data completeness.

Reconciliation: earlier fixed default remains the safe anonymous default; five arrival modes extend, not replace, it. Previous L ladder measures title/access; new E ladder measures spatial experience. Existing visual direction and no-placeholder-art restrictions remain in force. This is a specification only.
