// Build the static snapshot the site reads: data/snapshot.json.
// Runs on the Cloudflare Pages build (fresh data on every deploy; the daily Worker cron
// triggers a deploy) and locally. If a fresh pull collapses, the committed snapshot stays.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { collectAll, saneReplacement } from "../lib/collect.mjs";

const au = JSON.parse(await readFile("content/catalogue/au-bestsellers-2026-12-02.json", "utf8"));
let prev = null; try { prev = JSON.parse(await readFile("data/snapshot.json", "utf8")); } catch {}
const fails = [];
const timer = setTimeout(() => { console.error("data build timed out; keeping committed snapshot"); process.exit(0); }, 12 * 60e3);
let snap;
try { snap = await collectAll({ au, log: (m) => fails.push(m), contact: process.env.TDA_CONTACT || "" }); }
catch (e) { console.error("collect failed; keeping committed snapshot:", e.message); process.exit(0); }
clearTimeout(timer);
const s = saneReplacement(prev, snap);
console.log(JSON.stringify({ books: Object.keys(snap.books).length, papers: Object.keys(snap.papers).length, shelves: snap.shelves.map((x) => `${x.id}:${x.items.length}`).join(" "), wings: snap.wings.map((w) => `${w.id}:${w.shelves.map((x) => x.items.length).join("/")}`).join(" "), sources: snap.sources, tookMs: snap.tookMs, failed: fails.length }));
if (!s.ok) { console.error("sanity guard: keeping committed snapshot —", s.why); process.exit(0); }
// Ship two static files: core (everything on the shelves) and living (Living Shelf graph,
// loaded the first time a reader opens a book or paper).
const coreBooks = new Set(snap.shelves.flatMap((x) => x.items));
const corePapers = new Set([...snap.wings.flatMap((w) => w.shelves.flatMap((x) => x.items)), ...snap.retracted]);
const pick = (o, ks) => Object.fromEntries(ks.filter((k) => o[k] != null).map((k) => [k, o[k]]));
const core = { ...snap, books: {}, papers: {}, livingBooks: undefined, livingPapers: undefined };
const living = { generatedAt: snap.generatedAt, books: {}, papers: {}, livingBooks: snap.livingBooks, livingPapers: snap.livingPapers };
for (const [id, b] of Object.entries(snap.books)) (coreBooks.has(id) ? core.books : living.books)[id] = coreBooks.has(id) ? b : pick(b, ["id", "t", "a", "y", "cover", "ol", "isbn", "eb", "ia", "pub"]);
for (const [id, p] of Object.entries(snap.papers)) (corePapers.has(id) ? core.papers : living.papers)[id] = corePapers.has(id) ? p : pick(p, ["id", "t", "au", "nAu", "date", "y", "venue", "v", "oa", "cites", "url", "field"]);
await mkdir("data", { recursive: true });
await writeFile("data/snapshot.json", JSON.stringify(core));
await writeFile("data/living.json", JSON.stringify(living));
console.log("wrote core", (JSON.stringify(core).length / 1024).toFixed(0) + " KB", "living", (JSON.stringify(living).length / 1024).toFixed(0) + " KB");
