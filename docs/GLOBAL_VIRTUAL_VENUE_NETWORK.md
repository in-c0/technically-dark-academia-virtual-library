# Global Virtual Venue Network — interactive Earth discovery

2026-12-02 · design/implementation handoff. Not a rendered or tested TDA feature.

## Requirement (verbatim)

> 전부 저장소에 반영해.
> 가상환경 제공 되는 실제 서점들을 발견하는 인터페이스는
> CareerUniverse 에 쓰이고 있는 인터랙티브 지구 (글로벌 네트워크) 를 참고하도록해

## Verified reference

CareerUniverse (https://careeruniverse.app/) repository: in-c0/job-hunt. The following paths were actually inspected at indexed commit 09ad4f51657adbd6667caa33f861af31ed55be28:
- universe/src/app.js — WebGL OCEAN living globe begins at line 1171; pointer interaction at line 1257; setData and renderRoleMap around line 1343; renderNetwork at line 1002. Source blob fa02115982bfadd1d24945bc636a4bbbe8070da3.
- universe/README.md — Role/Region/Universe interaction, geographic city clusters, progressive zoom, Map/Network/Strata lenses, detail links, and validation criteria.
- universe/scripts/judge.mjs — indexed search excerpts show desktop/phone testing, rendered nodes, data counts, detail links and network checks. Inspect complete test file before adapting.

Implementation team with repository access should read the actual source, run the existing globe, and identify transferable renderer, data adapter, camera/drag/zoom, filtering, hit testing, clustering and fly-to logic. Adapt the real implementation where appropriate instead of inventing another globe from scratch. Keep reference read-only; do not modify CareerUniverse. This public TDA document contains reference paths and design requirements, not copied private source code or credentials. Source-code reuse requires compatible ownership/licensing; no code was copied or visual comparison performed in this documentation update.

## Experience

Name: The Living World / Global Library Network. A user can rotate an interactive Earth and see real-world venues with actually available virtual exploration. The world itself is an interface to entering bookstores/libraries. It is not a decorative planet, generic Google Maps iframe, indiscriminate address directory, or mandatory first screen.

- Enter via a visible world window/portal in the central bookstore, search results, any venue, or an explicit World Explorer deep link/start preference.
- Initial globe reveals the verified virtual environment network worldwide; continent/city clusters progressively resolve into venue-level markers as zoom increases.
- Drag/rotate, zoom/pinch, search by venue/city/country, select region, and optionally jump to a coarse location with consent. No exact location required.
- Hover/focus/tap reveals venue identity, authentic authorized thumbnail when available, city, venue type, virtual experience type, source and last verified status, featured collection if supported.
- Select a venue to pin it and fly to its location, open an accessible inspector, then choose Visit virtual space, Explore its collection, or Official site. Clearly indicate whether Visit opens an external tour, an authorized embedded tour, or TDA's source-grounded interpretation.
- Enter without losing world camera, filters, selected venue and navigation history; exiting a venue restores the same global-network state. Keep central Home available.
- Discover another venue through shared topic, curator exhibition, cultural connection or a verified real institutional network. Edge semantics explicitly identify the relation; geographic proximity alone is not a partnership. Separate geographic Map/Globe and semantic Network lenses over the same filtered venue IDs.
- Show actual newly verified venues or content changes with subdued cues, not fabricated live activity. Respect reduced motion.
- Mobile: touch rotation/pinch, tap instead of hover, bottom sheet, no occluded controls. Accessible alternative: searchable list with identical filters/counts, keyboard controls and direct links. WebGL unavailable or context lost → useful list/flat map, not broken canvas.

## Default eligibility and source-backed data

The primary layer answers “Where can I virtually visit a real bookstore/library?” Include only records with verified, functioning virtual environments; clearly distinguish official actual-space tours (360°, virtual walkthrough, authorized digital twin) and TDA-created photo-grounded interpretations. Default filter: actual virtual environment (official or authorized) with functioning access; interpretation layer is optional and labeled. Collection-only/directory-only venues must not appear as visitable environments. Optional separate layer exposes catalogue-only discovery; address-only layer off by default. A partner relationship is never implied by a pin.

Data contract:
- venue_id, name, venue_type, official_url, country, locality, latitude, longitude, coordinate_precision, coordinate_source
- environment_type (official_360, official_virtual_walkthrough, authorized_digital_twin, tda_interpretation, collection_only, directory_only)
- visit_url, embed_permission, visit_status (verified_available, unavailable, stale, unknown), checked_at, verification_method, source_url
- authorized_thumbnail, thumbnail_rights, collection_ids, L_access_level, E_experience_level, capabilities, language, provenance
- optional semantic links (source venue, target venue, relationship type, evidence, editorial label)

Coordinates must refer to the actual venue or explicitly labeled approximate city; never fabricate branch coordinates. Multiple branches use distinct IDs; one chain-wide tour does not imply all branches have tours. Global count = unique eligible venue IDs from the same filtered dataset used by markers and accessible list. Cluster counts must equal underlying eligible records; counts of directory venues or partner networks are separate. A stale or unavailable tour is not a functioning visitable pin. No fabricated user, venue, tour, event, recommendation, inventory or activity counts.

## Adaptation mapping from CU

| CareerUniverse reference | TDA adaptation |
|---|---|
| Real posting coordinates and city clusters | Verified actual virtual venue coordinates and clusters |
| Role query/facets | Venue, country, language, bookstore/library, tour/experience type, topic/collection filters |
| Globe and role map share matching results | Globe, list, counts and optional flat map share the eligible filtered venue set |
| Employer hover, pin and fly-to | Venue preview, select, geographic focus, explicit visit |
| Real posting links | Official tour / collection / access links |
| Live recheck highlights changes | Source-verified new/changed venue availability; dated refresh, no fake live signals |
| Map/Network lenses | Physical geography / evidence-labeled knowledge and venue relationships |
| Progressive clusters → city detail | Planet → continent → city → venue |
| Judge validates counts, links, mobile | Equivalent TDA independent recount, route and device checks |

Do not copy job search estimates, employer rings, pricing, or forced act flow unless they have a real TDA purpose. No hand-coded placeholder art or 3D models substituted for authentic venue assets. The globe is a functional geographic visualization using real data, not a request to generate environmental 3D art. Reuse actual reference implementation when permitted.

## Example journey

Open Living World → rotate to Australia → zoom Sydney/Parramatta → inspect an eligible real bookstore/library → launch its verified virtual tour → explore source-backed curated books → open an actual title/collection or connected theme → return to same Earth view. Candidate venues from prior discussion need official-source validation before being seeded. Do not claim a tour exists solely because a previous conversation named it.

## Acceptance and execution

1. Inspect and run the actual CU reference; document renderer dependencies, transferable functions, license and performance. Capture actual reference and TDA screenshots for visual comparison. No concept mockup counts as completion.
2. Build verified virtual venue dataset (small real cohort first); independently check tour URLs, actual availability, provenance, coordinate and access/embedding restrictions. Track eligible vs unknown vs directory-only. Do not count the existing 16k+ address directory as virtual venues.
3. Adapt globe with synchronized cluster/marker/list/count/filter behavior, actual selection, visit and return. Desktop/mobile touch and keyboard/reduced-motion/fallback checks. Independent count reconciliation and no fabricated positions.
4. Test external tour fallback, blocked embed, failed/stale tour, invalid deep link, no results, no WebGL, low-bandwidth loading, and preservation of state.
5. Inspect rendered experience at representative desktop and phone sizes; verify smooth interaction, readable venue details, low visual clutter, responsive controls and actual link navigation. Benchmark on actual devices where available. Report what was implemented vs planned.
6. Keep focus on genuine books and current research P0; global network is the explicit venue discovery surface, not a replacement for the real bookstore entrance.

No TDA runtime changes, tour verification or live deployment are asserted by this document. Implementation decision: actual virtual environments default, optional other layers; this prevents the known directory-count proxy failure and is subject to user review.
