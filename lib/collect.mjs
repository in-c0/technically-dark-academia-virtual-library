// TDA data collector. Runs unchanged in Node 22 (scripts/build-data.mjs, also on the
// Cloudflare Pages build) so the site ships one static snapshot. No client-side API fan-out.
//
// Honesty rules baked in here (the UI only renders what this file labels):
// - Open Library "trending" = reader activity on openlibrary.org, never "bestseller".
// - Citation counts are shown as counts with their date, never as importance.
// - Preprint vs peer-reviewed comes from OpenAlex location metadata, not guessed from titles.
// - "Replies & critiques" are keyword matches on titles of citing works, labelled as such.

const UA = "TDA-Virtual-Library/2 (+https://tda-virtual-library.pages.dev)";
const OL = "https://openlibrary.org";
const OA = "https://api.openalex.org";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Local runs only (TDA_FETCH=curl): some sandboxes route Node's fetch through an exhausted egress; curl takes another.
async function curlFetch(url, timeout) {
  const { execFile } = await import("node:child_process");
  return new Promise((resolve) => execFile("curl", ["-s", "-L", "-m", String(Math.ceil(timeout / 1000)), "-A", UA, "-H", "Accept: application/json", "-D", "-", url.replace(/ /g, "%20").replace(/"/g, "%22")], { maxBuffer: 64e6 }, (err, out) => {
    if (err && !out) return resolve({ status: 599, ok: false, headers: { get: () => null }, json: async () => null });
    const parts = out.split(/\r?\n\r?\n/); let i = 0; while (i < parts.length - 1 && /^HTTP\//.test(parts[i + 1] || "")) i++;
    const head = parts[i] || ""; const body = parts.slice(i + 1).join("\n\n");
    const status = Number((head.match(/^HTTP\/[\d.]+ (\d+)/m) || [])[1] || 599);
    const h = Object.fromEntries(head.split(/\r?\n/).slice(1).map((l) => [l.split(":")[0].toLowerCase(), l.slice(l.indexOf(":") + 1).trim()]));
    resolve({ status, ok: status >= 200 && status < 300, headers: { get: (k) => h[k.toLowerCase()] ?? null }, json: async () => JSON.parse(body) });
  }));
}

export function makeFetcher({ log = () => {}, concurrency = 4, perSource = { openalex: 3 }, deadline = Infinity } = {}) {
  const lanes = {}; const stats = {}; const F_deadline = () => deadline;
  const lane = (k) => (lanes[k] ||= { active: 0, queue: [], max: perSource[k] || concurrency });
  const run = async (k, fn) => {
    const L = lane(k);
    while (L.active >= L.max) await new Promise((r) => L.queue.push(r));
    L.active++;
    try { return await fn(); } finally { L.active--; const n = L.queue.shift(); if (n) n(); }
  };
  // OpenAlex allows ~10 requests/s per client; space every OpenAlex call ≥ 120 ms apart across all lanes.
  let nextOA = 0;
  const paceOA = async () => { const now = Date.now(); const at = Math.max(now, nextOA); nextOA = at + (Number(process.env?.TDA_OA_PACE_MS) || 120); if (at > now) await sleep(at - now); };
  // Optional on-disk cache (local runs only: TDA_CACHE_DIR) so an interrupted pull resumes instead of re-asking.
  const cacheDir = typeof process !== "undefined" ? process.env.TDA_CACHE_DIR : null;
  let fsm = null, cryp = null;
  const ckey = async (url) => { cryp ||= await import("node:crypto"); return cryp.createHash("sha1").update(url).digest("hex"); };
  async function getJSON(url, opts = {}) {
    if (!cacheDir) return getJSON0(url, opts);
    fsm ||= await import("node:fs/promises");
    const f = `${cacheDir}/${await ckey(url)}.json`;
    try { const j = JSON.parse(await fsm.readFile(f, "utf8")); const s = (stats[opts.source || "misc"] ||= { ok: 0, failed: 0, skipped: 0 }); s.ok++; return j; } catch {}
    const j = await getJSON0(url, opts);
    if (j) { await fsm.mkdir(cacheDir, { recursive: true }); await fsm.writeFile(f, JSON.stringify(j)); }
    return j;
  }
  async function getJSON0(url, { source = "misc", tries = url.startsWith(OA) ? (Number(process.env?.TDA_OA_TRIES) || 6) : 4, timeout = 25000 } = {}) {
    const s = (stats[source] ||= { ok: 0, failed: 0, skipped: 0 });
    if (Date.now() > F_deadline()) { s.skipped++; return null; }
    return run(source, async () => {
      if (Date.now() > F_deadline()) { s.skipped++; return null; }
      for (let i = 0; i < tries; i++) {
        if (i > 0 && Date.now() > F_deadline()) break;
        if (url.startsWith(OA)) await paceOA();
        const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), timeout);
        try {
          const r = await (process.env?.TDA_FETCH === "curl" ? curlFetch(url, timeout) : fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" }, signal: ctl.signal }));
          if (r.status === 429) { clearTimeout(t); log(`429 ${source} retry-after=${r.headers.get("retry-after")}`); if (Date.now() > F_deadline()) break; const ra = Number(r.headers.get("retry-after")) || 0; await sleep(Math.min(Number(process.env?.TDA_429_WAIT_MS) || 15000, Math.max(ra * 1000, 2500 * (i + 1)))); /* Retry-After can be hours (daily quota): never park a lane on it */ continue; }
          if (r.status >= 500) { clearTimeout(t); await sleep(1200 * (i + 1)); continue; }
          if (!r.ok) { clearTimeout(t); break; }
          const j = await r.json(); clearTimeout(t); s.ok++; return j; // the timeout also covers a stalled body
        } catch (e) { clearTimeout(t); await sleep(900 * (i + 1)); }
      }
      s.failed++; log(`fail ${source} ${url.slice(0, 160)}`); return null;
    });
  }
  return { getJSON, stats };
}

/* ---------------- Books (Open Library) ---------------- */

const BOOK_FIELDS = "key,title,author_name,author_key,first_publish_year,cover_i,cover_edition_key,publisher,ebook_access,ia,edition_count,isbn,subject,language,editions,editions.key,editions.cover_i,editions.language,editions.isbn,editions.publisher,editions.title,editions.ia,editions.ebook_access";
const EN = "&lang=en";

// Bookshop sections → Open Library subject queries for popular contemporary works.
export const SECTIONS = [
  { id: "fiction", name: "Fiction", q: 'subject:"fiction"', kw: ["fiction", "novel"] },
  { id: "thriller", name: "Crime & Thriller", q: 'subject:"thriller" OR subject:"detective and mystery stories"', kw: ["thriller", "mystery", "crime", "detective", "suspense"] },
  { id: "fantasy", name: "Fantasy & Sci-Fi", q: 'subject:"fantasy fiction" OR subject:"science fiction"', kw: ["fantasy", "science fiction", "dragons", "magic"] },
  { id: "science", name: "Popular Science", q: '(subject:"popular works" OR subject:"science" OR subject:"cosmology") -subject:"fiction" -subject:"science fiction" -subject:"juvenile fiction"', kw: ["science", "physics", "biology", "evolution", "universe", "cosmology", "brain"] },
  { id: "history", name: "History", q: 'subject:"history" -subject:"fiction" -subject:"juvenile fiction"', kw: ["history", "war", "civilization"] },
  { id: "philosophy", name: "Philosophy & Ideas", q: 'subject:"philosophy" -subject:"fiction" -subject:"juvenile fiction"', kw: ["philosophy", "ethics", "stoic", "meaning"] },
  { id: "psychology", name: "Mind & Self", q: '(subject:"psychology" OR subject:"self-help techniques") -subject:"fiction"', kw: ["psychology", "self-help", "habits", "happiness", "success"] },
  { id: "business", name: "Business & Money", q: '(subject:"business" OR subject:"economics" OR subject:"finance, personal") -subject:"fiction"', kw: ["business", "economics", "finance", "money", "management", "investing"] },
  { id: "tech", name: "Technology & AI", q: '(subject:"artificial intelligence" OR subject:"technology" OR subject:"computers") -subject:"fiction"', kw: ["artificial intelligence", "technology", "computers", "internet"] },
  { id: "biography", name: "Biography & Memoir", q: '(subject:"biography" OR subject:"autobiography") -subject:"fiction"', kw: ["biography", "memoir", "autobiography"] },
  { id: "art", name: "Art, Design & Music", q: '(subject:"art" OR subject:"design" OR subject:"music") -subject:"fiction" -subject:"juvenile fiction"', kw: ["art", "design", "music", "architecture", "photography"] },
  { id: "poetry", name: "Poetry & Essays", q: '(subject:"poetry" OR subject:"essays") -subject:"juvenile fiction"', kw: ["poetry", "poems", "essays"] },
  { id: "young", name: "Young Adult", q: 'subject:"young adult fiction"', kw: ["young adult", "juvenile", "teen"] },
];

const NOW_YEAR = () => new Date().getUTCFullYear();

function olBook(d, why) {
  if (!d || !d.key || !d.title) return null;
  const id = d.key.replace("/works/", "");
  const isbn = (d.isbn || []).find((x) => /^97[89]\d{10}$/.test(x)) || null;
  // Prefer the edition Open Library matched to the reader's language (lang=en): its cover and ISBN.
  const ed0 = d.editions?.docs?.[0]; const ed = ed0 && (!ed0.language || ed0.language.includes("eng")) ? ed0 : null;
  return {
    id, t: d.title, a: (d.author_name || []).slice(0, 3), y: d.first_publish_year || null,
    cover: ed?.cover_i ? { i: ed.cover_i, of: "edition", ed: ed.key } : d.cover_i ? { i: d.cover_i, of: "work" } : null,
    pub: (ed?.publisher || d.publisher || []).slice(0, 2), isbn: (ed?.isbn || []).find((x) => /^97[89]\d{10}$/.test(x)) || isbn, ol: d.key,
    // Borrow/read links must open the edition shown, so take ia from the English edition only.
    eb: ed ? (ed.ebook_access || null) : null, ia: ed && Array.isArray(ed.ia) ? ed.ia[0] || null : null, n: d.edition_count || null,
    ak: (d.author_key || [])[0] || null, // aligned with author_name[0]
    subj: (d.subject || []).slice(0, 10), why: why || null,
  };
}

export function sectionOf(b) {
  const s = (b.subj || []).join(" | ").toLowerCase();
  if (!s) return null;
  for (const sec of SECTIONS) if (sec.id !== "fiction" && sec.kw.some((k) => s.includes(k))) return sec.id;
  return SECTIONS[0].kw.some((k) => s.includes(k)) ? "fiction" : null;
}

const JUNK = /question bank|class \d+|cbse|exam prep|workbook|coloring book|notebook|study guide|summary of|sparknotes|lined journal|planner/i;
const junk = (b) => !b || !b.cover || JUNK.test(b.t) || (b.a || []).some((a) => /educart|experts$/i.test(a));

export async function collectBooks(F) {
  const books = {}; const shelves = [];
  const add = (b) => { if (!b) return null; if (!books[b.id]) books[b.id] = b; return books[b.id]; };
  const Y = NOW_YEAR();

  for (const [period, title] of [["daily", "Most opened today"], ["weekly", "Most opened this week"], ["monthly", "Most opened this month"]]) {
    const j = await F.getJSON(`${OL}/trending/${period}.json?limit=120`, { source: "openlibrary-trending", timeout: 30000 });
    const items = (j?.works || []).map((w) => add(olBook(w, `trending-${period}`))).filter((b) => b && !junk(b) && (b.y || 0) >= 2005).map((b) => b.id);
    shelves.push({ id: `trending-${period}`, title, kind: "books", items: [...new Set(items)].slice(0, 30),
      note: `Books first published since 2005, ordered by how many people opened or logged them on openlibrary.org (${period}). Reader activity on one site, not a sales chart.`,
      source: { name: "Open Library trending", url: `https://openlibrary.org/trending/${period}` } });
  }

  {
    const q = `first_publish_year:[${Y - 1} TO ${Y}] language:eng`;
    const j = await F.getJSON(`${OL}/search.json?q=${encodeURIComponent(q)}&sort=readinglog&limit=80&fields=${BOOK_FIELDS}${EN}`, { source: "openlibrary-search", timeout: 30000 });
    const items = (j?.docs || []).map((d) => add(olBook(d, "new"))).filter((b) => b && !junk(b) && (b.y || 0) >= Y - 1).map((b) => b.id);
    shelves.push({ id: "new", title: `New in ${Y - 1}–${Y}`, kind: "books", items: items.slice(0, 30),
      note: `English-language works first published ${Y - 1}–${Y}, ordered by Open Library reading-log activity.`,
      source: { name: "Open Library search", url: `https://openlibrary.org/search?q=${encodeURIComponent(q)}&sort=readinglog` } });
  }

  for (const sec of SECTIONS) {
    const q = `(${sec.q}) first_publish_year:[2000 TO ${Y}] language:eng`;
    const j = await F.getJSON(`${OL}/search.json?q=${encodeURIComponent(q)}&sort=readinglog&limit=40&fields=${BOOK_FIELDS}${EN}`, { source: "openlibrary-search", timeout: 30000 });
    const items = (j?.docs || []).map((d) => add(olBook(d, `section-${sec.id}`))).filter((b) => b && !junk(b)).map((b) => { b.sec = b.sec || sec.id; return b.id; });
    shelves.push({ id: `sec-${sec.id}`, section: sec.id, title: sec.name, kind: "books", items: items.slice(0, 24),
      note: `Works first published 2000–${Y} filed under this subject on Open Library, ordered by reading-log activity.`,
      source: { name: "Open Library search", url: `https://openlibrary.org/search?q=${encodeURIComponent(q)}&sort=readinglog` } });
  }
  return { books, shelves };
}

// Front table: the dated, source-backed Australian bestseller selection kept in the repo.
export async function collectFrontTable(F, au) {
  if (!au || !au.books) return null;
  const books = {}; const items = [];
  await Promise.all(au.books.map(async (r) => {
    const isbn = r.edition?.isbn13;
    let cover = null, olKey = null, ia = null, eb = null, y = null, pub = [], subj = [], ak = null;
    if (isbn) {
      const j = await F.getJSON(`${OL}/search.json?q=isbn:${isbn}&limit=1&fields=key,author_key,author_name,cover_i,ia,ebook_access,first_publish_year,publisher,subject,editions,editions.key,editions.cover_i,editions.isbn`, { source: "openlibrary-isbn", timeout: 30000 });
      const d = j?.docs?.[0];
      if (d) {
        olKey = d.key; const ai = (d.author_name || []).findIndex((n) => n === (r.authors || [])[0]); ak = ai >= 0 ? (d.author_key || [])[ai] || null : null; ia = null; eb = null; // borrow links only via an English edition (none checked here) y = d.first_publish_year || null; pub = (d.publisher || []).slice(0, 2); subj = (d.subject || []).slice(0, 10);
        const ed = d.editions?.docs?.[0];
        if (ed?.cover_i && (ed.isbn || []).includes(isbn)) cover = { i: ed.cover_i, of: "isbn" };
        else if (d.cover_i) cover = { i: d.cover_i, of: "work" };
      }
      if (!cover) { // the exact ISBN's cover, if Open Library holds one
        const j2 = await F.getJSON(`${OL}/isbn/${isbn}.json`, { source: "openlibrary-isbn", timeout: 30000 });
        if (j2?.covers?.[0] > 0) cover = { i: j2.covers[0], of: "isbn" };
        if (j2?.publish_date && !y) y = Number(String(j2.publish_date).match(/\d{4}/)?.[0]) || null;
        if (j2?.publishers?.length && !pub.length) pub = j2.publishers.slice(0, 2);
      }
    }
    if (!cover) { // fall back to the work's cover by title + author, labelled as possibly another edition
      const j3 = await F.getJSON(`${OL}/search.json?title=${encodeURIComponent(r.title)}&author=${encodeURIComponent((r.authors || [])[0] || "")}&limit=1&fields=key,cover_i,first_publish_year`, { source: "openlibrary-isbn", timeout: 30000 });
      const d3 = j3?.docs?.[0]; if (d3?.cover_i) { cover = { i: d3.cover_i, of: "work" }; olKey = olKey || d3.key; y = y || d3.first_publish_year || null; }
    }
    const pubLink = (r.editionLinks || []).find((l) => l.kind === "publisher");
    const id = "au-" + r.id;
    books[id] = { id, t: r.title, a: r.authors || [], y, cover, isbn, ol: olKey, ia, eb, ak, pub: pubLink ? [pubLink.provider] : pub, subj,
      links: (r.editionLinks || []).map((l) => ({ label: l.kind === "publisher" ? `View at ${l.provider}` : `Open at ${l.provider}`, url: l.url, kind: l.kind })),
      evidence: (r.chartEvidenceIds || []).map((k) => au.sources[k]).filter(Boolean).map((s) => ({ name: s.name, url: s.url, period: s.period })),
      shelf: r.shelf, placement: r.placement, why: "front-table" };
  }));
  for (const r of au.books) items.push({ id: "au-" + r.id, placement: r.placement });
  const order = [...items.filter((x) => x.placement === "front"), ...items.filter((x) => x.placement !== "front")].map((x) => x.id);
  return { books, shelf: { id: "front-au", title: au.collectionName || "On the front table", kind: "books", items: order, market: au.market,
    note: `${au.selection} Sources checked ${au.verifiedOn}.`, source: { name: "Australian bestseller sources (ABA/BookScan, Readings, Dymocks, Penguin)", url: au.sources?.aba?.url } } };
}

// Living Shelf for books, computed per book (no shared section lists, which repeat the same
// titles across every book): more by the same author, related works on the book's most specific
// subject, and the newest works on that subject. No "opposing views" lane for books: no source
// gives per-book counter-arguments, and a keyword match on titles was misleading.
const GENERIC_SUBJ = /^(fiction|general|non-?fiction|accessible book|protected daisy|in library|large type books|lending library|internet archive wishlist|new york times (best ?seller|reviewed)|nyt:|literature|english literature|american literature|novels?|reading level|open library staff picks|juvenile (fiction|literature)|fiction in english|history|biography|english language|translations|long now manual|readers|textbooks|award|bestseller|book club)/i;
export function specificSubject(b) {
  const subj = (b.subj || []).filter((x) => x && x.length < 48 && !GENERIC_SUBJ.test(x));
  return subj.find((x) => !x.includes(",") && x.split(" ").length <= 4) || subj[0] || null;
}
// rotate a shared list per book so fallback shelves do not show the same titles on every book
const rot = (arr, seed) => { let h = 0; for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0; const k = arr.length ? h % arr.length : 0; return [...arr.slice(k), ...arr.slice(0, k)]; };
export async function collectBookLiving(F, books, shelves) {
  const Y = NOW_YEAR();
  const order = ["front-au", "trending-daily", "new", "trending-weekly", ...shelves.filter((x) => x.id.startsWith("sec-")).map((x) => x.id), "trending-monthly"];
  const queue = [...new Set(order.flatMap((id) => (shelves.find((x) => x.id === id)?.items || []).slice(0, id.startsWith("sec-") ? 12 : 30)))].map((id) => books[id]).filter(Boolean);
  // subjects for books that came without them (front table, trending)
  await Promise.all(queue.filter((b) => !(b.subj || []).length && b.ol && /^\/works\//.test(b.ol)).map(async (b) => { const j = await F.getJSON(`${OL}${b.ol}.json`, { source: "openlibrary-work", timeout: 30000 }); if (j?.subjects) b.subj = j.subjects.slice(0, 12); if (!b.ak && j?.authors?.[0]?.author?.key) b.ak = j.authors[0].author.key.replace("/authors/", ""); }));
  const living = {};
  const norm = (t) => String(t || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const keep = (j, why, not, titles) => (j?.docs || []).map((d) => olBook(d, why)).filter((x) => x && !junk(x) && !not.has(x.id) && !titles.has(norm(x.t)) && titles.add(norm(x.t))).map((x) => { if (!books[x.id]) books[x.id] = { ...x, aux: 1 }; return x.id; });
  await Promise.all(queue.map(async (b) => {
    const subj = specificSubject(b); const self = new Set([b.id]);
    // Open Library subject keys: lower case, spaces → underscores (exact subject match, unlike subject: text search)
    const key = subj ? subj.toLowerCase().trim().replace(/\s+/g, "_").replace(/[^\p{L}\p{N}_,'-]/gu, "") : null;
    const [au, rel, lat] = await Promise.all([
      b.ak ? F.getJSON(`${OL}/search.json?q=${encodeURIComponent(`author_key:${b.ak} language:eng`)}&sort=readinglog&limit=10&fields=${BOOK_FIELDS}${EN}`, { source: "openlibrary-living", timeout: 25000 }) : null,
      key ? F.getJSON(`${OL}/search.json?q=${encodeURIComponent(`subject_key:${key} language:eng first_publish_year:[1990 TO ${Y}]`)}&sort=readinglog&limit=16&fields=${BOOK_FIELDS}${EN}`, { source: "openlibrary-living", timeout: 25000 }) : null,
      key ? F.getJSON(`${OL}/search.json?q=${encodeURIComponent(`subject_key:${key} language:eng first_publish_year:[${Y - 2} TO ${Y}]`)}&sort=readinglog&limit=10&fields=${BOOK_FIELDS}${EN}`, { source: "openlibrary-living", timeout: 25000 }) : null,
    ]);
    const titles = new Set([norm(b.t)]);
    // Same author name can be a different person in the catalogue; drop works far older than this book.
    const kids = (x) => /juvenile|picture books|board books|children's stories/i.test((x || []).join(" | "));
    const author = keep({ docs: (au?.docs || []).filter((d) => (!b.y || !d.first_publish_year || d.first_publish_year >= b.y - 60) && (kids(b.subj) || !kids(d.subject)) && !/\ufffd/.test(d.title || "")) }, "living-author", self, titles).slice(0, 8);
    const not = new Set([b.id, ...author]);
    const related = keep(rel, "living-related", not, titles).slice(0, 8);
    related.forEach((x) => not.add(x));
    // Front-table books often have no subjects yet: fall back to the bookshop section they were shelved in.
    const AU_SEC = { "Crime & Thriller": "thriller", "Fantasy & Romance": "fantasy", "Science Fiction": "fantasy", Fiction: "fiction", "Biography & Memoir": "biography", "Personal Development": "psychology", Nonfiction: "history", "Kids & Comics": "young" };
    if (!related.length && b.shelf && AU_SEC[b.shelf]) { const sh = shelves.find((x) => x.section === AU_SEC[b.shelf]); if (sh) { living[b.id] = { subject: null, section: sh.title, author, related: rot(sh.items.filter((x) => !not.has(x)), b.id).slice(0, 6), latest: [] }; return; } }
    living[b.id] = { subject: subj, author, related, latest: keep(lat, "living-latest", not, titles).slice(0, 6) };
  }));
  return living;
}

/* ---------------- Research (OpenAlex) ---------------- */

export const WINGS = [
  { id: "ai", name: "Artificial Intelligence", f: "primary_topic.subfield.id:1702", blurb: "Reasoning, world models, learning systems" },
  { id: "life", name: "Life Sciences", f: "primary_topic.domain.id:1", blurb: "Regeneration, ageing, the shapes of life" },
  { id: "physics", name: "Physics & Cosmology", f: "primary_topic.field.id:31", blurb: "Spacetime, quantum matter, the early universe" },
  { id: "materials", name: "Materials & Energy", f: "primary_topic.field.id:25|21", blurb: "New matter, storage, conversion" },
  { id: "neuro", name: "Neuroscience", f: "primary_topic.field.id:28", blurb: "Consciousness, memory, neural interfaces" },
  { id: "math", name: "Mathematics", f: "primary_topic.field.id:26", blurb: "Proof, structure, open problems" },
  { id: "medicine", name: "Medicine & Health", f: "primary_topic.field.id:27", blurb: "Trials, diagnostics, public health" },
  { id: "earth", name: "Earth & Climate", f: "primary_topic.field.id:19|23", blurb: "Climate, oceans, planetary systems" },
  { id: "society", name: "Mind & Society", f: "primary_topic.field.id:32|33|20", blurb: "Psychology, economics, social science" },
  { id: "humanities", name: "Arts & Humanities", f: "primary_topic.field.id:12", blurb: "History, philosophy, literature, language" },
];

const PAPER_SELECT = "id,doi,title,publication_date,publication_year,authorships,primary_location,open_access,cited_by_count,counts_by_year,type,primary_topic,is_retracted,related_works";

function versionOf(w) {
  const loc = w.primary_location || {}; const st = loc.source?.type;
  if (w.is_retracted) return "retracted";
  if (w.type === "preprint" || (st === "repository" && !loc.is_published)) return "preprint";
  if (loc.is_published || st === "journal" || st === "conference") return "peer-reviewed";
  return "unknown";
}

function paper(w) {
  if (!w || !w.id || !w.title) return null;
  const id = w.id.replace("https://openalex.org/", "");
  const loc = w.primary_location || {};
  return {
    id, t: w.title.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim(), au: (w.authorships || []).slice(0, 3).map((a) => a.author?.display_name).filter(Boolean),
    nAu: (w.authorships || []).length, date: w.publication_date, y: w.publication_year,
    venue: loc.source?.display_name || null, type: w.type, v: versionOf(w),
    oa: { is: !!w.open_access?.is_oa, st: w.open_access?.oa_status || null, url: w.open_access?.oa_url || null },
    cites: w.cited_by_count ?? 0, cy: (w.counts_by_year || []).slice(0, 3).map((c) => [c.year, c.cited_by_count]),
    doi: w.doi || null, url: w.doi || loc.landing_page_url || w.id,
    topic: w.primary_topic?.display_name || null, field: w.primary_topic?.field?.display_name || null, ts: w.primary_topic?.score ?? null,
    rel: (w.related_works || []).slice(0, 6).map((x) => x.replace("https://openalex.org/", "")),
  };
}

const iso = (d) => d.toISOString().slice(0, 10);

export async function collectResearch(F, { living = true, contact = "" } = {}) {
  const papers = {}; const wings = [];
  const now = new Date(); const today = iso(now);
  const d4 = iso(new Date(now - 4 * 864e5)); const m18 = iso(new Date(now - 548 * 864e5)); const y2 = iso(new Date(now - 730 * 864e5));
  const base = `${OA}/works?select=${PAPER_SELECT}${contact ? `&mailto=${encodeURIComponent(contact)}` : ""}`;
  const add = (w) => { const p = paper(w); if (p && !papers[p.id]) papers[p.id] = p; return p && papers[p.id]; };
  const okType = "type:article|preprint|review";
  await Promise.all(WINGS.map(async (W, wi) => {
    const [pt, pp, fr, lm, rr] = await Promise.all([
      F.getJSON(`${base}&filter=${W.f},type:article|review,primary_location.source.is_core:true,from_publication_date:${d4},to_publication_date:${today},has_abstract:true&sort=publication_date:desc&per-page=8`, { source: "openalex" }),
      F.getJSON(`${base}&filter=${W.f},type:preprint,from_publication_date:${d4},to_publication_date:${today},has_abstract:true&sort=publication_date:desc&per-page=6`, { source: "openalex" }),
      F.getJSON(`${base}&filter=${W.f},${okType},from_publication_date:${m18},to_publication_date:${today}&sort=cited_by_count:desc&per-page=12`, { source: "openalex" }),
      F.getJSON(`${base}&filter=${W.f},type:article|review,cited_by_count:>500&sort=cited_by_count:desc&per-page=12`, { source: "openalex" }),
      F.getJSON(`${base}&filter=${W.f},${okType},from_publication_date:${y2},title.search:replication|replicate|reanalysis|"comment on"|"reply to"|refutation|rebuttal|retraction&sort=cited_by_count:desc&per-page=10`, { source: "openalex" }),
    ]);
    const ids = (j) => (j?.results || []).map(add).filter(Boolean).map((p) => p.id);
    wings[wi] = { id: W.id, name: W.name, blurb: W.blurb, shelves: [
      { id: "today", title: "Published this week", items: [...ids(pt), ...ids(pp)].filter((id) => (papers[id].ts ?? 1) >= 0.9).sort((a, b) => String(papers[b].date).localeCompare(String(papers[a].date))).slice(0, 12), note: "Newest records OpenAlex has indexed for this field in the last 4 days: journal articles from the CWTS core-journal list plus preprints. Newest first; not ranked by importance." },
      { id: "frontiers", title: "Research frontiers · cited fast", items: ids(fr), note: "Published in the last 18 months, ordered by how often they are already cited. That measures attention, not correctness or importance." },
      { id: "landmark", title: "Landmark papers · most cited", items: ids(lm), note: "The field's most-cited works in OpenAlex, ordered by citation count. Widely referenced (critics included), not proof that a claim is settled or that the work matters most." },
      { id: "replications", title: "Replications & replies", items: ids(rr), note: "Last 2 years. Titles that announce a replication, reanalysis, comment or reply. Matched on title keywords, so a few may only mention the word." },
    ] };
  }));
  { const seen = new Set(); for (const w of wings) { const t = w.shelves[0]; t.items = t.items.filter((id) => !seen.has(id) && seen.add(id)); } }
  const rt = await F.getJSON(`${base}&filter=is_retracted:true,from_publication_date:${y2}&sort=cited_by_count:desc&per-page=12`, { source: "openalex" });
  const retracted = (rt?.results || []).map(add).filter(Boolean).map((p) => p.id);

  const plive = {};
  if (living) {
    const allShelf = new Set(wings.flatMap((w) => w.shelves.flatMap((s) => s.items)));
    const cap = { frontiers: 8, landmark: 8, replications: 5 };
    const shelfIds = new Set(wings.flatMap((w) => w.shelves.filter((s) => cap[s.id]).flatMap((s) => s.items.slice(0, cap[s.id]))));
    const relIds = new Set(); for (const p of Object.values(papers)) (p.rel || []).forEach((r) => relIds.add(r));
    const relArr = [...relIds].filter((x) => !papers[x]);
    const batches = []; for (let i = 0; i < relArr.length; i += 50) batches.push(relArr.slice(i, i + 50));
    await Promise.all(batches.map(async (b) => {
      const j = await F.getJSON(`${base}&filter=openalex:${b.join("|")}&per-page=50`, { source: "openalex" });
      (j?.results || []).forEach((w) => { const p = add(w); if (p && !allShelf.has(p.id)) p.aux = 1; });
    }));
    await Promise.all([...shelfIds].map(async (pid) => {
      const p = papers[pid];
      const [refs, replies, latest] = await Promise.all([
        F.getJSON(`${base}&filter=cited_by:${pid}&sort=cited_by_count:desc&per-page=5`, { source: "openalex" }),
        p.cites > 20 ? F.getJSON(`${base}&filter=cites:${pid},title.search:comment|reply|replication|reanalysis|critique|rebuttal|limitations|revisited|reconsidered|challenges&sort=publication_date:desc&per-page=5`, { source: "openalex" }) : null,
        p.cites > 0 ? F.getJSON(`${base}&filter=cites:${pid},to_publication_date:${today},${okType}&sort=publication_date:desc&per-page=5`, { source: "openalex" }) : null,
      ]);
      const ids = (j) => (j?.results || []).map((w) => { const q = add(w); if (q && !allShelf.has(q.id)) q.aux = 1; return q?.id; }).filter(Boolean);
      plive[pid] = { related: (p.rel || []).filter((r) => papers[r]).slice(0, 6), prior: ids(refs), opposing: ids(replies), latest: ids(latest) };
    }));
    for (const pid of allShelf) if (!plive[pid]) plive[pid] = { related: (papers[pid].rel || []).filter((r) => papers[r]).slice(0, 6), prior: [], opposing: [], latest: [] };
  }
  for (const p of Object.values(papers)) { delete p.rel; delete p.aux; }
  return { papers, wings, retracted, living: plive };
}

export async function collectAll({ au, log = () => {}, living = true, contact = "", budgetMs = 6 * 60e3 } = {}) {
  const F = makeFetcher({ log, concurrency: 6, perSource: { openalex: 5 }, deadline: Date.now() + budgetMs });
  const t0 = Date.now();
  const [bk, rs, front] = await Promise.all([collectBooks(F), collectResearch(F, { living, contact }), collectFrontTable(F, au)]);
  const books = { ...(front?.books || {}), ...bk.books };
  const shelves = [...(front ? [front.shelf] : []), ...bk.shelves];
  const blive = living ? await collectBookLiving(F, books, shelves) : {};
  const used = new Set([...shelves.flatMap((s) => s.items), ...Object.values(blive).flatMap((l) => [...l.author, ...l.related, ...l.latest])]);
  for (const id of Object.keys(books)) if (!used.has(id)) delete books[id];
  for (const b of Object.values(books)) { delete b.aux; if (b.subj) b.subj = b.subj.slice(0, 5); }
  return {
    schema: 2, generatedAt: new Date().toISOString(), tookMs: Date.now() - t0,
    sources: Object.entries(F.stats).map(([id, s]) => ({ id, ...s })),
    books, shelves, livingBooks: blive,
    papers: rs.papers, wings: rs.wings, retracted: rs.retracted, livingPapers: rs.living,
  };
}

// Never replace a good snapshot with one where a source collapsed (>60% fewer items).
export function saneReplacement(prev, next) {
  if (!prev) return { ok: true };
  const c = (s) => ({ books: Object.keys(s.books || {}).length, papers: Object.keys(s.papers || {}).length, shelves: (s.shelves || []).filter((x) => x.items.length).length });
  const a = c(prev), b = c(next);
  for (const k of Object.keys(a)) if (a[k] > 10 && b[k] < a[k] * 0.4) return { ok: false, why: `${k} dropped ${a[k]}→${b[k]}` };
  return { ok: true };
}
