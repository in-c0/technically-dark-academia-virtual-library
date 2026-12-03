import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { gsap } from 'gsap';
import SplitFlapText from './bits/SplitFlapText.jsx';
import AnimatedContent from './bits/AnimatedContent.jsx';
import GradualBlur from './bits/GradualBlur.jsx';
import CountUp from './bits/CountUp.jsx';
import { useLenis } from './lenis.js';

/* The room: the hall plate is the shop. Everything is placed in plate pixels inside one #world that a camera
   pans and zooms (GSAP, ≤520 ms, none under reduced motion). Picking a book re-shelves the same furniture:
   left bay = history, left table = latest research, right table = evidence, right bay = other fields. */

const PW = 3168, PH = 1344;
const GSHORT = ['retracted', 'preprint', 'single study', 'review', 'meta-analysis'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmtDate = (s) => { const d = new Date(s); return isNaN(d) ? '' : `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };

/* perspective: the 3×3 homography that maps a flat w×h panel onto four measured points of the plate */
function quad(w, h, q) {
  const src = [[0, 0], [w, 0], [w, h], [0, h]], A = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i], [X, Y] = q[i];
    A.push([x, y, 1, 0, 0, 0, -x * X, -y * X, X]); A.push([0, 0, 0, x, y, 1, -x * Y, -y * Y, Y]);
  }
  for (let i = 0; i < 8; i++) {
    let m = i; for (let j = i + 1; j < 8; j++) if (Math.abs(A[j][i]) > Math.abs(A[m][i])) m = j;
    [A[i], A[m]] = [A[m], A[i]];
    for (let j = 0; j < 8; j++) if (j !== i) { const f = A[j][i] / A[i][i]; for (let k = i; k < 9; k++) A[j][k] -= f * A[i][k]; }
  }
  const v = A.map((r, n) => r[8] / r[n]);
  return `matrix3d(${[v[0], v[3], 0, v[6], v[1], v[4], 0, v[7], 0, 0, 1, 0, v[2], v[5], 0, 1].join(',')})`;
}
const BAY_L = quad(800, 821, [[0, 505], [520, 598], [520, 1092], [0, 1240]]);
const BAY_R = quad(800, 821, [[2648, 598], [3168, 505], [3168, 1240], [2648, 1092]]);

const Ext = ({ href, children, className }) => (href ? <a className={className} href={href} target="_blank" rel="noopener">{children}</a> : null);

/* shop signage: React Bits split-flap board, re-lettered whenever the furniture changes meaning */
function Flap({ text, size }) {
  const t = String(text || '').toUpperCase();
  return (
    <span className="flap" aria-label={text}>
      <SplitFlapText text={t} loop={false} intro={false} padTo={t.length} fontSize={size} gap={1} tileRadius={1}
        tileColor="#0c2621" textColor="#efe6d3" flipDuration={0.07} stagger={0.018} flipsPerChar={4}
        charset="ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ·'&,:-" glare={0} depth={0.3} />
    </span>
  );
}

// bindings for books with no verifiable cover image: colours sampled from the hall plate
const CLOTH = ['#1d4a40', '#5a2320', '#1f2c4a', '#4a3528', '#6b5320', '#2f3d2a', '#3c2440'];
const hash = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
function Cover({ D, id, w, h, i, onPick }) {
  const b = D.books[id]; if (!b) return null;
  const name = b.t + (b.a.length ? ' by ' + b.a.join(', ') : '');
  const style = { width: w, height: h, '--cw': w + 'px', ...(i == null ? {} : { transform: `rotate(${(((i * 37) % 5) - 2) * 0.5}deg)` }) };
  return (
    <button type="button" className={'cover' + (b.img ? '' : ' text')} data-b={id} aria-label={'Pick up ' + name} style={b.img ? style : { ...style, '--cl': CLOTH[hash(b.t) % CLOTH.length] }} onClick={() => onPick(id)}>
      {b.img ? <img src={b.img} alt="" draggable="false" loading="lazy" /> : <><b>{b.t}</b><i>{b.a[0] || ''}</i></>}
      {b.shop?.rank && b.shop.rank <= 50 && w >= 60 ? <span className="rank">{b.shop.rank}</span> : null}
      {b.shop?.price && w >= 60 ? <span className="price">${Math.round(b.shop.price)}</span> : null}
    </button>
  );
}

function Spine({ p, n, year, onPaper }) {
  const sub = [p.author, p.venue].filter(Boolean).join(' · ');
  return (
    <button type="button" className={'spine g' + p.g} data-p={p.i} style={{ '--i': n }} onClick={() => onPaper(p.i)}>
      {year ? <span className="yr">{p.year}</span> : null}
      <span className="tx"><span className="ti">{p.title}</span><span className="ve">{sub}</span></span>
    </button>
  );
}

function Banner({ w, n, l, D, open, setOpen, openBody }) {
  const body = useRef(null); useLenis(body);
  const item = (key, label, alt) => { const on = open === key; return <div key={key}><button type="button" className={'q' + (alt ? ' alt' : '')} data-open={key} aria-expanded={on} onClick={() => setOpen(on ? null : key)}>{label}</button>{on ? <div className="open">{openBody(key)}</div> : null}</div>; };
  return (
    <article className={'banner' + (w.tree ? ' tree' : '')} data-w={w.id} style={{ left: (l.BX + l.BP * n).toFixed(1) + 'px', width: l.BW.toFixed(1) + 'px' }}>
      <header><h2>{w.name}</h2></header>
      <div className="body" ref={body}><div>
        {w.tree ? <><p className="meta" style={{ padding: '0 14px', margin: 0 }}><small>{D.tree.note}</small></p>{D.tree.branches.map((br, bi) => item('t:' + bi, br.name))}</> : <>
          {D.questions.map((q, qi) => (q.w === w.id ? item('q:' + qi, q.q) : null))}
          {(D.debates[w.id] || []).length ? item('d:' + w.id, 'Live debates · ' + D.debates[w.id].length, true) : null}
          {(D.cross[w.id] || []).length ? item('x:' + w.id, 'Across fields · ' + D.cross[w.id].length, true) : null}
        </>}
      </div></div>
      <GradualBlur target="parent" position="bottom" height="2.2rem" strength={1.2} layers={5} zIndex={2} />
    </article>
  );
}

export default function App({ D }) {
  const [P, setP] = useState(null);
  const [floor, setFloor] = useState('ground');
  const [book, setBook] = useState(null);
  const [paperI, setPaperI] = useState(null);
  const [win, setWin] = useState(false);
  const [open, setOpen] = useState(null);
  const [shop, setShop] = useState(false);
  const [list, setList] = useState(false);
  const [, setTick] = useState(0);
  const stage = useRef(null), world = useRef(null), cam = useRef({ x: 0, s: 1, ty: 0 }), L = useRef({});
  const S = useMemo(() => Object.fromEntries(D.shelves.map((s) => [s.id, s])), [D]);

  useEffect(() => { fetch('data/papers.json').then((r) => r.json()).then(setP).catch(() => setP({ F: [], D: [], papers: [] })); }, []);
  const paper = useCallback((i) => {
    const p = P?.papers?.[i]; if (!p) return null; const u = p[8];
    return { i, title: p[0], author: p[1], year: p[2], venue: p[3], status: p[4], g: p[5], cites: p[6], oa: p[7], url: u ? (u[0] === '@' ? 'https://doi.org/' + u.slice(1) : u) : '', field: P.F[p[9]], domains: (p[10] || []).map((d) => P.D[d]) };
  }, [P]);
  const gradeWord = (p) => (p.g === 1 && p.status !== 'preprint' ? 'status unknown, graded as preprint' : GSHORT[p.g]);

  /* ---------- what is on the floor ---------- */
  const hhShelves = useMemo(() => D.shelves.filter((s) => s.venue === 'harry-hartog' && s.id !== 'hh-top50'), [D]);
  const floorPlan = shop && S['hh-top50']
    ? { tabL: { title: "Harry Hartog's Top 50", items: S['hh-top50'].items.slice(0, 10), per: 5, w: 84, h: 126, note: <>The shop's own weekly <Ext href={S['hh-top50'].src}>Top 50</Ext>, in its order, checked {fmtDate(D.shop.checkedAt)}. Arranged here by TDA, not the shop's in-store display.</> },
        tabR: { title: 'Top 50, 11 to 24', items: S['hh-top50'].items.slice(10, 24), per: 7, w: 62, h: 93, note: <>Prices are the shop's online prices on that day.</> },
        bayL: { title: "Booksellers' shelves", note: 'Each shelf is one Harry Hartog bookseller’s own recommendations, in their order.', rows: hhShelves.slice(0, 7) },
        bayR: { title: "Booksellers' shelves", note: 'Each shelf is one Harry Hartog bookseller’s own recommendations, in their order.', rows: hhShelves.slice(7, 14) } }
    : { tabL: { title: S['front-au'].title, items: S['front-au'].items, per: 5, w: 84, h: 126, note: <><Ext href={S['front-au'].src?.url}>Australian bestseller sources</Ext>, checked {fmtDate(D.frontChecked)}. Editorial order.</> },
        tabR: { title: S['trending-daily'].title, items: S['trending-daily'].items.slice(0, 14), per: 7, w: 62, h: 93, note: <>On <Ext href={S['trending-daily'].src?.url}>Open Library</Ext>, published since 2005. Reader activity, not a sales chart.</> },
        bayL: { title: 'Stories, poetry, art', note: 'Filed by subject on Open Library, ordered by reading-log activity.', rows: ['new', 'sec-fiction', 'sec-thriller', 'sec-fantasy', 'sec-young', 'sec-poetry', 'sec-art'].map((k) => S[k]).filter(Boolean) },
        bayR: { title: 'Science, ideas, lives', note: 'Filed by subject on Open Library, ordered by reading-log activity.', rows: ['sec-science', 'sec-tech', 'sec-history', 'sec-philosophy', 'sec-psychology', 'sec-business', 'sec-biography'].map((k) => S[k]).filter(Boolean) } };
  for (const side of ['bayL', 'bayR']) { const seen = new Set(); floorPlan[side] = { ...floorPlan[side], rows: floorPlan[side].rows.map((r) => ({ ...r, items: r.items.filter((x) => { const t = (D.books[x]?.t || x).toLowerCase(); if (seen.has(t)) return false; seen.add(t); return true; }) })) }; }
  const floorBooks = useMemo(() => [...new Set([...floorPlan.tabL.items, ...floorPlan.tabR.items, ...floorPlan.bayL.rows.flatMap((r) => r.items.slice(0, 8)), ...floorPlan.bayR.rows.flatMap((r) => r.items.slice(0, 8))])], [shop, D]); // eslint-disable-line

  /* ---------- camera ---------- */
  const apply = useCallback(() => {
    const c = cam.current, l = L.current; if (!world.current) return;
    world.current.style.transform = `translate(${(l.vw / 2 - c.x * c.s).toFixed(1)}px,${c.ty.toFixed(1)}px) scale(${c.s.toFixed(5)})`;
    world.current.style.setProperty('--u', (1 / (l.floor === 'up' ? l.sUp : l.base)).toFixed(4));
  }, []);
  const openness = (x) => { const l = L.current, hb = l.vw / 2 / l.sFloor, xb = Math.max(hb, Math.min(PW - hb, x)); const t = Math.max(0, Math.min(1, Math.min(xb - hb, PW - hb - xb) / 420)); return t * t * (3 - 2 * t); };
  const scaleAt = (x) => { const l = L.current; return l.floor === 'up' ? l.sUp : l.sBay + (l.sFloor - l.sBay) * openness(x); };
  const target = (x) => {
    const l = L.current, s = scaleAt(x), hf = l.vw / 2 / s, cx = Math.max(hf, Math.min(PW - hf, x));
    const t = openness(cx), edge = 1240 - (1240 - 1150) * t;
    const ty = l.floor === 'up' ? (l.narrow ? 40 : 0) : Math.min(0, l.vh - PH * s - Math.max(0, l.deskH + 50 - (PH - edge) * s)) + (l.narrow ? 44 : 0);
    return { x: cx, s, ty };
  };
  const moveTo = useCallback((x, { instant = false } = {}) => {
    const t = target(x);
    gsap.killTweensOf(cam.current);
    if (instant || reduced()) { Object.assign(cam.current, t); apply(); setTick((n) => n + 1); return; }
    gsap.to(cam.current, { ...t, duration: 0.52, ease: 'power3.out', onUpdate: apply, onComplete: () => setTick((n) => n + 1) });
  }, [apply]); // eslint-disable-line

  const BANNERS = D.wings.length + (D.tree ? 1 : 0);
  const layout = useCallback(() => {
    const l = L.current;
    l.vw = window.innerWidth; l.vh = window.innerHeight; l.narrow = l.vw < 700; l.deskH = l.narrow ? 178 : 150;
    const room = l.vh - l.deskH - 50;
    l.sFloor = Math.max(l.narrow ? Math.min((l.vw - 8) / 484, room / (1150 - 370)) : room / (1150 - 240), l.vw / PW);
    l.sBay = Math.max(l.narrow ? Math.min(l.vw / 520, room / (1240 - 417)) : Math.min(l.sFloor * 1.3, room / (1240 - 480)), l.vw / PW);
    l.base = l.sFloor;
    l.sUp = Math.max(l.base, (Math.min(300, l.vw - 64) + 16) * BANNERS / (PW - 40));
    l.BW = Math.min(300, l.vw - 64) / l.sUp; l.BP = l.BW + 16 / l.sUp; l.BX = (PW - (l.BP * BANNERS - 16 / l.sUp)) / 2;
    document.documentElement.style.setProperty('--desk', l.deskH + 'px');
    if (world.current) {
      world.current.style.setProperty('--pilew', Math.min(480, (l.vw - 28) / l.base).toFixed(0) + 'px');
      world.current.style.setProperty('--bh', ((l.vh - l.deskH - 50 - 64 - 8) / l.sUp).toFixed(0) + 'px');
    }
    moveTo(cam.current.x || (l.narrow ? 1130 : PW / 2), { instant: true });
  }, [BANNERS, moveTo]);
  useLayoutEffect(() => { L.current.floor = 'ground'; layout(); window.addEventListener('resize', layout); return () => window.removeEventListener('resize', layout); }, [layout]);
  useLayoutEffect(() => { L.current.floor = floor; }, [floor]);

  const stations = () => {
    const l = L.current, c = cam.current, wide = l.vw / c.s >= 1500; let list;
    if (floor === 'up') list = [...D.wings.map((w, n) => ({ x: l.BX + l.BP * n + l.BW / 2, name: w.name })), ...(D.tree ? [{ x: l.BX + l.BP * D.wings.length + l.BW / 2, name: D.tree.q }] : [])];
    else {
      const b = book && D.books[book], n = (t, i) => (!b ? '' : !b.lanes[i].length && i && i < 3 && b.like.length ? 'Also here · ' + b.like.length : t + ' · ' + b.lanes[i].length);
      list = [{ x: 0, name: b ? n('History', 0) : floorPlan.bayL.title }];
      if (!wide) list.push({ x: 1130, name: b ? n('Latest research', 2) : floorPlan.tabL.title });
      list.push({ x: PW / 2, name: wide ? (b ? 'Latest research and evidence' : shop ? 'Harry Hartog tables' : 'The front tables') : 'The window' });
      if (!wide) list.push({ x: PW - 1130, name: b ? n('Evidence', 1) : floorPlan.tabR.title });
      list.push({ x: PW, name: b ? n('Other fields', 3) : floorPlan.bayR.title });
    }
    const out = [];
    list.forEach((o) => { const hf = l.vw / 2 / scaleAt(o.x); o.x = Math.max(hf, Math.min(PW - hf, o.x)); if (!out.length || o.x - out[out.length - 1].x > 40) out.push(o); });
    return out;
  };
  const st = stations(); let prev = null, next = null;
  st.forEach((o) => { if (o.x < cam.current.x - 20) prev = o; if (!next && o.x > cam.current.x + 20) next = o; });

  useEffect(() => { // floor change: snap to the nearest station of that floor
    const l = st; let best = l[0]; l.forEach((o) => { if (Math.abs(o.x - cam.current.x) < Math.abs(best.x - cam.current.x)) best = o; });
    if (best) moveTo(best.x);
  }, [floor]); // eslint-disable-line
  useEffect(() => {
    // a picked book must show its research at once: from the window (no lane there), step to the nearest table lane
    const l = L.current; let x = cam.current.x;
    if (book && floor !== 'up' && l.vw / cam.current.s < 1500 && Math.abs(x - PW / 2) < 300) x = 1130;
    moveTo(x);
  }, [book, shop]); // eslint-disable-line

  /* ---------- picking ---------- */
  const pick = useCallback((id) => { setBook(id); setPaperI(null); if (id) setList(false); }, []);
  // deep link (#b=<id>, #up, #shop) → resume → first visit
  const [resume, setResume] = useState(null);
  const [newSince, setNewSince] = useState(0);
  useEffect(() => {
    const h = new URLSearchParams(location.hash.slice(1).replace(/^(up|shop)$/, '$1=1'));
    const want = h.get('b');
    if (h.get('shop')) setShop(true);
    if (h.get('up')) setFloor('up');
    if (want) { if (D.books[want]) pick(want); else history.replaceState(null, '', location.pathname); }
    else { const last = store.get('tda3:last'); if (last?.book && D.books[last.book]) setResume(last); }
    const seen = store.get('tda3:seen'); const now = Object.keys(D.books);
    if (Array.isArray(seen)) setNewSince(now.filter((x) => !seen.includes(x)).length);
    store.set('tda3:seen', now);
  }, []); // eslint-disable-line
  useEffect(() => {
    const parts = [book ? 'b=' + book : null, floor === 'up' ? 'up=1' : null, shop ? 'shop=1' : null].filter(Boolean).join('&');
    history.replaceState(null, '', parts ? '#' + parts : location.pathname);
    if (book) store.set('tda3:last', { book, shop });
  }, [book, floor, shop]);

  /* ---------- input: drag pans, arrows step, Esc puts things back ---------- */
  const drag = useRef(null), moved = useRef(false);
  const onDown = (e) => { if (e.button) return; drag.current = { id: e.pointerId, x0: e.clientX, cx: cam.current.x }; moved.current = false; };
  const onMove = (e) => {
    const d = drag.current; if (!d || e.pointerId !== d.id) return;
    const dx = e.clientX - d.x0; if (!moved.current && Math.abs(dx) < 7) return;
    if (!moved.current) { moved.current = true; stage.current.classList.add('drag'); try { stage.current.setPointerCapture(e.pointerId); } catch {} gsap.killTweensOf(cam.current); }
    Object.assign(cam.current, target(d.cx - dx / cam.current.s)); apply();
  };
  const onUp = () => { if (!drag.current) return; drag.current = null; stage.current.classList.remove('drag'); setTick((n) => n + 1); };
  const onClickCapture = (e) => { if (moved.current) { e.preventDefault(); e.stopPropagation(); moved.current = false; } };
  useEffect(() => {
    const k = (e) => {
      if (list || e.target.closest?.('input,textarea')) return;
      if (e.key === 'ArrowLeft' && prev) moveTo(prev.x);
      else if (e.key === 'ArrowRight' && next) moveTo(next.x);
      else if (e.key === 'ArrowUp' && floor !== 'up') { e.preventDefault(); setFloor('up'); }
      else if (e.key === 'ArrowDown' && floor === 'up' && !e.target.closest?.('.body')) { e.preventDefault(); setFloor('ground'); }
      else if (e.key === 'Escape') { if (paperI != null) setPaperI(null); else if (book && floor !== 'up') pick(null); }
    };
    document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k);
  });
  const onFocus = (e) => { if (drag.current) return; const r = e.target.getBoundingClientRect(), l = L.current; if (r.left < 8 || r.right > l.vw - 8) moveTo(cam.current.x + ((r.left + r.right) / 2 - l.vw / 2) / cam.current.s); stage.current.scrollLeft = 0; stage.current.scrollTop = 0; };

  /* ---------- pieces of furniture ---------- */
  const b = book ? D.books[book] : null;
  const living = !!b;
  const ph = b ? `“${b.phrase}”` : '';
  const lane = (i) => (b && P ? b.lanes[i].map(paper).filter(Boolean) : []);
  const Table = ({ id, left, spec, laneIdx, laneTitle, laneRule, none }) => {
    const tiers = Math.ceil(spec.items.length / spec.per), tierH = spec.h + 12;
    const items = lane(laneIdx);
    return (
      <section className="table" id={id} style={{ left }} aria-label={living ? laneTitle : spec.title}>
        {Array.from({ length: tiers }, (_, k) => tiers - 1 - k).map((t) => (
          <div key={'t' + t}>
            {t ? <div className="riser shop" style={{ height: t * tierH - 4, left: t * 6 + 2, right: t * 6 + 2 }} /> : null}
            <div className="tier shop" style={{ bottom: t * tierH, gap: spec.per > 5 ? 8 : 14 }}>
              {spec.items.slice(t * spec.per, t * spec.per + spec.per).map((x, i) => <Cover key={x} D={D} id={x} w={spec.w} h={spec.h} i={i + t * 2} onPick={pick} />)}
            </div>
          </div>
        ))}
        <div className="sign shop" style={{ bottom: tiers * tierH + 22 }}><h2><Flap text={spec.title} size={17} /></h2><p>{spec.note}</p></div>
        <div className="lane">
          {living ? (P ? (
            <>
              <AnimatedContent key={book + laneIdx} trigger="mount" distance={22} reverse duration={0.34} stagger={0.045} className="pile" style={{ flexDirection: 'column' }}>
                {items.length ? items.map((p, n) => <Spine key={p.i} p={p} n={items.length - n} year onPaper={setPaperI} />)
                  : b.like.length ? <div className="likes">{b.like.slice(0, 6).map((x) => <Cover key={x} D={D} id={x} w={58} h={87} onPick={pick} />)}</div>
                  : <div className="empty">{none}</div>}
              </AnimatedContent>
              <div className="sign" style={{ bottom: (items.length ? items.length * 62 : b.like.length ? 212 : 92) + 26 }}>{items.length || !b.like.length
                ? <><h2><Flap text={laneTitle + (items.length ? ' · ' + items.length : '')} size={17} /></h2><p>{laneRule}</p></>
                : <><h2><Flap text={'Also on these shelves · ' + b.like.length} size={17} /></h2><p>No {laneTitle.toLowerCase()} on {ph} passed the relevance rule, so this table holds other books the librarian filed under {ph}.</p></>}</div>
            </>
          ) : <div className="pile"><div className="empty">Fetching the research…</div></div>) : null}
        </div>
      </section>
    );
  };
  const Bay = ({ id, tf, spec, laneIdx }) => {
    const items = lane(laneIdx);
    const head = (t, n, r) => <div className="bhead"><h2><Flap text={t + (n ? ' · ' + n : '')} size={24} /></h2><p>{r}</p></div>;
    let laneBody = null;
    if (living && P) {
      if (laneIdx === 0) laneBody = <>{head('History of the idea', items.length, <>Most-cited works on {ph}, oldest first, two per decade at most. Cited means attention.</>)}
        <AnimatedContent key={book + 'h'} trigger="mount" distance={22} reverse duration={0.34} stagger={0.04} className="rows-in" style={{ display: 'contents' }}>
          {items.map((p, n) => <div className="lrow" key={p.i}><h3 className="yr">{p.year}</h3><div className="stack"><Spine p={p} n={n} onPaper={setPaperI} /></div></div>)}
        </AnimatedContent>
        {!items.length ? <div className="empty">No cited works found on {ph}.</div> : null}</>;
      else {
        const groups = []; const byF = {};
        items.forEach((p) => { const f = p.field || 'Unfiled'; if (!byF[f]) { byF[f] = []; groups.push(f); } byF[f].push(p); });
        let n = 0;
        laneBody = <>{head('Other fields', items.length, <>Works on {ph} filed outside its main field, two per field.</>)}
          {groups.map((f) => <div className="lrow two" key={f}><h3>{f}</h3><div className="stack">{byF[f].map((p) => <Spine key={p.i} p={p} n={n++} year onPaper={setPaperI} />)}</div></div>)}
          {!items.length ? <div className="empty">No works on {ph} outside its main field.</div> : null}</>;
      }
    }
    return (
      <section className="bay" id={id} style={{ transform: tf }} aria-label={living ? (laneIdx === 0 ? 'History of the idea' : 'Other fields') : spec.title}>
        <div className="rows shop">
          <div className="bhead"><h2><Flap text={spec.title} size={24} /></h2><p>{spec.note}</p></div>
          {spec.rows.map((r) => { const it = r.items.slice(0, 8); return (
            <div className="row" key={r.id}><h3>{r.title}</h3>{it.map((x) => <Cover key={x} D={D} id={x} w={66} h={99} onPick={pick} />)}</div>
          ); })}
        </div>
        <div className="rows lane">{laneBody}</div>
      </section>
    );
  };

  /* ---------- upstairs ---------- */
  const cited = (p) => 'cited ' + p.cites.toLocaleString('en') + '×';
  const PP = ({ p, cls = '', extra = '' }) => {
    if (!p) return null;
    const meta = [p.author, p.venue, p.year, gradeWord(p), extra].filter(Boolean).join(' · ');
    const inner = <>{p.title}<small>{meta}</small></>;
    return p.url ? <a className={'pp g' + p.g + ' ' + cls} href={p.url} target="_blank" rel="noopener">{inner}</a> : <div className={'pp g' + p.g + ' ' + cls}>{inner}</div>;
  };
  const openBody = (key) => {
    if (!P) return <p className="meta">Fetching the research…</p>;
    const [k, w] = key.split(':');
    if (k === 'q') {
      const q = D.questions[+w]; const all = [...new Set([...q.lm, ...q.rc, ...q.rv])]; const c = [0, 0, 0, 0, 0];
      all.forEach((i) => { const p = paper(i); if (p) c[p.g]++; });
      const sum = [4, 3, 2, 1, 0].filter((g) => c[g]).map((g) => c[g] + ' ' + (c[g] > 1 ? ['retracted', 'preprints', 'single studies', 'reviews', 'meta-analyses'][g] : GSHORT[g])).join(', ');
      const sec = (t, note, idsx, ex) => (idsx.length ? <><h4>{t} <span>{note}</span></h4>{idsx.map((i) => { const p = paper(i); return <PP key={t + i} p={p} extra={ex && p ? cited(p) : ''} />; })}</> : null);
      return <>
        <p className="meta">{q.n}. From Wikipedia’s <Ext href={q.src}>list of unsolved problems</Ext>. <span className="count"><CountUp to={q.c} separator="," duration={0.9} trigger="load" /></span> works in the last 12 months (OpenAlex count).</p>
        <p className="meta">On this shelf: {sum || 'nothing found'}. The coloured edge is the evidence grade, {D.rules.grade}.</p>
        {sec('Reviews', '', q.rv)}{sec('Most cited', 'attention, not importance', q.lm, true)}{sec('Recent', 'last 2 years, most relevant first', q.rc)}
      </>;
    }
    if (k === 'd') return <><p className="meta">A debate here is a work that at least 2 reply, comment or rebuttal-titled works in this field cited in the last 3 years.</p>
      {D.debates[w].map((d) => <div className="deb" key={d.t}><PP p={paper(d.t)} extra={d.n + ' replies'} />{d.r.map((i) => <PP key={i} p={paper(i)} cls="re" />)}</div>)}</>;
    if (k === 'x') return <><p className="meta">Works from the last 18 months whose topics span at least 2 domains, most cited first. Cited means attention.</p>
      {D.cross[w].map((i) => { const p = paper(i); return p ? <PP key={i} p={p} extra={p.domains.join(' + ') + ' · ' + cited(p)} /> : null; })}</>;
    if (k === 't') { const br = D.tree.branches[+w]; return <>{br.leaves.map((lf) => <div key={lf.name}><h4>{lf.name}</h4>
      {lf.books.length ? <div className="leafbooks">{lf.books.map((x) => <a key={x.ol} href={x.ol} target="_blank" rel="noopener" title={x.t + (x.a?.[0] ? ' by ' + x.a[0] : '')}>{x.img ? <img src={x.img} alt={x.t} loading="lazy" /> : null}</a>)}</div> : null}
      {lf.papers.map((i) => { const p = paper(i); return <PP key={i} p={p} extra={p ? cited(p) : ''} />; })}</div>)}</>; }
    return null;
  };
  /* ---------- the lectern (desk) ---------- */
  let desk;
  const P1 = paperI != null ? paper(paperI) : null;
  if (floor === 'up') {
    desk = <div className="card"><p className="voice">What nobody has settled yet.</p><p className="fine">{D.questions.length} open questions, reworded from Wikipedia’s lists of unsolved problems (CC BY-SA 4.0). Papers from OpenAlex. A question being here does not mean the papers settle it.</p></div>;
  } else if (!b) {
    desk = shop ? (
      <div className="card"><p className="voice">Harry Hartog, {D.shop.branch.name}.</p>
        <p className="shopnote"><b>A real Sydney bookshop, arranged here by TDA.</b> Its weekly Top 50 and {hhShelves.length} booksellers’ own shelves, from <Ext href={D.shop.site}>the shop’s site</Ext> on {fmtDate(D.shop.checkedAt)}, with its prices and buy links. No tour of the shop exists, so this is not its in-store display. <Ext href={D.shop.branch.page}>{D.shop.branch.address}</Ext>.</p></div>
    ) : (
      <div className="card"><p className="voice">Pick up a book. The room re-shelves.</p>
        <p className="fine"><span className="count"><CountUp to={floorBooks.length} duration={1} trigger="load" /></span> books on the floor today{newSince ? <span className="newsince">, {newSince} new since your last visit</span> : null}. Covers and reading activity from Open Library; the front table is a dated snapshot, {fmtDate(D.frontChecked)}.
          {resume ? <> <button type="button" className="resume" onClick={() => { setShop(!!resume.shop); pick(resume.book); setResume(null); }} style={{ textDecoration: 'underline', textUnderlineOffset: 3 }}>Back to {D.books[resume.book].t}</button></> : null}</p></div>
    );
  } else {
    const by = [b.a.join(', '), b.y, (b.pub || [])[0]].filter(Boolean).join(' · ');
    desk = <>
      {b.img ? <img className="held" src={b.img} alt={b.t + ', on the lectern'} /> : <div className="held cover text" style={{ width: 96, '--cw': '96px' }}><b>{b.t}</b><i>{b.a[0]}</i></div>}
      {P1 ? (
        <div className={'slip g' + P1.g}><div><h1>{P1.title}</h1><p>{[P1.author, P1.venue, P1.year].filter(Boolean).join(' · ')}. Grade {P1.g} of 4, {gradeWord(P1)}: {D.rules.grade}. Cited {P1.cites.toLocaleString('en')} times, which is attention, not importance.</p></div>
          <div className="acts">{P1.url ? <Ext href={P1.url}>Open the paper</Ext> : null}<button type="button" onClick={() => setPaperI(null)}>Close</button></div></div>
      ) : (
        <div className="card"><h1>{b.t}</h1><p className="by">{by}{b.shop?.price ? ` · $${b.shop.price.toFixed(2)} at Harry Hartog` : ''}</p>
          <p className="why">Re-shelved around “{b.phrase}”: {b.frm}.{b.ev.length ? ' Front table on the strength of ' + b.ev.join('; ') + '.' : ''}</p>
          <div className="acts"><button type="button" onClick={() => pick(null)}>Put it back</button>
            {b.shop?.url ? <Ext className="buy" href={b.shop.url}>Buy or reserve at Harry Hartog</Ext> : null}
            <Ext href={b.wc}>Find in a library</Ext>
            {b.ol ? <span className="wide"><Ext href={b.ol}>Open Library</Ext></span> : null}
            {!b.shop && b.links[0] ? <span className="wide"><Ext href={b.links[0][1]}>{b.links[0][0]}</Ext></span> : null}</div></div>
      )}
      <div className="key"><b>Binding shows the evidence grade</b>{D.rules.grade}<br /><span className="g1"><i /></span>preprint<br /><span className="g2"><i /></span>single peer-reviewed study<br /><span className="g3"><i /></span>review<br /><span className="g4"><i /></span>systematic review / meta-analysis</div>
    </>;
  }

  const listRef = useRef(null); useLenis(listRef, list);
  const wingsAndTree = [...D.wings, ...(D.tree ? [{ id: 'tree', name: D.tree.q, tree: true }] : [])];

  return (
    <>
      <main id="stage" ref={stage} className={floor === 'up' ? 'up' : ''} aria-label="The bookshop"
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onClickCapture={onClickCapture} onFocus={onFocus}>
        <div id="world" ref={world} className={living ? 'living' : ''}>
          <img className="plate" src="img/hall.jpg" alt="A long bookshop hall at dusk: display tables under brass lamps, bookcases along both walls, a gallery above, arched windows at the far end." draggable="false" />
          {Bay({ id: 'bayL', tf: BAY_L, spec: floorPlan.bayL, laneIdx: 0 })}
          {Bay({ id: 'bayR', tf: BAY_R, spec: floorPlan.bayR, laneIdx: 3 })}
          {Table({ id: 'tabL', left: 878, spec: floorPlan.tabL, laneIdx: 2, laneTitle: 'Latest research', laneRule: <>On {ph}, last 12 months, most relevant first.</>, none: <>Nothing on {ph} in the last 12 months.</> })}
          {Table({ id: 'tabR', left: 1785, spec: floorPlan.tabR, laneIdx: 1, laneTitle: 'Evidence', laneRule: 'Reviews and meta-analyses among the 80 most relevant works, strongest grade first. Binding shows the grade, a metadata rule.', none: <>No reviews or meta-analyses among the 80 most relevant works on {ph}.</> })}
          <section id="win" aria-label="The window">
            <div className="sign">
              <button type="button" aria-expanded={win} onClick={() => setWin(!win)}><h2>The Living World</h2><p>{D.venues.length} libraries you can walk through online</p></button>
              {win ? <><ul>{D.venues.map((v) => <li key={v.u}><a href={v.u} target="_blank" rel="noopener">{v.n}<small>{v.where}. {v.x}</small></a></li>)}</ul><p className="rule">Each link is the library’s own official tour, checked {fmtDate(D.frontChecked)}. <a href="v2/#/world">See them on the globe</a></p></> : null}
            </div>
          </section>
          <section id="wing" aria-label="Research Wing">{floor === 'up' ? wingsAndTree.map((w, n) => <Banner key={w.id} w={w} n={n} l={L.current} D={D} open={open} setOpen={setOpen} openBody={openBody} />) : null}</section>
        </div>
      </main>
      <header id="mark">TDA Virtual Library</header>
      <div id="top">
        <button type="button" onClick={() => setList(true)}><span className="long">All shelves</span><span className="short">Shelves</span></button>
        {D.shop ? <button type="button" className="shopbtn" aria-pressed={shop} onClick={() => { setShop(!shop); pick(null); setFloor('ground'); }}><span className="long">{shop ? 'Leave Harry Hartog' : 'Harry Hartog, Sydney'}</span><span className="short">{shop ? 'Leave shop' : 'Harry Hartog'}</span></button> : null}
        <button type="button" onClick={() => setFloor(floor === 'up' ? 'ground' : 'up')}><span className="long">{floor === 'up' ? 'Downstairs: the shop' : 'Upstairs: open questions'}</span><span className="short">{floor === 'up' ? 'Downstairs' : 'Upstairs'}</span></button>
      </div>
      <nav id="steps" aria-label="Move through the room">
        {prev ? <button id="prev" type="button" onClick={() => moveTo(prev.x)}>‹ {prev.name}</button> : null}
        {next ? <button id="next" type="button" onClick={() => moveTo(next.x)}>{next.name} ›</button> : null}
      </nav>
      <footer id="desk" aria-live="polite"><div className="desk-in">{desk}</div></footer>
      {list ? (
        <div id="list" role="dialog" aria-label="Every shelf as a list">
          <header><h2>Every shelf, as a list ({Object.keys(D.books).length} books)</h2><button type="button" onClick={() => setList(false)} autoFocus>Back to the room</button></header>
          <div className="scroller" ref={listRef}><div>
            {D.shelves.map((s) => <section key={s.id}><h3>{s.title}<small>{s.venue ? 'Harry Hartog' : s.note?.split('.')[0]}</small></h3>
              <ol>{s.items.map((x) => { const bb = D.books[x]; return <li key={s.id + x}><button type="button" onClick={() => { if (s.venue && !shop) setShop(true); if (!s.venue && shop) setShop(false); pick(x); }}>{bb.t}<small>{[bb.a[0], bb.y, bb.shop?.price ? '$' + bb.shop.price.toFixed(2) : null].filter(Boolean).join(' · ')}</small></button></li>; })}</ol></section>)}
          </div></div>
        </div>
      ) : null}
    </>
  );
}
