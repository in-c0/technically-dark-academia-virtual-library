# Front table and bestseller shelves

Show real books on first entry into `/library`. The front table is the first browsable shelf and shows the eight records marked `front`, in file order. Put `browse` records in the subject shelves and the four `familiar` titles on a “Familiar favourites” shelf. This is a curated Australian bookshop selection, not a national ranking or a reflection of any single store’s current stock.

## Data

`content/catalogue/au-bestsellers-2026-12-02.json` contains 20 title records with authors, an exact print ISBN, browsable subject, verified edition links, and one cover reference per book. This launch snapshot combines the Australian Booksellers Association buying-group list, Books+Publishing reports, Dymocks lists, and Readings sales lists. As bestseller rankings are work-level evidence, the edition chosen for TDA can differ from the one counted by a chart. For evergreen titles, use the “Familiar favourites” label. Do not silently treat the snapshot as a live chart.

## UI contract

- In `/library`, give the front table the first visual browsing area. Preserve editorial order through mobile horizontal navigation or desktop wrapping. Put TDA originals in their own shelf.
- Each card has a legible title and author and opens `/book/:id`. The book page shows the ISBN plus the selected edition’s published metadata. For a stable route use the record's ID. Match ISBNs before combining edition-level links. The Sydney reading-paths pack already has separately verified edition and provider data for its own records.
- Render real cover art through a source or licence that allows TDA display. `coverReference` identifies the edition’s source and image URL for review. `displayPermission: unverified` provides no clearance to hotlink, download as public assets, or republish. Use a text-first book card until cover display is cleared.
- A verified retailer listing gets **Open at [bookseller]**. A publisher listing gets **View at [publisher]**. Keep these in the same book details panel, and preserve scroll and focus on return. A destination does not prove branch-level stock, a reservation or a commercial relationship.
- **The German Ward** also has **Read an extract at Dymocks**. This outbound link has no effect on eligibility for TDA’s in-app reading room. Show **Open Book** only when TDA has a verified eligible text or in-app preview. No excerpt text is bundled in this change.

## Acceptance

1. First entry shows The German Ward, Peck & Peck, Chain Reaction, Sabr, Simple Weeknights, A Sprinkle in Time, American Hagwon and A Court of Splintered Harmony as real published books without a genre/search prerequisite.
2. Kids & Comics and Cooking show books from their own categories. Original fiction remains discoverable on its own shelf.
3. Opening a book opens the matching publisher or retailer edition and retains the position when returning. Where stock is absent from the data, the screen offers the provider link without a stock claim.
4. The cover uses a permitted source for the exact displayed ISBN, or the card keeps its text visible without cover art. The legal ability to render external art is an integration check, not a conclusion from a successful image download.
