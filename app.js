// TDA Virtual Library v2. Reads one static snapshot (data/snapshot.json, rebuilt daily by a
// Cloudflare Worker cron → Pages deploy hook) and lazily data/living.json for Living Shelves.
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const store = { get(k, d) { try { const v = localStorage.getItem("tda2:" + k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem("tda2:" + k, JSON.stringify(v)); } catch {} } };
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const fmt = (n) => Number(n || 0).toLocaleString("en");
let toastT; const toast = (m) => { const t = $("#toast"); t.textContent = m; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 1800); };
const coverURL = (c, size = "M") => c && c.i ? `https://covers.openlibrary.org/b/id/${c.i}-${size}.jpg` : null;
const ago = (d) => { if (!d) return ""; const days = Math.round((Date.now() - new Date(d + "T00:00:00Z")) / 864e5); return days <= 0 ? "today" : days === 1 ? "yesterday" : days < 31 ? `${days} days ago` : days < 365 ? `${Math.round(days / 30)} months ago` : Math.round(days / 365) === 1 ? "a year ago" : `${Math.round(days / 365)} years ago`; };

let S = null, LIVING = null, livingP = null;
const state = { room: "hall", shelf: null, wing: "ai", filter: "", stack: [] };

async function load() {
  const r = await fetch("data/snapshot.json", { cache: "no-cache" });
  S = await r.json();
  return S;
}
function living() { return livingP ||= fetch("data/living.json").then((r) => { if (!r.ok) throw new Error(`living.json ${r.status}`); return r.json(); }).then((j) => (LIVING = j)).catch((e) => { livingP = null; toast("Living Shelf data did not load; try again"); throw e; }); }
const book = (id) => S.books[id] || LIVING?.books?.[id];
const paper = (id) => S.papers[id] || LIVING?.papers?.[id];

/* ---------------- arrival ---------------- */
// Entrance row: the dated bestseller front table first (covers of the exact or English edition),
// then today's most-opened contemporary books.
function heroBooks() {
  const ids = ["front-au", "trending-daily"].flatMap((id) => S.shelves.find((s) => s.id === id)?.items || []);
  const seen = new Set();
  return [...new Set(ids)].map(book).filter((b) => b && b.cover && b.cover.of !== "work" && !seen.has(b.t.toLowerCase()) && seen.add(b.t.toLowerCase())).slice(0, 15);
}
async function arrival() {
  const d = new Date(S.generatedAt);
  $("#stamp").textContent = `On the table: this week's Australian bestsellers and today's most-opened books on Open Library · refreshed ${d.toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" })}`;
  const last = store.get("last", null);
  if (last && last.label) { const a = $("#resume"); a.hidden = false; a.textContent = `Continue: ${last.label} →`; a.href = last.hash; }
  const books = heroBooks();
  let ok = false;
  if (!reduce) {
    try { const m = await import("./hero.js"); ok = await m.mountRow($("#row"), books, { onPick: (b) => enter(`#/book/${b.id}`), tip: $("#booktip") }); } catch (e) { console.warn("3D row unavailable", e); }
  }
  if (!ok) {
    $("#row").hidden = true; const fb = $("#rowFallback"); fb.hidden = false;
    fb.innerHTML = books.slice(0, 9).map((b) => `<button data-id="${b.id}" style="background-image:url(${coverURL(b.cover)})" aria-label="${esc(b.t)} by ${esc((b.a || []).join(", "))}"></button>`).join("");
    fb.querySelectorAll("button").forEach((x) => x.onclick = () => enter(`#/book/${x.dataset.id}`));
  }
}
function enter(hash) {
  const ar = $("#arrival");
  if (!ar.classList.contains("leaving")) { ar.classList.add("leaving"); setTimeout(() => { ar.hidden = true; window.__tdaRowStop?.(); }, reduce ? 0 : 900); }
  $("#library").hidden = false;
  location.hash = hash || (location.hash.startsWith("#/") ? location.hash : "#/hall");
  route();
}
$("#enter").onclick = () => enter("#/hall");
$("#home").onclick = () => { location.hash = ""; const ar = $("#arrival"); ar.hidden = false; requestAnimationFrame(() => ar.classList.remove("leaving")); $("#library").hidden = true; };

/* ---------------- rendering helpers ---------------- */
const PALETTE = [["#263b35", "#162320"], ["#612f3b", "#2b151b"], ["#1f3550", "#111c2a"], ["#5a4a2a", "#2a2214"], ["#3b2f4a", "#1c1724"]];
function coverHTML(b, size = "M") {
  const u = coverURL(b.cover, size);
  if (u) return `<div class="cov"><img loading="lazy" decoding="async" src="${u}" alt=""></div>`;
  const p = PALETTE[(b.t || "").length % PALETTE.length];
  return `<div class="cov"><div class="textcover" style="--c1:${p[0]};--c2:${p[1]}"><b>${esc(b.t)}</b><span>${esc((b.a || []).join(", "))}</span><i>No licensed cover image for this edition yet</i></div></div>`;
}
const bookCard = (b) => `<button class="book" data-book="${b.id}" aria-label="${esc(b.t)} by ${esc((b.a || []).join(", "))}">${coverHTML(b)}<span class="t">${esc(b.t)}</span><span class="a">${esc((b.a || []).join(", "))}${b.y ? " · " + b.y : ""}</span></button>`;
const VLABEL = { preprint: ["Preprint", "pre"], "peer-reviewed": ["Peer-reviewed", "peer"], retracted: ["Retracted", "ret"], unknown: ["Status unclear", ""] };
function paperBadges(p) {
  const v = VLABEL[p.v] || VLABEL.unknown;
  const oa = p.oa?.is ? `<span class="badge oa" title="Open access status from OpenAlex">Open access${p.oa.st ? " · " + p.oa.st : ""}</span>` : `<span class="badge" title="No open-access copy known to OpenAlex">Paywalled / unknown</span>`;
  return `<span class="badge ${v[1]}">${v[0]}</span>${oa}<span class="badge" title="Times cited, as counted by OpenAlex on ${S.generatedAt.slice(0, 10)}. A measure of attention, not importance.">Cited ${fmt(p.cites)}×</span>`;
}
const paperCard = (p) => `<button class="paper" data-paper="${p.id}"><span class="pt">${esc(p.t)}</span><span class="pm">${esc((p.au || []).join(", "))}${p.nAu > 3 ? ` +${p.nAu - 3}` : ""} · ${esc(p.venue || "venue not recorded")} · ${esc(p.date || p.y || "")} (${ago(p.date)})</span><span class="pb">${paperBadges(p)}</span></button>`;
const matches = (o) => { const f = state.filter; if (!f) return true; return [o.t, ...(o.a || o.au || []), o.venue, o.topic].join(" ").toLowerCase().includes(f); };

/* ---------------- rooms ---------------- */
function railHall() {
  const groups = [["Front of shop", S.shelves.filter((s) => ["front-au", "trending-daily", "trending-weekly", "trending-monthly", "new"].includes(s.id))], ["Sections", S.shelves.filter((s) => s.id.startsWith("sec-"))]];
  $("#rail").innerHTML = groups.map(([g, list]) => `<h3>${g}</h3>` + list.map((s) => `<button data-shelf="${s.id}" ${state.shelf === s.id ? 'aria-current="true"' : ""}>${esc(s.title)} <small>${state.filter ? `${s.items.map(book).filter((b) => b && matches(b)).length}/` : ""}${s.items.length}</small></button>`).join("")).join("");
  $("#rail").querySelectorAll("[data-shelf]").forEach((b) => b.onclick = () => { location.hash = `#/hall/${b.dataset.shelf}`; });
}
function shelfHTML(s, kind = "books") {
  const items = s.items.map(kind === "books" ? book : paper).filter(Boolean).filter(matches);
  const src = s.source ? `<a class="src" href="${esc(s.source.url)}" target="_blank" rel="noopener">${esc(s.source.name)} ↗</a>` : "";
  return `<section class="shelf" id="sh-${s.id}"><header><h2>${esc(s.title)}</h2>${src}</header><p class="note">${esc(s.note || "")}</p>${items.length ? `<div class="${kind === "books" ? "row" : "papers"}">${items.map(kind === "books" ? bookCard : paperCard).join("")}</div>` : `<p class="empty">${state.filter ? "Nothing on this shelf matches the filter." : "This shelf came back empty from its source today."}</p>`}</section>`;
}
function renderHall() {
  railHall();
  const order = ["front-au", "trending-daily", "new", ...S.shelves.filter((s) => s.id.startsWith("sec-")).map((s) => s.id), "trending-weekly", "trending-monthly"];
  const list = order.map((id) => S.shelves.find((s) => s.id === id)).filter(Boolean).map((s) => s.id !== "front-au" ? s : { ...s, items: [...s.items.filter((i) => book(i)?.cover), ...s.items.filter((i) => !book(i)?.cover)], note: s.note + " Books with a cover from Open Library come first." });
  $("#stage").innerHTML = list.map((s) => shelfHTML(s)).join("");
  wireCards();
  if (state.shelf) $(`#sh-${CSS.escape(state.shelf)}`)?.scrollIntoView({ block: "start" });
  $("#foot").innerHTML = `Books: <a href="https://openlibrary.org" target="_blank" rel="noopener">Open Library</a> (covers &amp; reader activity) · front table: dated Australian bestseller sources · snapshot ${S.generatedAt.slice(0, 16).replace("T", " ")} UTC`;
}
function renderResearch() {
  const W = S.wings;
  $("#rail").innerHTML = `<h3>Wings</h3>` + W.map((w) => `<button data-wing="${w.id}" ${state.wing === w.id ? 'aria-current="true"' : ""}>${esc(w.name)}</button>`).join("") + `<h3>Across all fields</h3><button data-wing="retracted" ${state.wing === "retracted" ? 'aria-current="true"' : ""}>Recently retracted <small>${S.retracted.length}</small></button>`;
  $("#rail").querySelectorAll("[data-wing]").forEach((b) => b.onclick = () => { location.hash = `#/research/${b.dataset.wing}`; });
  if (state.wing === "retracted") {
    $("#stage").innerHTML = shelfHTML({ id: "retracted", title: "Recently retracted", items: S.retracted, note: "Works OpenAlex marks as retracted, published in the last two years, most-cited first. Retracted work keeps being cited; this shelf exists so you can see which." }, "papers");
  } else {
    const w = W.find((x) => x.id === state.wing) || W[0];
    $("#stage").innerHTML = `<header class="shelf"><h2 style="font:600 34px var(--serif);margin:0">${esc(w.name)}</h2><p class="note">${esc(w.blurb)}. Every card resolves to a real record. Badges come from OpenAlex: publication status, open-access status, and a citation count that measures attention, not importance.</p></header>` + w.shelves.map((s) => shelfHTML(s, "papers")).join("");
  }
  wireCards();
  $("#foot").innerHTML = `Research: <a href="https://openalex.org" target="_blank" rel="noopener">OpenAlex</a> (CC0) · ${fmt(Object.keys(S.papers).length)} works on the shelves · snapshot ${S.generatedAt.slice(0, 16).replace("T", " ")} UTC`;
}
async function renderWorld() {
  $("#rail").innerHTML = `<h3>Living World</h3><button aria-current="true">Virtual visits</button>`;
  $("#stage").innerHTML = `<div class="world"><div class="globebox"><canvas id="globe"></canvas></div><div class="venues" id="venues"><p class="empty">Loading verified venues…</p></div></div>`;
  $("#foot").innerHTML = `Venue tours: each listed only after its official tour page was checked · globe adapted from Career Universe · <a href="classic/#living-world">Library &amp; bookshop directories (U.S., France, Sydney)</a>`;
  try { const m = await import("./world.js"); await m.mountWorld($("#globe"), $("#venues")); } catch (e) { console.warn(e); $("#venues").innerHTML = `<p class="empty">The globe could not start on this device. The venue list still works.</p>`; }
}
function wireCards(root = document) {
  root.querySelectorAll("[data-book]").forEach((b) => b.onclick = () => { location.hash = `#/book/${b.dataset.book}`; });
  root.querySelectorAll("[data-paper]").forEach((b) => b.onclick = () => { location.hash = `#/paper/${b.dataset.paper}`; });
}
function setRoom(room) {
  state.room = room; $(".find").hidden = room === "world";
  document.querySelectorAll(".wings button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.room === room)));
}
document.querySelectorAll(".wings button").forEach((b) => b.onclick = () => { location.hash = `#/${b.dataset.room}`; });
let fT; $("#find").oninput = (e) => { clearTimeout(fT); fT = setTimeout(() => { state.filter = e.target.value.trim().toLowerCase(); state.room === "research" ? renderResearch() : state.room === "hall" ? renderHall() : 0; }, 120); };

/* ---------------- Living Shelf ---------------- */
const BOOK_LANES = [["author", "More by this author", () => "Other works by the same author on Open Library, most read first."], ["related", "Related", (L) => L.section ? `From our ${esc(L.section)} shelf (Open Library has no subjects for this edition yet).` : `Works filed under this book's most specific subject on Open Library (“${esc(L.subject)}”), most read first.`], ["latest", "Latest on this subject", (L) => `Works on “${esc(L.subject)}” first published in the last two years.`]];
const PAPER_LANES = [["related", "Related", "OpenAlex's related works (shared concepts and citations)."], ["prior", "Prior work", "The most-cited works this paper builds on (its references)."], ["opposing", "Replies & critiques", "Later works citing it whose titles say comment, reply, replication, reanalysis, critique or limitations. Matched on title words."], ["latest", "Latest", "The newest works that cite it."]];
function access(b) {
  const q = encodeURIComponent(`${b.t} ${(b.a || [])[0] || ""}`);
  const out = [];
  if (b.links) b.links.forEach((l) => out.push(`<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)} ↗</a>`));
  out.push(`<a class="main" href="https://search.worldcat.org/search?q=${b.isbn ? "bn:" + b.isbn : q}" target="_blank" rel="noopener">Find it in a library (WorldCat) ↗</a>`);
  if (b.ol) {
    const borrow = b.eb === "borrowable" || b.eb === "public";
    out.push(borrow && b.ia ? `<a href="https://archive.org/details/${esc(b.ia)}" target="_blank" rel="noopener">${b.eb === "public" ? "Read free" : "Borrow"} on Open Library ↗</a>` : `<a href="https://openlibrary.org${esc(b.ol)}" target="_blank" rel="noopener">Editions on Open Library ↗</a>`);
  }
  out.push(`<a href="https://bookshop.org/search?keywords=${b.isbn || q}" target="_blank" rel="noopener">Independent bookshops (Bookshop.org) ↗</a>`);
  return out.join("");
}
function provenance(b) {
  if (b.evidence?.length) return `On the front table because of: ${b.evidence.map((e) => `<a href="${esc(e.url)}" target="_blank" rel="noopener">${esc(e.name)}</a> (${esc(e.period)})`).join("; ")}. Chart evidence refers to the work, not necessarily this ISBN.`;
  const w = b.why || ""; const per = w.startsWith("trending-") ? w.slice(9) : null;
  if (per) return `On the shelf because it was among the most-opened books on Open Library (${per}). Reader activity on one site, not a sales chart.`;
  if (w === "new") return `On the shelf as a work first published in the last two years, by Open Library reading-log activity.`;
  return `Catalogue record and cover from Open Library.`;
}
async function openBook(id) {
  await living();
  const b = book(id); if (!b) return openMissing();
  const L = LIVING.livingBooks?.[id];
  const cov = b.cover ? `Cover from Open Library (${b.cover.of === "isbn" ? "this ISBN's edition" : b.cover.of === "edition" ? "the English edition shown" : "an edition of this work, possibly not in English"}).` : "No licensed cover image for this edition yet; shown as text.";
  sheet(`<div class="head">${coverHTML(b, "L")}<div><h2 id="ovTitle">${esc(b.t)}</h2><p class="by">${esc((b.a || []).join(", ") || "Author not recorded")}</p>
    <dl class="meta">${b.y ? `<dt>First published</dt><dd>${esc(b.y)}</dd>` : ""}${(b.pub || []).length ? `<dt>Publisher</dt><dd>${esc(b.pub.join(" · "))}</dd>` : ""}${b.isbn ? `<dt>ISBN</dt><dd>${esc(b.isbn)}</dd>` : ""}${b.n ? `<dt>Editions</dt><dd>${fmt(b.n)} on Open Library</dd>` : ""}</dl>
    <div class="paths">${access(b)}</div><p class="prov">${provenance(b)} ${cov}</p></div></div>
    <div class="lanes">${BOOK_LANES.map(([k, t, n]) => { const ids = (L?.[k] || []).map(book).filter(Boolean); return ids.length ? `<section class="lane"><h3>${t}</h3><p>${n(L)}</p><div class="row">${ids.map(bookCard).join("")}</div></section>` : ""; }).join("") || `<p class="empty">No Living Shelf was built for this book in today's snapshot; shelves rebuild every morning.</p>`}<p class="prov">Opposing views are not offered for books yet: no open source lists the books that argue with a given book, and title keywords were not good enough.</p></div>`, { label: b.t, hash: `#/book/${id}` });
}
async function openPaper(id) {
  await living();
  const p = paper(id); if (!p) return openMissing();
  const L = LIVING.livingPapers?.[id];
  const cy = (p.cy || []).map(([y, n]) => `${y}: ${fmt(n)}`).join(" · ");
  const links = [`<a class="main" href="${esc(p.url)}" target="_blank" rel="noopener">${p.doi ? "Publisher / DOI" : "Source record"} ↗</a>`];
  if (p.oa?.url && p.oa.url !== p.url) links.push(`<a href="${esc(p.oa.url)}" target="_blank" rel="noopener">Open-access copy ↗</a>`);
  links.push(`<a href="https://openalex.org/works/${esc(p.id)}" target="_blank" rel="noopener">OpenAlex record ↗</a>`);
  sheet(`<div><h2 id="ovTitle">${esc(p.t)}</h2><p class="by">${esc((p.au || []).join(", "))}${p.nAu > 3 ? ` and ${p.nAu - 3} more` : ""}</p>
    <div class="pb" style="display:flex;gap:6px;flex-wrap:wrap">${paperBadges(p)}</div>
    <dl class="meta"><dt>Published</dt><dd>${esc(p.date || p.y)} (${ago(p.date)})</dd><dt>Venue</dt><dd>${esc(p.venue || "not recorded")}</dd><dt>Field · topic</dt><dd>${esc(p.field || "")}${p.topic ? " · " + esc(p.topic) : ""}</dd>${cy ? `<dt>Citations by year</dt><dd>${cy} (OpenAlex)</dd>` : ""}</dl>
    <div class="paths">${links.join("")}</div><p class="prov">Status, open-access and citation data from OpenAlex, ${S.generatedAt.slice(0, 10)}. A citation count measures how often a work is referenced, including by critics; it is not a judgment of quality.</p></div>
    <div class="lanes">${PAPER_LANES.map(([k, t, n]) => { const ids = (L?.[k] || []).map(paper).filter(Boolean); return ids.length ? `<section class="lane"><h3>${t}</h3><p>${n}</p><div class="papers">${ids.map(paperCard).join("")}</div></section>` : ""; }).join("") || `<p class="empty">This record is too new for a Living Shelf: nothing cites it yet.</p>`}</div>`, { label: p.t, hash: `#/paper/${id}` });
}
function openMissing() { sheet(`<h2 id="ovTitle">That item is not on today's shelves</h2><p class="note">Shelves are rebuilt every day from their sources, so an old link can point to something that has moved off. <a href="#/hall">Back to the Book Hall</a>.</p>`, null); }
let lastFocus = null;
function sheet(html, last) {
  const ov = $("#ov"); if (ov.hidden) lastFocus = document.activeElement;
  const canBack = state.stack.length > 1;
  $("#sheet").innerHTML = `<button class="close" id="ovx" aria-label="Close">×</button>${canBack ? `<button class="back" id="ovback">← Back</button>` : ""}${html}`;
  ov.hidden = false; $("#sheet").scrollTop = 0; $("#ovx").focus();
  $("#ovx").onclick = closeSheet; if (canBack) $("#ovback").onclick = () => history.back();
  wireCards($("#sheet"));
  if (last) store.set("last", { label: last.label.slice(0, 60), hash: last.hash });
}
function closeSheet() {
  $("#ov").hidden = true; state.stack = [];
  const base = state.room === "research" ? `#/research/${state.wing}` : state.room === "world" ? "#/world" : `#/hall${state.shelf ? "/" + state.shelf : ""}`;
  history.replaceState(null, "", base); lastFocus?.focus?.();
}
$("#ov").onclick = (e) => { if (e.target.id === "ov") closeSheet(); };
addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#ov").hidden) closeSheet(); });

/* ---------------- routing (arrival modes: fixed entrance, deep link, resume) ---------------- */
let rendered = "";
function route() {
  const h = location.hash.replace(/^#\/?/, ""); const [a, b] = h.split("/");
  if (!a) return;
  if ($("#library").hidden) { $("#arrival").hidden = true; $("#library").hidden = false; }
  if (a === "book" || a === "paper") {
    if (rendered === "") { setRoom(a === "paper" ? "research" : "hall"); a === "paper" ? renderResearch() : renderHall(); rendered = state.room; }
    state.stack.push(h); return a === "book" ? openBook(b) : openPaper(b);
  }
  if (!$("#ov").hidden) { $("#ov").hidden = true; state.stack = []; }
  if (a === "hall") { state.shelf = b || null; setRoom("hall"); renderHall(); }
  else if (a === "research") { if (b) state.wing = b; setRoom("research"); renderResearch(); }
  else if (a === "world") { setRoom("world"); renderWorld(); }
  rendered = state.room;
}
addEventListener("hashchange", route);

// Arrival modes: a deep link (#/…) skips the entrance; otherwise the fixed entrance, with a
// "Continue" link for returning visitors.
load().then(() => {
  if (location.hash.startsWith("#/")) { $("#arrival").hidden = true; $("#library").hidden = false; route(); }
  else arrival();
}).catch((e) => { document.body.innerHTML = `<p style="padding:40px">The library could not load its shelves (${esc(e.message)}). Try again in a moment.</p>`; });
window.__TDA = { get S() { return S; }, get LIVING() { return LIVING; }, state, route };
