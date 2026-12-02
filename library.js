import stateNames from './state-names.js';

const $ = id => document.getElementById(id);
const el = (tag, text, className) => { const n = document.createElement(tag); if (text != null) n.textContent = text; if (className) n.className = className; return n; };
const safeLink = (label, url, className = 'text-link') => { if (!url || !/^https:\/\//i.test(url)) return null; const a = el('a', label, className); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };
const buildVersion = document.querySelector('meta[name="build-version"]')?.content || 'dev';
const json = async path => { const url = new URL(path, document.baseURI); url.searchParams.set('v', buildVersion); const r = await fetch(url); if (!r.ok) throw Error(`${path}: ${r.status}`); return r.json(); };
const fmt = n => Number(n || 0).toLocaleString('en-US');
const fold = s => (s || '').toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
let analytics = null;
let toastTimer;
function toast(message) { const t = $('toast'); t.textContent = message; t.classList.add('is-visible'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('is-visible'), 2600); }

// Consent is explicit; identifying fields, titles, search text and private notes are never sent.
const consentKey = 'tda.analytics-consent.v1';
const visitorKey = 'tda.visit.v1';
let analyticsConsent = (() => { try { return localStorage.getItem(consentKey); } catch { return null; } })();
async function initAnalytics() {
  try {
    const config = await json('analytics-config.json');
    if (!config.enabled || analyticsConsent !== 'yes') return;
    const { default: posthog } = await import('posthog-js');
    posthog.init(config.key, { api_host: config.host, defaults: '2026-08-30', autocapture: false, disable_session_recording: true, capture_pageview: true, capture_pageleave: true, persistence: 'localStorage+cookie', person_profiles: 'never', loaded: p => { analytics = p; } });
    analytics = posthog;
    analytics.register({ product: 'tda' });
    const now = Date.now();
    let previous = 0;
    try { previous = Number(localStorage.getItem(visitorKey) || 0); localStorage.setItem(visitorKey, String(now)); } catch { /* storage can be unavailable */ }
    const days = previous ? (now - previous) / 86400000 : null;
    analytics.capture('tda_visit', { visit_type: previous ? 'return' : 'first', days_since_previous: days == null ? null : Math.floor(days), d1_return: days != null && days >= 1, d7_return: days != null && days >= 7 });
  } catch (e) { console.info('Optional analytics unavailable.', e); }
}
function capture(event, props = {}) { try { analytics?.capture(event, props); } catch { /* analytics must never block the library */ } }

const stored = key => { try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch { return []; } };
const savedKey = 'tda.saved.v1';
let saved = stored(savedKey);
const noteKey = 'tda.private-note.v1';
function persistSaved() { try { localStorage.setItem(savedKey, JSON.stringify(saved)); } catch { toast('This browser could not save your shelf.'); } renderPersonalShelf(); }
function updateSavedBadge() { $('saved-count').textContent = String(saved.length); $('personal-count').textContent = `${saved.length} ${saved.length === 1 ? 'work' : 'works'}`; }
function makeCard({ id, title, authors, publicationDate, year, sourceName, landingPageUrl, pdfUrl, doi, citedByCount, disciplineId, purchaseLinks, chartSources, coverUrl, record }, kind) {
  const card = el('article', null, kind === 'book' ? 'book-card' : 'research-card');
  const top = el('div', null, 'card-topline'); top.append(el('span', kind === 'book' ? 'Chart evidence' : (disciplineId || 'Research').replaceAll('-', ' '), 'card-kicker'));
  if (kind === 'book' && chartSources?.length) top.append(el('span', chartSources.length > 1 ? `In ${chartSources.length} charts` : 'Australian chart', 'card-source'));
  const heading = el(kind === 'book' ? 'button' : 'h3', title, kind === 'book' ? 'book-title-button' : '');
  if (kind === 'book') { heading.type = 'button'; heading.addEventListener('click', () => openBookDetail(record)); }
  card.append(top, heading);
  card.append(el('p', kind === 'book' ? (authors || 'Author unavailable') : (authors?.join(', ') || 'Author details unavailable'), 'card-author'));
  const meta = el('p', null, 'card-meta');
  if (kind === 'book') { if (chartSources?.length) meta.textContent = chartSources.map(s => `${s.name || 'Chart'}${s.period ? ` · ${s.period}` : ''}`).join(' / '); else meta.textContent = 'Source evidence is listed on the record'; }
  else meta.textContent = [year, sourceName, citedByCount ? `${fmt(citedByCount)} citations reported` : ''].filter(Boolean).join(' · ');
  card.append(meta);
  const controls = el('div', null, 'card-actions');
  const save = el('button', saved.some(x => x.id === id) ? 'Saved ✓' : 'Save to my study', 'button button-small button-outline'); save.type = 'button'; save.setAttribute('aria-pressed', String(saved.some(x => x.id === id)));
  save.addEventListener('click', () => { const i = saved.findIndex(x => x.id === id); if (i >= 0) { saved.splice(i, 1); toast('Removed from your study.'); } else { saved.unshift({ id, title, authors: kind === 'book' ? authors : authors?.join(', '), kind, url: landingPageUrl || purchaseLinks?.[0]?.url || chartSources?.[0]?.url || (doi ? `https://doi.org/${doi.replace(/^https?:\/\/doi.org\//, '')}` : ''), savedAt: new Date().toISOString() }); toast('Added to your study.'); capture('tda_item_saved', { item_type: kind }); } persistSaved(); save.textContent = saved.some(x => x.id === id) ? 'Saved ✓' : 'Save to my study'; save.setAttribute('aria-pressed', String(saved.some(x => x.id === id))); });
  controls.append(save);
  if (kind === 'book') {
    for (const item of purchaseLinks || []) { const a = safeLink(item.label || `Find at ${item.retailer || 'bookseller'}`, item.url, 'button button-small'); if (a) { a.addEventListener('click', () => capture('tda_purchase_link_clicked', { retailer: item.retailer || 'unspecified' })); controls.append(a); } }
    for (const item of chartSources || []) { const a = safeLink('Chart source', item.url, 'text-link'); if (a) { a.addEventListener('click', () => capture('tda_chart_source_opened')); controls.append(a); break; } }
  } else {
    const url = pdfUrl || landingPageUrl || (doi ? `https://doi.org/${doi.replace(/^https?:\/\/doi.org\//, '')}` : null);
    const a = safeLink(pdfUrl ? 'Open repository copy' : 'Open record', url, 'button button-small'); if (a) { a.addEventListener('click', () => capture('tda_research_opened', { discipline: disciplineId })); controls.append(a); }
    const doiLink = doi ? safeLink('DOI', /^https?:\/\//.test(doi) ? doi : `https://doi.org/${doi}`, 'text-link') : null; if (doiLink) controls.append(doiLink);
  }
  card.append(controls);
  card.dataset.search = fold([title, authors, sourceName, disciplineId, ...(chartSources || []).map(s => s.sourceName || s.name)].join(' '));
  return card;
}

let allBookCards = [];
let showAllBooks = false;
let bookRecords = new Map();
let bookSourceIndex = {};
let bookshopSearches = {};
function openBookDetail(book, updateRoute = true) {
  if (!book) return;
  const panel = $('book-detail');
  panel.hidden = false;
  panel.replaceChildren();
  const back = el('button', '← Back to the shelf', 'text-button');
  back.type = 'button';
  back.addEventListener('click', () => history.back());
  panel.append(back, el('p', 'Book inspection · edition record', 'eyebrow'), el('h3', book.title), el('p', (book.authors || []).join(', '), 'card-author'));
  const edition = book.edition || {};
  panel.append(el('p', `ISBN-13 ${edition.isbn13 || 'not listed'} · ${edition.format || 'edition format unavailable'}`, 'card-meta'));
  panel.append(el('p', 'No full-text reading copy is provided for this edition here. Choose a source below to find or purchase the listed edition.', 'detail-copy'));
  const links = el('div', null, 'detail-links');
  for (const id of book.chartEvidenceIds || []) {
    const source = bookSourceIndex[id];
    const a = source && safeLink(`${source.name} · ${source.period}`, source.url, 'text-link');
    if (a) links.append(a);
  }
  for (const item of book.editionLinks || []) {
    const a = safeLink(`Find edition · ${item.provider}`, item.url, 'button button-small');
    if (a) { a.addEventListener('click', () => capture('tda_purchase_link_clicked', { retailer: item.provider })); links.append(a); }
  }
  const frSearch=bookshopSearches.FR;
  if(frSearch?.isbnUrlTemplate&&edition.isbn13){const a=safeLink('Search this ISBN at participating French bookshops',frSearch.isbnUrlTemplate.replace('{isbn13}',encodeURIComponent(edition.isbn13)),'button button-small');if(a){a.addEventListener('click',()=>capture('tda_purchase_link_clicked',{retailer:frSearch.name,market:'FR'}));links.append(a);panel.append(el('p','The participating-shop portal handles current stock and ordering; this link does not confirm a particular branch has the edition.','detail-copy'));}}
  panel.append(links);
  if (updateRoute) history.pushState({ bookId: book.id }, '', `/book/${encodeURIComponent(book.id)}`);
  capture('tda_book_inspected');
  panel.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
}
function routeBook(path = location.pathname) {
  const id = decodeURIComponent(path.match(/^\/book\/([^/]+)$/)?.[1] || '');
  if (!id) { $('book-detail').hidden = true; return; }
  const book = bookRecords.get(id);
  if (book) openBookDetail(book, false);
}
window.addEventListener('popstate', () => { routeBook(); routeVenue(location.pathname); });
function renderBooks(query = '') {
  const matches = allBookCards.filter(c => !query || c.dataset.search.includes(fold(query)));
  $('books').replaceChildren(...matches.slice(0, showAllBooks ? matches.length : 12));
  $('book-result-count').textContent = `${fmt(matches.length)} chart-backed editions`;
  $('show-all-books').hidden = matches.length <= 12 || showAllBooks;
}
async function loadBooks() {
  const root = $('books');
  try {
    const [data, bookshopPaths] = await Promise.all([json('content/catalogue/au-bestsellers-2026-12-02.json'),json('content/places/bookshop-edition-paths.json')]);
    const records = data.books || data.records || [];
    bookRecords = new Map(records.map(b => [b.id, b]));
    bookSourceIndex = data.sources || {};
    bookshopSearches=Object.fromEntries((bookshopPaths.externalSearches||[]).map(x=>[x.market,x]));
    allBookCards = records.map(b => makeCard({ ...b, record: b, authors: (b.authors || [b.author_display || 'Author unavailable']).join?.(', ') || b.authors, chartSources: (b.chartEvidenceIds || []).map(id => ({ ...data.sources[id], id })).filter(s => s.url), purchaseLinks: (b.editionLinks || []).map(l => ({ label: `Buy · ${l.provider}`, retailer: l.provider, url: l.url })) }, 'book'));
    renderBooks();
    $('book-total').textContent = fmt(records.length);
    $('book-source-note').textContent = `Dated chart evidence · retrieved ${data.retrievedOn || data.checkedOn || '2026-12-02'} · each edition link is shown when a source is available.`;
    $('show-all-books').addEventListener('click', () => { showAllBooks = true; renderBooks($('catalogue-search').value); });
  } catch { root.replaceChildren(el('p', 'The dated book chart snapshot could not be loaded.', 'error-state')); }
}

let researchRecords = [];
let activeDiscipline = 'all';
let researchCards = [];
let showAllResearch = false;
function renderResearch(query = '') {
  const matches = researchCards.filter(c => (activeDiscipline === 'all' || c.dataset.discipline === activeDiscipline) && (!query || c.dataset.search.includes(fold(query))));
  $('research-list').replaceChildren(...matches.slice(0, showAllResearch ? matches.length : 24));
  $('show-all-research').hidden = matches.length <= 24 || showAllResearch;
  $('research-status').textContent = `${fmt(matches.length)} records shown · ${fmt(researchRecords.length)} records in this dated discovery sample`;
}
async function loadResearch() {
  try {
    const data = await json('content/research/frontiers.json');
    const groups = data.disciplines || [];
    researchRecords = groups.flatMap(g => g.records || []);
    $('research-date').textContent = data.retrievedOn || 'Date unavailable';
    $('paper-total').textContent = fmt(researchRecords.length);
    const filters = $('discipline-filters');
    const all = [{ id: 'all', name: `All fields (${researchRecords.length})` }, ...groups.map(g => ({ id: g.id, name: `${g.name} (${(g.records || []).length})` }))];
    filters.replaceChildren(...all.map(f => { const b = el('button', f.name, 'filter-chip'); b.type = 'button'; b.setAttribute('aria-pressed', String(f.id === activeDiscipline)); b.addEventListener('click', () => { activeDiscipline = f.id; showAllResearch = false; filters.querySelectorAll('button').forEach(n => n.setAttribute('aria-pressed', String(n === b))); renderResearch($('catalogue-search').value); }); return b; }));
    researchCards = researchRecords.map(r => { const c = makeCard(r, 'research'); c.dataset.discipline = r.disciplineId; return c; });
    renderResearch($('catalogue-search').value);
  } catch { $('research-list').replaceChildren(el('p', 'The research snapshot could not be loaded.', 'error-state')); }
}
$('catalogue-search').addEventListener('input', e => { showAllBooks = false; renderBooks(e.target.value); renderResearch(e.target.value); });
$('show-all-research').addEventListener('click', () => { showAllResearch = true; renderResearch($('catalogue-search').value); });

function renderPersonalShelf() {
  updateSavedBadge();
  const root = $('personal-list');
  if (!saved.length) { root.replaceChildren(el('p', 'Your saved books and papers will gather here.', 'empty-state')); return; }
  root.replaceChildren(...saved.map(item => {
    const row = el('article', null, 'saved-item'); const copy = el('div'); copy.append(el('strong', item.title), el('small', item.authors || item.kind || 'Saved work'));
    const actions = el('div', null, 'saved-actions'); const a = safeLink('Open', item.url, 'text-link'); if (a) actions.append(a);
    const remove = el('button', 'Remove', 'text-button'); remove.type = 'button'; remove.addEventListener('click', () => { saved = saved.filter(x => x.id !== item.id); persistSaved(); }); actions.append(remove); row.append(copy, actions); return row;
  }));
}
function shareUrl(kind) {
  const u = new URL(location.href); u.hash = kind === 'shelf' ? 'personal-study' : 'book-hall';
  if (kind === 'shelf' && saved.length) u.searchParams.set('shelf', btoa(unescape(encodeURIComponent(JSON.stringify(saved.map(x => ({ title: x.title, authors: x.authors, kind: x.kind, url: x.url })))))));
  return u.href;
}
async function share(kind) { const url = shareUrl(kind); try { if (navigator.share) await navigator.share({ title: 'TDA Virtual Library', url }); else if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(url); toast('Share link copied.'); } else { window.prompt('Copy this link', url); } capture(kind === 'shelf' ? 'tda_shelf_shared' : 'tda_library_shared', { saved_count: kind === 'shelf' ? saved.length : undefined }); } catch (e) { if (e.name !== 'AbortError') toast('Could not open sharing. Copy the page URL instead.'); } }
$('share-library').addEventListener('click', () => share('library'));
$('share-shelf').addEventListener('click', () => share('shelf'));
$('clear-shelf').addEventListener('click', () => { if (!saved.length) return; saved = []; persistSaved(); toast('Your saved shelf is clear.'); });
try { $('private-note').value = localStorage.getItem(noteKey) || ''; } catch { /* private notes stay optional */ }
$('private-note').addEventListener('input', e => { try { localStorage.setItem(noteKey, e.target.value); } catch { $('personal-status').textContent = 'This browser could not save the note.'; } });
function loadSharedShelf() {
  const value = new URLSearchParams(location.search).get('shelf'); if (!value) return;
  try { const items = JSON.parse(decodeURIComponent(escape(atob(value)))); if (!Array.isArray(items)) return; $('personal-status').textContent = `Shared shelf · ${items.length} works. Saving them adds them to this device.`; const root = $('personal-list'); const shared = items.map((item, i) => { const row = el('article', null, 'saved-item'); const d = el('div'); d.append(el('strong', item.title), el('small', item.authors || item.kind || 'Shared work')); const b = el('button', 'Save here', 'button button-small button-outline'); b.type = 'button'; b.addEventListener('click', () => { if (!saved.some(x => x.id === `shared-${i}-${item.title}`)) saved.unshift({ ...item, id: `shared-${i}-${item.title}`, savedAt: new Date().toISOString() }); persistSaved(); toast('Saved to this device.'); }); row.append(d, b); return row; }); root.replaceChildren(...shared); } catch { $('personal-status').textContent = 'This shared shelf link could not be read.'; }
}

// Accessible local-first analytics preferences.
const dialog = $('analytics-consent');
function consentStatus(v) { analyticsConsent = v; try { localStorage.setItem(consentKey, v); } catch {} if (v === 'yes') initAnalytics(); else { analytics?.opt_out_capturing?.(); analytics = null; } dialog.close(); }
$('accept-analytics').addEventListener('click', () => consentStatus('yes'));
$('reject-analytics').addEventListener('click', () => consentStatus('no'));
$('privacy-settings').addEventListener('click', () => dialog.showModal());
if (!analyticsConsent) setTimeout(() => { if (!dialog.open) dialog.showModal(); }, 800);
initAnalytics();

// Geographic Earth uses Natural Earth boundaries from the ISC-licensed world-atlas package.
const canvas = $('earth-canvas'); const ctx = canvas.getContext('2d');
let geoFeatures = []; let rotation = { lon: -18, lat: 20 }; let zoom = 1; let visits = []; let selectedVisit = null;
const topoArcCache = new Map();
function topoToFeatures(topology) {
  const tr = topology.transform;
  const decode = index => {
    const rev = index < 0; const key = rev ? ~index : index;
    if (!topoArcCache.has(key)) { let x = 0, y = 0; topoArcCache.set(key, topology.arcs[key].map(([dx,dy]) => { x += dx; y += dy; return [x * tr.scale[0] + tr.translate[0], y * tr.scale[1] + tr.translate[1]]; })); }
    const arc = topoArcCache.get(key); return rev ? [...arc].reverse() : arc;
  };
  const ring = refs => refs.flatMap((r,i) => { const a = decode(r); return i ? a.slice(1) : a; });
  const polygon = arcs => arcs.map(ring);
  return topology.objects.countries.geometries.map(g => ({ type: g.type, coordinates: g.type === 'Polygon' ? polygon(g.arcs) : g.arcs.map(polygon) }));
}
function sizeCanvas() { const dpr = Math.min(devicePixelRatio || 1, 2); const rect = canvas.getBoundingClientRect(); canvas.width = Math.max(1, Math.round(rect.width * dpr)); canvas.height = Math.max(1, Math.round(rect.height * dpr)); ctx.setTransform(dpr,0,0,dpr,0,0); drawEarth(); }
function project(lon, lat, cx, cy, radius) { const l = (lon + rotation.lon) * Math.PI/180, p = lat * Math.PI/180, rp = rotation.lat * Math.PI/180; const x = Math.cos(p)*Math.sin(l); const y = Math.sin(p)*Math.cos(rp)-Math.cos(p)*Math.cos(l)*Math.sin(rp); const z = Math.sin(p)*Math.sin(rp)+Math.cos(p)*Math.cos(l)*Math.cos(rp); return { x: cx + radius*x, y: cy - radius*y, z }; }
function traceRing(points,cx,cy,r) { let open=false, last=null; for(const point of points){const q=project(point[0],point[1],cx,cy,r);if(q.z<-.015){open=false;last=null;continue;}if(!open){ctx.moveTo(q.x,q.y);open=true;}else if(last && Math.hypot(q.x-last.x,q.y-last.y)>r*.25){ctx.moveTo(q.x,q.y);}else ctx.lineTo(q.x,q.y);last=q;} }
function drawEarth() {
 const rect=canvas.getBoundingClientRect(); if(!rect.width||!ctx)return; const w=rect.width,h=rect.height,cx=w/2,cy=h/2,r=Math.min(w*.39,h*.43)*zoom;
 ctx.clearRect(0,0,w,h);
 const g=ctx.createRadialGradient(cx-r*.35,cy-r*.4,r*.08,cx,cy,r*1.12);g.addColorStop(0,'#2b4a4c');g.addColorStop(.7,'#193235');g.addColorStop(1,'#111a1b');ctx.fillStyle=g;ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.fill();
 ctx.save();ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.clip();
 ctx.strokeStyle='rgba(216,185,129,.13)';ctx.lineWidth=1;
 for(let lat=-60;lat<=60;lat+=30){ctx.beginPath();for(let lon=-180;lon<=180;lon+=3){const q=project(lon,lat,cx,cy,r);if(q.z>0)ctx.lineTo(q.x,q.y);}ctx.stroke();}
 for(let lon=-180;lon<180;lon+=30){ctx.beginPath();for(let lat=-88;lat<=88;lat+=3){const q=project(lon,lat,cx,cy,r);if(q.z>0)ctx.lineTo(q.x,q.y);}ctx.stroke();}
 ctx.fillStyle='rgba(209,190,147,.72)';ctx.strokeStyle='rgba(245,222,177,.24)';ctx.lineWidth=.55;
 for(const f of geoFeatures){const polys=f.type==='Polygon'?f.coordinates:f.coordinates.flat();for(const poly of polys){ctx.beginPath();for(const ring of poly)traceRing(ring,cx,cy,r);ctx.fill();ctx.stroke();}}
 for(const v of visits){const q=project(v.longitude,v.latitude,cx,cy,r);if(q.z<0)continue;ctx.beginPath();ctx.arc(q.x,q.y,v===selectedVisit?5:3.5,0,Math.PI*2);ctx.fillStyle=v===selectedVisit?'#ffe0a6':'#f3c77b';ctx.fill();ctx.lineWidth=2;ctx.strokeStyle='rgba(24,20,15,.8)';ctx.stroke();}
 ctx.restore();ctx.strokeStyle='rgba(241,216,167,.42)';ctx.lineWidth=1;ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.stroke();
}
function venueMatches(){const q=fold($('tour-search').value);return visits.filter(v=>!q||fold(`${v.name} ${v.locality} ${v.country}`).includes(q));}
function showVenue(v,updateRoute=true){selectedVisit=v;const detail=$('venue-detail');detail.hidden=false;detail.replaceChildren(el('p',v.country+' · '+v.locality,'eyebrow'),el('h3',v.name),el('p',v.address,'venue-address'));const source=safeLink('Verification source ↗',v.sourceUrl,'text-link');const tour=safeLink('Enter the 360° tour ↗',v.visitUrl,'button');const cat=safeLink('Library catalogue',v.catalogueUrl,'text-link');if(source)detail.append(source);if(tour){tour.addEventListener('click',()=>capture('tda_venue_tour_opened',{country:v.country}));detail.append(tour);}if(cat)detail.append(cat);if(updateRoute)history.pushState({venueId:v.id},'',`/place/${encodeURIComponent(v.id)}`);drawEarth();}
function routeVenue(path=location.pathname){const id=decodeURIComponent(path.match(/^\/place\/([^/]+)$/)?.[1]||'');if(!id)return;const venue=visits.find(v=>v.id===id);if(venue)showVenue(venue,false);}
function renderVenues(){const list=$('venue-list'),matches=venueMatches();$('venue-result-count').textContent=String(matches.length);list.replaceChildren(...matches.map(v=>{const b=el('button',null,'venue-row');b.type='button';b.setAttribute('aria-pressed',String(v===selectedVisit));b.append(el('strong',v.name),el('span',`${v.locality} · ${v.country}`));b.addEventListener('click',()=>{showVenue(v);list.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));});return b;}));if(!matches.length)list.append(el('p','No verified visits match that search.','empty-state'));}
$('tour-search').addEventListener('input',renderVenues);
$('atlas-view-toggle').addEventListener('click',e=>{const explorer=document.querySelector('.world-explorer');const listView=explorer.classList.toggle('mobile-list-view');e.currentTarget.setAttribute('aria-pressed',String(listView));e.currentTarget.textContent=listView?'Show map':'Show places';});
let pointer=null;
canvas.addEventListener('pointerdown',e=>{pointer={x:e.clientX,y:e.clientY,moved:false};canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener('pointermove',e=>{if(!pointer)return;const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;if(Math.abs(dx)+Math.abs(dy)>2)pointer.moved=true;rotation.lon+=dx*.45;rotation.lat=Math.max(-65,Math.min(65,rotation.lat-dy*.35));pointer.x=e.clientX;pointer.y=e.clientY;drawEarth();});
canvas.addEventListener('pointerup',e=>{if(pointer&&!pointer.moved){const rect=canvas.getBoundingClientRect(),w=rect.width,h=rect.height,cx=w/2,cy=h/2,r=Math.min(w*.39,h*.43)*zoom;let best=null,distance=18;for(const v of venueMatches()){const q=project(v.longitude,v.latitude,cx,cy,r);const d=Math.hypot(q.x-e.clientX+rect.left,q.y-e.clientY+rect.top);if(q.z>0&&d<distance){best=v;distance=d;}}if(best)showVenue(best);}pointer=null;});
canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=Math.max(.75,Math.min(1.45,zoom+(e.deltaY<0?.08:-.08)));drawEarth();},{passive:false});
canvas.addEventListener('keydown',e=>{if(e.key==='ArrowLeft')rotation.lon-=8;else if(e.key==='ArrowRight')rotation.lon+=8;else if(e.key==='ArrowUp')rotation.lat=Math.min(65,rotation.lat+8);else if(e.key==='ArrowDown')rotation.lat=Math.max(-65,rotation.lat-8);else return;e.preventDefault();drawEarth();});
document.querySelectorAll('[data-globe]').forEach(b=>b.addEventListener('click',()=>{const a=b.dataset.globe;if(a==='zoom-in')zoom=Math.min(1.45,zoom+.12);if(a==='zoom-out')zoom=Math.max(.75,zoom-.12);if(a==='reset'){zoom=1;rotation={lon:-18,lat:20};}drawEarth();}));
async function loadWorld(){try{const [topo,tours]=await Promise.all([json('content/maps/countries-110m.topo.json'),json('content/places/virtual-tours.json')]);geoFeatures=topoToFeatures(topo);visits=tours.venues.filter(v=>v.visitStatus==='verified_available'&&Number.isFinite(v.latitude)&&Number.isFinite(v.longitude));$('tour-total').textContent=String(visits.length);$('world-count').textContent=String(visits.length);$('globe-summary').textContent=`${visits.length} source-checked tours · Coordinates locate the venues; select a marker or list entry to visit.`;renderVenues();sizeCanvas();if(visits.length){routeVenue();if(!/^\/place\//.test(location.pathname))showVenue(visits[0],false);}}catch(e){$('globe-summary').textContent='The map or verified tour list could not be loaded.';console.error(e);}}
new ResizeObserver(sizeCanvas).observe(canvas);

// Bookshops, library addresses and tour-verified venues remain separate layers.
let regions={}, places=[], visible=12, selectedRegion='SYD', loadedRegions=new Map(), placeType='all';
const sourceUrl='https://www.imls.gov/research-evaluation/surveys/public-libraries-survey-pls';
function placeDescription(p){return [p.address,p.postcode,p.city,p.area,p.department,p.region].filter(Boolean).join(', ')||p.country||'';}
function renderPlaceFilters(){const counts={all:places.length,bookshop:places.filter(p=>p.kind==='bookshop').length,library:places.filter(p=>p.kind==='library').length};const options=[['all',`All places (${fmt(counts.all)})`],['bookshop',`Bookshops (${fmt(counts.bookshop)})`],['library',`Libraries (${fmt(counts.library)})`]].filter(([id])=>id==='all'||counts[id]>0);$('place-type-filters').replaceChildren(...options.map(([id,label])=>{const b=el('button',label,'filter-chip');b.type='button';b.setAttribute('aria-pressed',String(placeType===id));b.addEventListener('click',()=>{placeType=id;visible=12;renderPlaces();});return b;}));}
function renderPlaces(){const q=fold($('query').value.trim());const matches=places.filter(p=>(placeType==='all'||p.kind===placeType)&&(!q||fold(`${p.name} ${placeDescription(p)}`).includes(q)));$('place-status').textContent=`${fmt(matches.length)} ${matches.length===1?'place':'places'} match in this region`;$('places-list').replaceChildren(...matches.slice(0,visible).map(p=>{const li=el('li',null,'place-card');li.append(el('h3',p.name),el('p',placeDescription(p)),el('span',p.kind==='bookshop'?'Bookshop':'Library','card-kicker'));const web=p.websiteUrl||p.website;const map=p.mapUrl||`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.name}, ${placeDescription(p)}`)}`;const webLink=safeLink(p.kind==='bookshop'?'Visit listed website':'Visit website',web,'text-link');if(webLink)li.append(webLink);const mapLink=safeLink(p.mapUrl&&selectedRegion==='FR'?'View on OpenStreetMap':'Find on map',map,'text-link');if(mapLink)li.append(mapLink);if(selectedRegion==='SYD'&&p.kind==='library'){const c=safeLink('Browse catalogue','https://library.cityofsydney.nsw.gov.au/Montage/Default.aspx','text-link');if(c)li.append(c);}return li;}));$('more-places').hidden=matches.length<=visible;renderPlaceFilters();let sourceNodes;if(selectedRegion==='SYD')sourceNodes=[document.createTextNode('Sydney starting set · '),safeLink('City of Sydney libraries','https://www.cityofsydney.nsw.gov.au/libraries'),document.createTextNode(' · '),safeLink('Kinokuniya','https://kinokuniya.com.au/')];else if(selectedRegion==='FR')sourceNodes=[document.createTextNode('4,025 mapped bookshops · '),safeLink('magOSM dataset','https://www.data.gouv.fr/datasets/localisations-des-magasins-dans-openstreetmap/'),document.createTextNode(' · '),safeLink('© OpenStreetMap contributors · ODbL','https://www.openstreetmap.org/copyright'),document.createTextNode(' · 1,880 records list a website (1,718 HTTPS links shown). Extract: 2026-12-01; current operation, website validity and stock are not individually verified.')];else if(selectedRegion==='FRMC')sourceNodes=[document.createTextNode('3,173 normalized bookshop records · '),safeLink('Ministère de la Culture dataset','https://www.data.gouv.fr/datasets/base-des-librairies-en-france/'),document.createTextNode(' · Licence Ouverte 2.0. No branch coordinates or websites in this source; map opens a name-and-town search. This dataset overlaps the mapped OSM index and is shown separately.')];else sourceNodes=[document.createTextNode(`IMLS FY 2024 public-library address directory · ${fmt(regions.total)} U.S. locations · `),safeLink('Source and survey',sourceUrl),document.createTextNode(' · Verify hours and services on the venue site.')];if(selectedRegion==='FR'||selectedRegion==='FRMC'){const file=selectedRegion==='FR'?'fr-openstreetmap.json':'fr-ministry.json';const link=el('a','Download this data (JSON)','text-link');link.href=`/content/places/${file}`;link.download=file;sourceNodes.push(document.createTextNode(' · '),link);} $('place-source').replaceChildren(...sourceNodes.filter(Boolean));}
let placeLoadSequence=0;
async function loadRegion(){const request=++placeLoadSequence;const region=$('region').value;selectedRegion=region;visible=12;placeType='all';$('place-status').textContent='Loading places…';try{if(!loadedRegions.has(region)){let arr;if(region==='SYD'){const [raw,shops]=await Promise.all([json('content/places/sydney.json'),json('content/places/sydney-bookshops.json')]);const existingNames=new Set(raw.map(p=>fold(p.name)));arr=[...raw.map(p=>({...p,websiteUrl:p.websiteUrl||p.website})),...shops.places.filter(p=>!p.sameAsExisting||!existingNames.has(fold(p.sameAsExisting))).map(p=>({...p,area:p.area}))];}else if(region==='FR'||region==='FRMC'){const raw=await json(`content/places/${region==='FR'?'fr-openstreetmap':'fr-ministry'}.json`);arr=raw.places;}else{const raw=await json(`content/places/${region}.json`);arr=raw.map(row=>Array.isArray(row)?{name:row[1],area:[row[2],row[3],region,row[4]].filter(Boolean).join(', '),kind:'library'}:{...row,kind:row.kind||'library'});}loadedRegions.set(region,arr);}if(request!==placeLoadSequence)return;places=loadedRegions.get(region);renderPlaces();}catch{if(request===placeLoadSequence)$('place-status').textContent='Could not load places for this region.';}}
async function loadRegions(){try{regions=await json('content/places/index.json');const codes=Object.keys(regions);regions.total=Object.values(regions).reduce((n,x)=>n+x,0);$('directory-total').textContent=fmt(regions.total);const group=el('optgroup');group.label='United States and territories';codes.sort((a,b)=>(stateNames[a]||a).localeCompare(stateNames[b]||b)).forEach(code=>{const o=el('option',stateNames[code]||code);o.value=code;group.append(o);});$('region').append(group);await loadRegion();}catch{$('directory-total').textContent='Unavailable';}}
$('place-search').addEventListener('submit',e=>e.preventDefault());$('region').addEventListener('change',loadRegion);$('query').addEventListener('input',()=>{visible=12;renderPlaces();});$('more-places').addEventListener('click',()=>{visible+=12;renderPlaces();});
$('personal-study').addEventListener('mouseenter',()=>capture('tda_study_section_viewed'),{once:true});
loadBooks().then(() => routeBook());loadResearch();loadWorld();loadRegions();renderPersonalShelf();loadSharedShelf();
