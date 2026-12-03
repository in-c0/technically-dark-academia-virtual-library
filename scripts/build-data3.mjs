// V3 data: Living Shelf lanes for every shelf book + the question-led Research Wing.
// Reads the V2 snapshot (data/snapshot.json + data/living.json) and writes data/v3.json.
// Same rule as V2: if the pull collapses, the committed data/v3.json stays.
import { readFile, writeFile } from "node:fs/promises";
import { makeFetcher, WINGS } from "../lib/collect.mjs";
import { collectLiving3, collectWing3 } from "../lib/living3.mjs";
import { collectHarryHartog } from "../lib/venue.mjs";

const core = JSON.parse(await readFile("data/snapshot.json", "utf8"));
const living = JSON.parse(await readFile("data/living.json", "utf8"));
const questions = JSON.parse(await readFile("content/research/questions.json", "utf8"));
const auSubj = JSON.parse(await readFile("content/catalogue/au-subjects-2026-12-02.json", "utf8"));
const extraSubjects = Object.fromEntries(Object.entries(auSubj.books).map(([k, v]) => ["au-" + k, v.subjects]));
const nt = (t) => String(t || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const auByTitle = Object.fromEntries(Object.keys(auSubj.books).map((k) => [nt(core.books["au-" + k]?.t), "au-" + k]).filter(([t]) => t));
let prev = null; try { prev = JSON.parse(await readFile("data/v3.json", "utf8")); } catch {}
const snap = { ...core, books: { ...living.books, ...core.books } };
const logs = [];
const timer = setTimeout(() => { console.error("v3 data timed out; keeping committed data/v3.json"); process.exit(0); }, (Number(process.env.TDA_V3_BUDGET_MS) || 7 * 60e3) + 60e3);
const F = makeFetcher({ log: (m) => (logs.push(m), /^429/.test(m) && logs.filter((x)=>/^429/.test(x)).length<4 && console.log(m)), concurrency: 6, perSource: { openalex: 4, "openalex-topic": 2 }, deadline: Date.now() + (Number(process.env.TDA_V3_BUDGET_MS) || 7 * 60e3) });
const contact = process.env.TDA_CONTACT || "";
const t0 = Date.now(); const tick = process.env.CF_PAGES ? null : setInterval(() => console.log("…", Math.round((Date.now() - t0) / 1000) + "s", JSON.stringify(F.stats)), 20000); tick?.unref();
// P1 venue first: its shelves join the bookshop, so every one of its books gets a Living Shelf too.
let venue = null;
try { venue = await collectHarryHartog(F); } catch (e) { console.error("venue pull failed", e.message); }
if (!venue?.shelves?.length) { try { venue = prev?.venue || null; } catch {} }
const GENRE = { "Science Fiction & Fantasy": "fantasy", Crime: "thriller", "Crime & Thriller": "thriller", Fiction: "fiction", "Literary Fiction": "fiction", Biography: "biography", History: "history", Science: "science", Business: "business", "Philosophy & Psychology": "psychology", "Self Development": "psychology", Poetry: "poetry", Romance: "romance", Teen: "young", "Young Adult": "young", Art: "art" };
const venueShelves = [];
for (const sh of venue?.shelves || []) {
  const items = [];
  for (const it of sh.items) {
    if (!it.isbn) continue;
    const id = "hh-" + it.isbn; items.push(id);
    // BIC subjects ("Gender studies: men"): keep the specific part after a generic head ("Age groups: adolescents" → "adolescents")
    const GEN = /^(age groups|interest age|diaries|advice on|general|children's|teenage|self-help & personal development|fiction|literary studies)/i;
    const bic = it.tags.filter((t) => /^bic_subject_/.test(t)).map((t) => t.replace(/^bic_subject_/, "").trim()).map((t) => { const [h, r] = t.split(/:\s*/); return r && GEN.test(h) ? r : h; }).filter((t) => !GEN.test(t));
    const genre = (it.tags.find((t) => /^genre_/.test(t)) || "").replace(/^genre_/, "");
    // the same title on the front table already has TDA-assigned phrases: reuse them for the shop's edition
    if (auByTitle[nt(it.title)]) extraSubjects[id] = extraSubjects[auByTitle[nt(it.title)]];
    snap.books[id] ||= { id, t: it.title, a: it.author ? [it.author] : [], isbn: it.isbn, subj: [...new Set([...bic, ...(it.themes || [])])], sec: GENRE[genre] || null, cover: { isbn: it.isbn, of: "isbn" }, why: "venue" };
  }
  venueShelves.push({ id: sh.id, title: sh.title, items, section: null });
}
snap.shelves = [...snap.shelves, ...venueShelves];
// Cover language check: a work-level cover can belong to any edition (V2 showed a Greek cover for an English book).
// For every shelf book whose cover is a work cover, find the edition that owns the cover; if it is not English, use an
// English edition's cover, else none (the UI draws a text cover).
const coverFix = {};
await Promise.all(Object.values(snap.books).filter((b) => b.cover?.of === "work" && b.ol && snap.shelves.some((x) => x.items.includes(b.id))).map(async (b) => {
  const j = await F.getJSON(`https://openlibrary.org${b.ol}/editions.json?limit=100`, { source: "openlibrary-editions", timeout: 25000 });
  const eds = j?.entries || []; if (!eds.length) return;
  const own = eds.find((e) => (e.covers || []).includes(b.cover.i));
  const eng = (e) => (e.languages || []).some((l) => l.key === "/languages/eng");
  const nt = (t) => String(t || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  // keep when the cover's edition is English, or carries no language but the same (Latin-script) title as the book
  if (!own || eng(own) || (!(own.languages || []).length && nt(own.title) && nt(own.title) === nt(b.t))) return;
  const alt = eds.find((e) => eng(e) && (e.covers || []).some((c) => c > 0));
  coverFix[b.id] = alt ? { i: alt.covers.find((c) => c > 0), of: "edition", ed: alt.key } : null;
}));
// Venue books: Open Library cover for the shop's exact ISBN, if one exists (checked, not assumed).
await Promise.all(Object.values(snap.books).filter((b) => b.why === "venue").map(async (b) => {
  const j = await F.getJSON(`https://openlibrary.org/isbn/${b.isbn}.json`, { source: "openlibrary-isbn", timeout: 20000 });
  if (!j) return; // unknown, not "no cover"
  const c = (j.covers || []).find((x) => x > 0);
  coverFix[b.id] = c ? { i: c, of: "isbn" } : null;
}));
const [L, W] = await Promise.all([collectLiving3(F, snap, { contact, log: (m) => console.log(m), extraSubjects }), collectWing3(F, { wings: WINGS, questions, contact })]);
clearTimeout(timer);
const all = { ...L.papers, ...W.papers };
// ship only papers something on screen refers to
const used = new Set();
for (const t of Object.values(L.topics)) for (const k of ["history", "evidence", "latest", "other"]) t[k].forEach((x) => used.add(x));
for (const q of W.questions) [...q.landmark, ...q.recent, ...q.reviews].forEach((x) => used.add(x));
for (const d of Object.values(W.debates).flat()) { used.add(d.target); d.replies.forEach((x) => used.add(x)); }
Object.values(W.cross).flat().forEach((x) => used.add(x));
W.tree?.branches.forEach((b) => b.leaves.forEach((l) => l.papers.forEach((x) => used.add(x))));
const papers = Object.fromEntries([...used].filter((id) => all[id]).map((id) => [id, all[id]]));
// keep subjects the v3 pass fetched for books (Living Shelf labels need them)
const subj = {}; for (const id of Object.keys(L.livingBooks3)) subj[id] = (snap.books[id]?.subj || []).slice(0, 6);
const out = { schema: 3, generatedAt: new Date().toISOString(), tookMs: Date.now() - t0, sources: Object.entries(F.stats).map(([id, s]) => ({ id, ...s })),
  questionsMeta: { checkedOn: questions.checkedOn, method: questions.method, license: questions.license },
  topics: L.topics, auSubjects: auSubj, venue, coverFix, livingBooks3: L.livingBooks3, subj, questions: W.questions, debates: W.debates, cross: W.cross, tree: W.tree, papers };
const shelfN = new Set(snap.shelves.flatMap((s) => s.items)).size;
const cov = Object.keys(out.livingBooks3).length;
console.log(JSON.stringify({ shelfBooks: shelfN, living: cov, own: Object.values(out.livingBooks3).filter((x) => x.own).length, topics: Object.keys(out.topics).length, papers: Object.keys(papers).length, questions: out.questions.length, debates: Object.values(out.debates).flat().length, cross: Object.values(out.cross).flat().length, tookMs: out.tookMs, sources: out.sources, fails: logs.length }));
if (prev && (cov < Object.keys(prev.livingBooks3 || {}).length * 0.6 || Object.keys(papers).length < Object.keys(prev.papers || {}).length * 0.4)) { console.error("sanity guard: keeping committed data/v3.json"); process.exit(0); }
await writeFile("data/v3.json", JSON.stringify(out));
console.log("wrote data/v3.json", (JSON.stringify(out).length / 1024).toFixed(0) + " KB");
