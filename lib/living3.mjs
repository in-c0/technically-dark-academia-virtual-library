// TDA V3 collectors. Runs in the same Pages build as lib/collect.mjs (Node 22, no keys).
//
// 1. Living Shelf v3 — for EVERY book on the shelves: the research around what the book is about.
//    Book subject (Open Library) → OpenAlex topic (the most common primary topic among works matching
//    the subject phrase) → four lanes on that topic: history (earliest well-cited works), evidence
//    (reviews / meta-analyses), latest (last 12 months), other fields (same phrase, other fields).
//    When a book has no usable subject, its bookshop section's topic is used and the entry says so.
//    No "opposing views" lane: Ji cut it on 2026-12-02 ("Skip that feature").
// 2. Research Wing v3 — question-led: open problems (questions curated from Wikipedia lists, papers
//    from OpenAlex), live debates (works that several reply/comment titles cite), cross-field works
//    (recent works whose topics span ≥2 domains), and an evidence-strength grade on every paper.
//
// Honesty rules: every list says what its order means; citations are attention, never importance;
// the evidence grade is a rule on metadata, shown with its rule.

const OA = "https://api.openalex.org";
const OL = "https://openlibrary.org";
const iso = (d) => d.toISOString().slice(0, 10);
const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

// Phrase used when a book's own subjects give nothing usable (stated on screen as a fallback).
export const SECTION_PHRASE = {
  fiction: "contemporary fiction", thriller: "crime fiction", fantasy: "fantasy literature", science: "science communication",
  history: "historiography", philosophy: "philosophy of life", psychology: "self-help", business: "entrepreneurship",
  tech: "artificial intelligence", biography: "autobiography", art: "art history", poetry: "poetry", young: "young adult literature", romance: "romance novel",
};
// Fields (OpenAlex field ids) where research about a book in each bookshop section lives. Works outside them are the
// "other fields" lane — that is what the lane means.
export const SECTION_FIELDS = {
  fiction: [12, 33, 32], thriller: [12, 33, 32], fantasy: [12, 33, 32], young: [12, 33, 32], poetry: [12, 33, 32], romance: [12, 33, 32],
  history: [12, 33], biography: [12, 33], art: [12, 33, 32], philosophy: [12, 32, 33],
  psychology: [32, 28, 33, 18], business: [14, 20, 18, 32, 33], tech: [17, 22, 33, 18],
  science: [11, 13, 16, 19, 21, 23, 24, 25, 26, 27, 28, 31, 32],
};
const AU_SEC = { "Crime & Thriller": "thriller", "Fantasy & Romance": "fantasy", "Science Fiction": "fantasy", Fiction: "fiction", "Biography & Memoir": "biography", "Personal Development": "psychology", Nonfiction: "history", "Kids & Comics": "young" };

// Catalogue labels that say nothing about what a book is about.
const NOISE_PREFIX = /^(new york times|nyt|serie|series|open_syllabus|reese|good morning|\w+ book club)/i;
const NOISE = /^(fiction|general|non-?fiction|accessible book|protected daisy|in library|large type books|lending library|internet archive wishlist|new york times|nyt|literature|english literature|american literature|novels?|reading level|open library staff picks|juvenile|children's|fiction in english|english language|translations|long now manual|readers|textbooks|award|bestseller|book club|open_syllabus|serie|series|popular works|large type|ebooks?|audiobooks|in-library|overdrive|reese's|good morning america|contemporary|miscellanea|social aspects|psychological aspects|case studies|united states|biography|autobiography|young adult|ya|adult|comics|graphic novels|spanish language materials|language materials|literary fiction|general fiction|thriller|mystery|suspense|romance|fantasy|science fiction|horror|historical fiction|poetry \(|biography & autobiography|self-help|personal development|history|psychology|philosophy|science|business|education|mathematics|management|communication|design|finance|success|essays|poetry|kids|teen|new|best|top|\w+ authors?)$/i;
// The shop's own BIC subjects are curated, so only their empty heads are dropped; genre labels stay (last).
const VNOISE = /^(special features|general|fiction|modern and contemporary fiction|literary fiction|classic fiction|adventure|interest age|true stories|humour)$/i;
const VGENRE = { "crime and mystery": "crime fiction", "thriller / suspense": "crime fiction", "health and wholefood cookery": "home cooking", "quick and easy cooking": "home cooking", "national and regional cuisine": "food culture", "cookery": "home cooking", "fantasy and magical realism": "fantasy literature", "historical fiction": "historical fiction", "science fiction": "science fiction", "romance": "romance novel", "horror and ghost stories": "horror fiction" };
export function subjectPhrases(b) {
  if (b.why === "venue") {
    const all = (b.subj || []).map((x) => String(x).replace(/\(.*?\)/g, "").replace(/\s*&\s*/g, " and ").trim().toLowerCase()).filter((x) => x && !VNOISE.test(x));
    const genre = all.filter((x) => VGENRE[x]).map((x) => VGENRE[x]);
    const spec = all.filter((x) => !VGENRE[x] && x.length <= 40);
    return [...new Set([...spec, ...genre])].slice(0, 5);
  }
  const out = [];
  for (const raw0 of b.subj || []) {
    // "Fiction, romance, contemporary" → "romance, contemporary"; "Marriage, fiction" → "Marriage"
    // Open Library tagged subjects: "franchise:Red Rising" / "series:…" / "form:novel" are not topics; "genre:science fiction" is
    const tag = String(raw0).match(/^(franchise|series|form|genre|place|person|time|character)s?:(.+)$/i);
    if (tag && !/^(genre|place|time)$/i.test(tag[1])) continue;
    const raw = String(tag ? tag[2] : raw0).replace(/^fiction,\s*/i, "").replace(/,\s*fiction$/i, "")
      .replace(/^romance\b.*/i, "romance novel").replace(/^thrillers?\b.*/i, "thriller fiction").replace(/^psychological$/i, "psychological thriller")
      .replace(/^mystery\b.*/i, "mystery fiction").replace(/^suspense$/i, "suspense fiction").replace(/^fantasy\b.*/i, "fantasy literature");
    let s = String(raw).replace(/\(.*?\)/g, "").split(/\s+--\s+|,\s*\d{3,4}|:/)[0].replace(/,\s*(fiction|juvenile fiction|history|biography|general)$/i, "").replace(/\s+fiction$/i, (m, _o, whole) => (/science|crime|detective|historical|speculative|climate/i.test(whole) ? m : "")).trim().toLowerCase();
    if (!s || s.length < 4 || s.length > 40 || NOISE.test(s) || NOISE_PREFIX.test(s) || /^\d/.test(s) || /[_]/.test(s)) continue;
    if (!out.includes(s)) out.push(s);
    if (out.length >= 4) break;
  }
  return out;
}
const SEL = "id,doi,title,publication_date,publication_year,authorships,primary_location,open_access,cited_by_count,type,primary_topic,is_retracted,topics";
function versionOf(w) {
  const loc = w.primary_location || {}; const st = loc.source?.type;
  if (w.is_retracted) return "retracted";
  if (w.type === "preprint" || (st === "repository" && !loc.is_published)) return "preprint";
  if (loc.is_published || st === "journal" || st === "conference") return "peer-reviewed";
  return "unknown";
}
// Evidence-strength grade: a rule on metadata, not a judgment of the work. Shown with this rule.
//   0 retracted · 1 preprint · 2 single peer-reviewed study · 3 review · 4 systematic review / meta-analysis
export function evidenceGrade(p) {
  if (p.v === "retracted") return 0;
  if (/meta-?analys|systematic review|umbrella review/i.test(p.t || "")) return 4;
  if (p.type === "review") return 3;
  if (p.v === "preprint") return 1;
  if (p.v === "peer-reviewed") return 2;
  return 1;
}
export function paperOf(w) {
  if (!w || !w.id || !w.title) return null;
  const loc = w.primary_location || {};
  const p = {
    id: w.id.replace("https://openalex.org/", ""), t: w.title.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim(),
    au: (w.authorships || []).slice(0, 3).map((a) => a.author?.display_name).filter(Boolean), nAu: (w.authorships || []).length,
    date: w.publication_date, y: w.publication_year, venue: loc.source?.display_name || null, type: w.type, v: versionOf(w),
    oa: { is: !!w.open_access?.is_oa, st: w.open_access?.oa_status || null, url: w.open_access?.oa_url || null },
    cites: w.cited_by_count ?? 0, url: w.doi || loc.landing_page_url || w.id,
    topic: w.primary_topic?.display_name || null, field: w.primary_topic?.field?.display_name || null,
    domains: [...new Set((w.topics || []).map((t) => t.domain?.display_name).filter(Boolean))],
  };
  p.ev = evidenceGrade(p);
  return p;
}

export async function collectLiving3(F, snap, { contact = "", log = () => {}, extraSubjects = {} } = {}) {
  const mt = contact ? `&mailto=${encodeURIComponent(contact)}` : "";
  const base = `${OA}/works?select=${SEL}${mt}`;
  const papers = {};
  const add = (w) => { const p = paperOf(w); if (p && !papers[p.id]) papers[p.id] = p; return p ? papers[p.id] : null; };
  const now = new Date(); const y1 = iso(new Date(now - 365 * 864e5)); const today = iso(now);
  const q = (ph) => `title_and_abstract.search:${encodeURIComponent(`"${ph}"`)}`;

  const shelfBooks = [...new Set(snap.shelves.flatMap((s) => s.items))].map((id) => snap.books[id]).filter(Boolean);
  await Promise.all(shelfBooks.filter((b) => b.why !== "venue" && (b.subj || []).length < 3 && b.ol && /^\/works\//.test(b.ol)).map(async (b) => {
    const j = await F.getJSON(`${OL}${b.ol}.json`, { source: "openlibrary-work", timeout: 25000 });
    if (j?.subjects?.length) b.subj = [...new Set([...(b.subj || []), ...j.subjects])].slice(0, 14);
  }));
  // Front-table books are too new for catalogue subjects: TDA assigns them from the publisher's description (labelled).
  for (const b of shelfBooks) { if (extraSubjects[b.id]) { b.subj = extraSubjects[b.id]; b.subjBy = "tda"; } else if (b.why === "venue") b.subjBy = "bic"; }

  // Which section a book belongs to (decides the fields its research lanes stay inside).
  const KW = [["thriller", /thriller|mystery|crime|detective|suspense/], ["fantasy", /fantasy|science fiction|dragons|magic|fairies|vampires|dystopia/], ["young", /young adult|juvenile|teen/],
    ["poetry", /poetry|poems/], ["romance", /romance|love stories/], ["fiction", /fiction|novel/], ["psychology", /psychology|self-help|habit|happiness|success|self-actualization/],
    ["business", /business|economics|finance|money|management|investing|entrepreneur/], ["tech", /artificial intelligence|computers|technology|internet|programming/],
    ["science", /science|physics|biology|evolution|universe|cosmology|brain|chemistry/], ["philosophy", /philosophy|ethics|stoic/], ["history", /history|war/], ["biography", /biography|memoir/], ["art", /art|design|music|photography/]];
  const secOf = (b) => { if (b.sec) return b.sec; const fromShelf = snap.shelves.find((s) => s.section && s.items.includes(b.id))?.section; if (fromShelf) return fromShelf; if (b.shelf && AU_SEC[b.shelf]) return AU_SEC[b.shelf]; const t = (b.subj || []).join(" | ").toLowerCase(); return KW.find(([, re]) => re.test(t))?.[0] || null; };
  const AU_X = { Cooking: "science", "Kids & Comics": "young" };
  // phrase+fields → number of English works with the exact phrase in title/abstract inside those fields (cached promise)
  const hits = {};
  const fq = (fs) => (fs ? `,primary_topic.field.id:${fs.join("|")}` : "");
  const count = (ph, fs) => (hits[ph + "|" + fs] ||= F.getJSON(`${OA}/works?filter=${q(ph)},language:en${fq(fs)}&per-page=1&select=id${mt}`, { source: "openalex-topic" }).then((j) => j?.meta?.count ?? 0));
  const choice = {};
  await Promise.all(shelfBooks.map(async (b) => {
    const sec = (b.shelf && AU_X[b.shelf]) || secOf(b);
    const fs = sec ? SECTION_FIELDS[sec] : null;
    const cands = subjectPhrases(b).filter((c) => c.includes(" ") || c.length >= 4);
    const ns = await Promise.all(cands.map((c) => count(c, fs)));
    // a phrase research actually uses (≥100 works in the section's fields) but not a generic word (≤150k); multi-word first
    const ok = cands.map((c, i) => ({ c, n: ns[i] })).filter((x) => x.n >= 100 && x.n <= 150000);
    const pickd = ok.find((x) => x.c.includes(" ")) || ok[0];
    if (pickd) { choice[b.id] = { phrase: pickd.c, fs, n: pickd.n, own: true, by: b.subjBy || "catalogue", section: sec }; return; }
    const s2 = sec || "fiction"; const ph = SECTION_PHRASE[s2] || SECTION_PHRASE.fiction; const fs2 = SECTION_FIELDS[s2] || null;
    choice[b.id] = { phrase: ph, fs: fs2, n: await count(ph, fs2), own: false, section: s2 };
  }));

  // phrase+fields → lanes (shared by every book on the same key)
  const lanes = {};
  const keyOf = (c) => c.phrase + (c.fs ? "@" + c.fs.join(".") : "");
  const keys = [...new Map(Object.values(choice).map((c) => [keyOf(c), c])).values()];
  await Promise.all(keys.map(async (c) => {
    const ph = c.phrase, fs = c.fs; const s = encodeURIComponent(ph);
    const notF = fs ? `,primary_topic.field.id:!${fs.join(",primary_topic.field.id:!")}` : "";
    const [hist, lat, oth, out] = await Promise.all([
      F.getJSON(`${base}&filter=${q(ph)},language:en${fq(fs)},cited_by_count:>30&sort=cited_by_count:desc&per-page=40`, { source: "openalex" }),
      F.getJSON(`${base}&search=${s}&filter=${q(ph)},language:en${fq(fs)},from_publication_date:${y1},to_publication_date:${today},type:article|review|preprint&per-page=8`, { source: "openalex" }),
      F.getJSON(`${base}&search=${s}&filter=${q(ph)},language:en${fq(fs)},cited_by_count:>10&per-page=80`, { source: "openalex" }),
      fs ? F.getJSON(`${base}&search=${s}&filter=${q(ph)},language:en${notF},cited_by_count:>10&per-page=40`, { source: "openalex" }) : null,
    ]);
    const ids = (j) => (j?.results || []).map(add).filter(Boolean).map((p) => p.id);
    const perDec = {}; const history = ids(hist).sort((a, b) => (papers[a].y || 0) - (papers[b].y || 0)).filter((id) => { const d = Math.floor((papers[id].y || 0) / 10); perDec[d] = (perDec[d] || 0) + 1; return perDec[d] <= 2; }).slice(0, 8);
    const o = ids(oth);
    const evidence = o.map((id, i) => [id, i]).filter(([id]) => papers[id].ev >= 3).sort((a, b) => papers[b[0]].ev - papers[a[0]].ev || a[1] - b[1]).map((x) => x[0]).slice(0, 6);
    const latest = ids(lat).slice(0, 6);
    // other fields: works on the phrase from fields outside this book's section, 2 per field
    let pool = fs ? ids(out) : o; let home = null;
    if (!fs) { const fc = {}; for (const id of o) { const f = papers[id].field; if (f) fc[f] = (fc[f] || 0) + 1; } home = Object.entries(fc).sort((a, b) => b[1] - a[1])[0]?.[0] || null; pool = o.filter((id) => papers[id].field && papers[id].field !== home); }
    const byF = {}; for (const id of pool) { const f = papers[id].field; if (f) (byF[f] ||= []).push(id); }
    const other = Object.entries(byF).sort((a, b) => b[1].length - a[1].length).slice(0, 5).flatMap(([, v]) => v.slice(0, 2));
    lanes[keyOf(c)] = { phrase: ph, fields: fs, home, history, evidence, latest, other, n: c.n };
  }));
  const livingBooks3 = {};
  for (const b of shelfBooks) { const c = choice[b.id]; if (c && lanes[keyOf(c)]) livingBooks3[b.id] = { key: keyOf(c), phrase: c.phrase, own: c.own, by: c.by || null, section: c.section || null }; }
  log(`living3: ${shelfBooks.length} shelf books, ${Object.keys(livingBooks3).length} with lanes (${Object.values(livingBooks3).filter((x) => x.own).length} from their own subjects), ${keys.length} phrase keys`);
  return { papers, topics: lanes, livingBooks3 };
}

/* ---------------- Research Wing v3 ---------------- */

export async function collectWing3(F, { wings, questions, contact = "" } = {}) {
  const base = `${OA}/works?select=${SEL}${contact ? `&mailto=${encodeURIComponent(contact)}` : ""}`;
  const papers = {};
  const add = (w) => { const p = paperOf(w); if (p && !papers[p.id]) papers[p.id] = p; return p ? papers[p.id] : null; };
  const now = new Date(); const today = iso(now);
  const m18 = iso(new Date(now - 548 * 864e5)); const y3 = iso(new Date(now - 3 * 365 * 864e5));
  const ids = (j) => (j?.results || []).map(add).filter(Boolean).map((p) => p.id);

  // Open problems: each curated question → papers (most cited ever, newest 2 years, reviews).
  const qs = [];
  await Promise.all((questions?.questions || []).map(async (q) => {
    const s = encodeURIComponent(q.search);
    const [top, recent, rev] = await Promise.all([
      F.getJSON(`${base}&search=${s}&filter=type:article|review|preprint&sort=cited_by_count:desc&per-page=5`, { source: "openalex" }),
      F.getJSON(`${base}&search=${s}&filter=from_publication_date:${iso(new Date(now - 730 * 864e5))},to_publication_date:${today},type:article|review|preprint&sort=relevance_score:desc&per-page=5`, { source: "openalex" }),
      F.getJSON(`${base}&search=${s}&filter=type:review&sort=cited_by_count:desc&per-page=3`, { source: "openalex" }),
      ]);
    const cnt = await F.getJSON(`${OA}/works?search=${s}&filter=from_publication_date:${iso(new Date(now - 365 * 864e5))}&per-page=1&select=id`, { source: "openalex" });
    qs.push({ ...q, n12: cnt?.meta?.count ?? null, landmark: ids(top), recent: ids(recent), reviews: ids(rev) });
  }));
  qs.sort((a, b) => (questions.questions.findIndex((x) => x.id === a.id)) - (questions.questions.findIndex((x) => x.id === b.id)));

  // Live debates per wing: works cited by ≥2 reply/comment/rebuttal-titled works in the last 3 years.
  // Cross-field per wing: works from the last 18 months whose topics span ≥2 domains, most cited first.
  const debates = {}; const cross = {};
  await Promise.all(wings.map(async (W) => {
    const [rep, cr] = await Promise.all([
      F.getJSON(`${OA}/works?select=id,title,publication_date,referenced_works&filter=${W.f},from_publication_date:${y3},title.search:"comment on"|"reply to"|"response to"|rebuttal|"a critique"|"commentary on"|reanalysis|"failure to replicate"&per-page=100${contact ? `&mailto=${encodeURIComponent(contact)}` : ""}`, { source: "openalex" }),
      F.getJSON(`${base}&filter=${W.f},from_publication_date:${m18},to_publication_date:${today},type:article|review|preprint,cited_by_count:>5&sort=cited_by_count:desc&per-page=60`, { source: "openalex" }),
    ]);
    const tally = {};
    for (const r of rep?.results || []) for (const ref of r.referenced_works || []) { const k = ref.replace("https://openalex.org/", ""); (tally[k] ||= []).push({ id: r.id.replace("https://openalex.org/", ""), t: r.title, date: r.publication_date }); }
    const targets = Object.entries(tally).filter(([, v]) => v.length >= 2).sort((a, b) => b[1].length - a[1].length).slice(0, 8);
    let tw = [];
    if (targets.length) { const j = await F.getJSON(`${base}&filter=openalex:${targets.map(([k]) => k).join("|")}&per-page=10`, { source: "openalex" }); tw = ids(j); }
    // the replies themselves, as papers
    const replyIds = [...new Set(targets.flatMap(([, v]) => v.map((x) => x.id)))].slice(0, 40);
    if (replyIds.length) for (let i = 0; i < replyIds.length; i += 40) { const j = await F.getJSON(`${base}&filter=openalex:${replyIds.slice(i, i + 40).join("|")}&per-page=40`, { source: "openalex" }); ids(j); }
    // a target that is itself a methods paper cited by many unrelated replies is not a debate: keep targets whose topic matches ≥1 reply's topic
    debates[W.id] = targets.filter(([k]) => tw.includes(k)).map(([k, v]) => ({ target: k, replies: [...new Set(v.map((x) => x.id))].filter((x) => papers[x]).slice(0, 6), n: new Set(v.map((x) => x.id)).size }))
      .filter((d) => d.replies.some((r) => papers[r].topic === papers[d.target].topic || papers[r].field === papers[d.target].field)).slice(0, 4);
    cross[W.id] = ids(cr).filter((id) => papers[id].domains.length >= 2).slice(0, 8);
  }));
  // Question tree (authored structure, real leaves): most-cited works + most-read books per leaf.
  let tree = null;
  if (questions?.tree) {
    const T = questions.tree;
    tree = { ...T, branches: await Promise.all(T.branches.map(async (br) => ({ ...br, leaves: await Promise.all(br.leaves.map(async (lf) => {
      const [w, b] = await Promise.all([
        F.getJSON(`${base}&search=${encodeURIComponent(lf.search)}&filter=type:article|review|book&sort=cited_by_count:desc&per-page=4`, { source: "openalex" }),
        F.getJSON(`https://openlibrary.org/search.json?q=${encodeURIComponent(lf.search)}&sort=readinglog&limit=6&fields=key,title,author_name,first_publish_year,cover_i,isbn,language`, { source: "openlibrary-search", timeout: 25000 }),
      ]);
      const books = (b?.docs || []).filter((d) => d.cover_i && (!d.language || d.language.includes("eng"))).slice(0, 4).map((d) => ({ id: d.key.replace("/works/", ""), t: d.title, a: (d.author_name || []).slice(0, 2), y: d.first_publish_year || null, cover: { i: d.cover_i, of: "work" }, ol: d.key }));
      return { ...lf, papers: ids(w), books };
    })) }))) };
  }
  return { papers, questions: qs, debates, cross, tree };
}
