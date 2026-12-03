// V3 room data: compact runtime files for the React room (room/), built from the pipeline outputs.
//   data/snapshot.json + data/living.json (V2 shelves and books) + data/v3.json (Living Shelf lanes, Research Wing, venue)
// → public/data/room.json   (shelves, books with lane ids, wings, questions, debates, cross, tree, venues, venue shop)
// → public/data/papers.json (papers as arrays; loaded after first paint)
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { SECTION_PHRASE } from "../lib/living3.mjs";

const core = JSON.parse(await readFile("data/snapshot.json", "utf8"));
const liv = JSON.parse(await readFile("data/living.json", "utf8"));
const v3 = JSON.parse(await readFile("data/v3.json", "utf8"));
const venues = JSON.parse(await readFile("data/venues.json", "utf8"));
const B = { ...liv.books, ...core.books };
const P = { ...liv.papers, ...core.papers, ...v3.papers };

const cov = (c) => (!c ? null : c.isbn && !c.i ? null : c.of === "isbn" || c.of === "edition" || c.of === "work" ? `https://covers.openlibrary.org/b/id/${c.i}-M.jpg` : c.i ? `https://covers.openlibrary.org/b/id/${c.i}-M.jpg` : null);

// papers: index them in the order first used
const pIdx = new Map(); const F = []; const Dm = []; const papers = [];
const fi = (arr, v) => { if (v == null) return -1; let i = arr.indexOf(v); if (i < 0) { arr.push(v); i = arr.length - 1; } return i; };
const pid = (id) => {
  if (pIdx.has(id)) return pIdx.get(id);
  const p = P[id]; if (!p) return null;
  const url = p.url ? (p.url.startsWith("https://doi.org/") ? "@" + p.url.slice(16) : p.url) : "";
  papers.push([p.t, (p.au || []).slice(0, 2).join(", ") + ((p.nAu || 0) > 2 ? " et al." : ""), p.y, p.venue || "", p.v, p.ev ?? 1, p.cites || 0, p.oa?.is ? 1 : 0, url, fi(F, p.field), (p.domains || []).map((d) => fi(Dm, d)), p.date || ""]);
  pIdx.set(id, papers.length - 1); return papers.length - 1;
};
const ids = (a) => (a || []).map(pid).filter((x) => x != null);

// venue (P1): Harry Hartog shelves
const vshelves = (v3.venue?.shelves || []).map((s) => ({ id: s.id, title: s.title, by: s.by, note: s.note, src: s.source, items: s.items.filter((x) => x.isbn).map((x) => "hh-" + x.isbn) }));
const venueItems = {}; for (const s of v3.venue?.shelves || []) for (const it of s.items) if (it.isbn) venueItems["hh-" + it.isbn] ||= it;

const shelves0 = core.shelves;
const shelves = [...core.shelves.map((s) => ({ id: s.id, title: s.title, note: s.note, src: s.source || null, section: s.section || null, items: s.items.filter((id) => B[id]) })), ...vshelves.map((s) => ({ ...s, venue: "harry-hartog" }))];
const onShelf = new Set(shelves.flatMap((s) => s.items));
const books = {};
for (const id of onShelf) {
  const b = B[id]; const hh = venueItems[id];
  let L = v3.livingBooks3[id]; let T = L ? v3.topics[L.key] : null;
  // A book that joined the shelves after the last research pass (the daily shelf refresh ran, the research pass did
  // not): use its shelf section's research and say so, so every book on the shelves still re-shelves the room.
  if (!T) {
    const sh = shelves0.find((x) => x.items.includes(id)); const sec = sh?.section || "fiction";
    const key = Object.keys(v3.topics).find((k) => v3.topics[k].phrase === (SECTION_PHRASE[sec] || SECTION_PHRASE.fiction));
    if (key) { T = v3.topics[key]; L = { key, phrase: T.phrase, own: false, section: sec, late: true }; }
  }
  const fix = v3.coverFix?.[id];
  let img = fix === null ? null : fix ? `https://covers.openlibrary.org/b/id/${fix.i}-M.jpg` : b?.cover?.i ? `https://covers.openlibrary.org/b/id/${b.cover.i}-M.jpg` : null;
  if (hh && fix === undefined) img = null;
  const base = b || { t: hh.title, a: hh.author ? [hh.author] : [], isbn: hh.isbn };
  books[id] = {
    t: base.t, a: base.a || [], y: base.y || null, pub: base.pub || [], isbn: base.isbn || null, img,
    ev: (base.evidence || []).map((e) => e.name || e.source || e).filter((x) => typeof x === "string").slice(0, 3),
    links: (base.links || []).map((l) => [l.label || l.name || "Edition", l.url]).filter((l) => l[1]).slice(0, 2),
    ol: base.ol ? "https://openlibrary.org" + base.ol : null,
    wc: `https://search.worldcat.org/search?q=${base.isbn ? "bn:" + base.isbn : encodeURIComponent(base.t)}`,
    phrase: L?.phrase || null,
    frm: !L ? null : L.late ? `new on the shelf since the last research pass, so the ${L.section} section's phrase for now` : L.own ? (L.by === "tda" ? "phrase assigned by TDA from the publisher description" : L.by === "bic" ? "the shop's own BIC subject for this book" : "the book's catalogue subject on Open Library") : `no usable subject, so the ${L.section} section's phrase`,
    lanes: T ? [ids(T.history), ids(T.evidence), ids(T.latest), ids(T.other)] : [[], [], [], []],
    ...(hh ? { shop: { price: hh.price, url: hh.url, available: hh.available, rank: hh.rank } } : {}),
  };
}
const questions = v3.questions.map((q) => ({ w: q.wing, q: q.q, n: q.name, src: q.src, c: q.n12 ?? 0, lm: ids(q.landmark), rc: ids(q.recent), rv: ids(q.reviews) }));
const debates = Object.fromEntries(Object.entries(v3.debates).map(([w, ds]) => [w, ds.map((d) => ({ t: pid(d.target), r: ids(d.replies), n: d.n })).filter((d) => d.t != null)]));
const cross = Object.fromEntries(Object.entries(v3.cross).map(([w, a]) => [w, ids(a)]));
const qfile = JSON.parse(await readFile("content/research/questions.json", "utf8"));
const tree = v3.tree ? { q: v3.tree.q, note: qfile.tree.note, branches: v3.tree.branches.map((b) => ({ name: b.name, leaves: b.leaves.map((l) => ({ name: l.name, papers: ids(l.papers), books: (l.books || []).map((x) => ({ t: x.t, a: x.a, y: x.y, img: x.cover?.i ? `https://covers.openlibrary.org/b/id/${x.cover.i}-M.jpg` : null, ol: "https://openlibrary.org" + x.ol })) })) })) } : null;
const room = {
  generatedAt: v3.generatedAt, snapshot: core.generatedAt, frontChecked: "2026-12-02",
  rules: { grade: "a rule on OpenAlex metadata, not a judgment of the work", cites: "times cited = attention, never importance" },
  shelves, books, wings: core.wings.map((w) => ({ id: w.id, name: w.name })), questions, debates, cross, tree,
  questionsMeta: v3.questionsMeta,
  venues: venues.venues.filter((v) => v.visit_status === "verified_available").map((v) => ({ n: v.name, where: [v.locality, v.country].filter(Boolean).join(", "), x: v.experience || "", u: v.visit_url })),
  shop: v3.venue ? { id: v3.venue.id, name: v3.venue.name, city: v3.venue.city, branch: v3.venue.branch, site: v3.venue.site, recommends: v3.venue.recommendsPage, e: v3.venue.e_level, eNote: v3.venue.e_note, checkedAt: v3.venue.checkedAt } : null,
};
await mkdir("room/public/data", { recursive: true });
await writeFile("room/public/data/room.json", JSON.stringify(room));
await writeFile("room/public/data/papers.json", JSON.stringify({ F, D: Dm, papers }));
const n = Object.keys(books).length;
console.log({ books: n, withLanes: Object.values(books).filter((b) => b.lanes.some((l) => l.length)).length, covers: Object.values(books).filter((b) => b.img).length, papers: papers.length, roomKB: Math.round(JSON.stringify(room).length / 1024), papersKB: Math.round(JSON.stringify(papers).length / 1024) });
