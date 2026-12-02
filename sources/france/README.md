# France bookshop directory sources

This is a source-backed place directory, not a stock feed. Keep the datasets separate: the Ministry of Culture index and mapped magOSM/OpenStreetMap locations overlap and must never be summed or joined by name without a matching identifier.

- `fr-ministry-original.csv`: source snapshot under Licence Ouverte 2.0, from the French Ministry of Culture's `Base des librairies en France` (updated 20 April 2026).
- `content/places/fr-ministry.json`: 3,173 normalized name/commune/postcode groups from 3,237 rows, in 1,386 communes. This source lacks branch coordinates, street addresses and official websites.
- `content/places/fr-openstreetmap.json`: 4,025 mapped shop records from the magOSM `shop=books` query, extracted 1 December 2026. 1,880 records list a syntactically valid website URL; website destinations and opening status were not manually audited.
- The OSM-derived index is distributed under ODbL. Preserve attribution to © OpenStreetMap contributors, link to https://www.openstreetmap.org/copyright, and make the JSON downloadable from the product.
- The exact-edition handoffs in `content/places/bookshop-edition-paths.json` are a small, separately checked sample; they do not prove branch-level stock.

Refresh the current source snapshots with `npm run refresh:france-bookshops`. This fetches magOSM's public WFS response and rebuilds the normalized indexes from the included Ministry CSV. Review the generated counts and source timestamp before publishing. The fetcher rejects incomplete responses and the importer rejects out-of-region coordinates or unexpectedly small results.
