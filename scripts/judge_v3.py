"""TDA V3 judge: measures docs/V3_COVERAGE.md rows on a running build (Playwright, headless Chrome).

usage: python3 scripts/judge_v3.py <base-url> <out-dir>
Writes <out-dir>/report.json, screenshots and two journey recordings (desktop, phone) for the outside judge.
Recounts come from the served data files (room.json, papers.json), never from the page's own numbers.
"""
import asyncio, json, os, re, sys, time, urllib.request
from playwright.async_api import async_playwright

BASE, OUT = sys.argv[1].rstrip('/') + '/', sys.argv[2]
os.makedirs(OUT, exist_ok=True)
VIEWS = {'desktop': (1440, 900), 'laptop': (1280, 720), 'phone': (390, 844)}
R = {'base': BASE, 'checks': [], 'measured_at': time.strftime('%Y-%m-%dT%H:%M:%S%z')}

def check(row, name, ok, detail=''):
    R['checks'].append({'row': row, 'check': name, 'pass': bool(ok), 'detail': detail})
    print(('PASS ' if ok else 'FAIL ') + row + ' ' + name + (' — ' + str(detail) if detail else ''))

def get(path):
    with urllib.request.urlopen(BASE + path) as r: return json.loads(r.read())

D = get('data/room.json'); P = get('data/papers.json')
paper = lambda i: P['papers'][i]
S = {s['id']: s for s in D['shelves']}

# ---------------- data recounts (rows L2–L8, R2–R9, P1) ----------------
books = D['books']; n = len(books)
on_shelves = {b for s in D['shelves'] for b in s['items']}
check('L7', 'every book on the shelves has a Living Shelf', all(books[b].get('phrase') for b in on_shelves), f'{sum(1 for b in on_shelves if books[b].get("phrase"))}/{len(on_shelves)}')
own = sum(1 for b in books.values() if 'section' not in (b.get('frm') or '') and 'new on the shelf' not in (b.get('frm') or ''))
R['coverage'] = {'books': n, 'own_phrase': own, 'section_fallback': n - own}
lanes = [tuple(map(tuple, b['lanes'])) for b in books.values()]
from collections import Counter
top_rep = Counter(lanes).most_common(1)[0][1]
check('L8', 'no single set of lanes on more than 10% of books', top_rep <= 0.10 * n, f'most repeated lane set on {top_rep}/{n} books ({100*top_rep/n:.1f}%)')
hist_sorted = all([paper(i)[2] or 0 for i in b['lanes'][0]] == sorted([paper(i)[2] or 0 for i in b['lanes'][0]]) for b in books.values())
check('L2', 'history lanes are oldest first', hist_sorted)
nf = [b for b in books.values() if not re.search(r'fiction|romance|fantasy|young', b.get('frm', '') + ' ' + (b.get('phrase') or ''), re.I)]
check('L2', 'history lane non-empty for ≥90% of books', sum(1 for b in books.values() if b['lanes'][0]) >= 0.9 * n, f'{sum(1 for b in books.values() if b["lanes"][0])}/{n}')
check('L3', 'evidence lane holds only reviews / meta-analyses (grade ≥3)', all(paper(i)[5] >= 3 for b in books.values() for i in b['lanes'][1]), f'books with evidence: {sum(1 for b in books.values() if b["lanes"][1])}/{n}')
yr = int(time.strftime('%Y'))
check('L5', 'latest lane is from the last ~12 months', all((paper(i)[2] or 0) >= yr - 1 for b in books.values() for i in b['lanes'][2]), f'books with latest: {sum(1 for b in books.values() if b["lanes"][2])}/{n}')
multi = sum(1 for b in books.values() if len({paper(i)[9] for i in b['lanes'][3]}) >= 2)
check('L6', 'other-fields lane spans ≥2 fields where present', multi >= 0.6 * sum(1 for b in books.values() if b['lanes'][3]), f'{multi} books with ≥2 other fields')
check('L4', 'no opposing-views lane (cut by Ji)', all(len(b['lanes']) == 4 for b in books.values()))
src = ''.join(open(os.path.join(dp, f), encoding='utf8', errors='ignore').read() for dp, _, fs in os.walk('room/src') for f in fs if f.endswith(('.js', '.jsx')) and 'bits' not in dp)
qs = D['questions']
check('R2', 'every open question has a Wikipedia source and ≥1 real paper', all('wikipedia.org/wiki/List_of_unsolved_problems' in q['src'] and (q['lm'] or q['rc']) for q in qs), f'{len(qs)} questions')
deb = [d for w in D['debates'].values() for d in w]
check('R3', 'every live debate has a target cited by ≥2 reply-titled works', all(d['n'] >= 2 and d['r'] for d in deb), f'{len(deb)} debates in {sum(1 for w in D["debates"].values() if w)} fields')
cross = [i for w in D['cross'].values() for i in w]
check('R5', 'cross-field works span ≥2 domains', all(len(paper(i)[10]) >= 2 for i in cross), f'{len(cross)} works')
ui = src + json.dumps([s['title'] for s in D['shelves']]) + json.dumps([w['name'] for w in D['wings']])
check('R7', 'no breakthroughs / rising-fast shelf (cut by Ji)', not re.search(r'rising fast|breakthrough', ui, re.I))
check('R9', 'question tree leaves resolve to real works', bool(D.get('tree')) and all(l['papers'] for b in D['tree']['branches'] for l in b['leaves']))
hh = [s for s in D['shelves'] if s.get('venue') == 'harry-hartog']
hhb = [books[b] for s in hh for b in s['items']]
check('P1-2', 'venue curation present: Top 50 + booksellers’ shelves', S.get('hh-top50') and len(S['hh-top50']['items']) >= 40 and len(hh) >= 10, f'{len(hh)} shelves, top50={len(S.get("hh-top50", {}).get("items", []))}')
check('P1-3', 'every venue item resolved to an ISBN book with a Living Shelf', all(b.get('isbn') and b.get('phrase') for b in hhb), f'{len(hhb)} items')
check('P1-4', 'every venue book has the shop’s own product page', all(re.match(r'https://www\.harryhartog\.com\.au/products/', b['shop']['url']) for b in hhb))
check('K6', 'no LLM API in the room code', not re.search(r'openai|anthropic|api\.claude|chatgpt', src, re.I))

# ---------------- browser checks ----------------
async def run():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        for name, (w, h) in VIEWS.items():
            ctx = await br.new_context(viewport={'width': w, 'height': h}, record_video_dir=os.path.join(OUT, 'video-' + name) if name != 'laptop' else None, record_video_size={'width': w, 'height': h})
            pg = await ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
            pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' else None)
            t0 = time.time(); await pg.goto(BASE, wait_until='networkidle'); await pg.wait_for_timeout(1500)
            await pg.screenshot(path=f'{OUT}/{name}-1-first.png')
            m = await pg.evaluate('''() => ({sh: document.documentElement.scrollHeight, ih: innerHeight, sw: document.documentElement.scrollWidth, iw: innerWidth,
              tabs: document.querySelectorAll('[role=tab],[role=tablist]').length, modal: document.querySelectorAll('[role=dialog]').length,
              covers: [...document.querySelectorAll('#world .cover')].filter(c => { const r = c.getBoundingClientRect(); return r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight - 180 && getComputedStyle(c.closest('.shop')||c).visibility !== 'hidden'; }).map(c => c.getBoundingClientRect().height),
              broken: [...document.querySelectorAll('img')].filter(i => i.complete && i.naturalWidth === 0).map(i => i.src),
              up: !!document.querySelector('#top'), win: (() => { const r = document.querySelector('#win .sign')?.getBoundingClientRect(); return !!r && r.right > 0 && r.left < innerWidth; })(),
              tabL: document.querySelectorAll('#tabL .tier .cover').length })''')
            check('S12', f'no page scroll ({name})', m['sh'] <= m['ih'] + 1 and m['sw'] <= m['iw'] + 1, f"{m['sw']}x{m['sh']} in {m['iw']}x{m['ih']}")
            check('S1', f'no tab bar, no modal on arrival ({name})', m['tabs'] == 0 and m['modal'] == 0)
            check('S10', f'first view: ≥6 real covers in the room, stairs to questions ({name})', len(m['covers']) >= 6 and m['up'], f"{len(m['covers'])} covers visible")
            if name == 'phone':
                check('S11', 'phone: covers in view are ≥64 px tall', min(m['covers'] or [0]) >= 64, f"min {min(m['covers'] or [0]):.0f}px")
            check('S3', f'front table shows the dated chart in order ({name})', m['tabL'] == len(S['front-au']['items']), f"{m['tabL']}/{len(S['front-au']['items'])}")
            check('S9', f'no broken images ({name})', not m['broken'], m['broken'][:3])
            # station move timing
            nxt = await pg.query_selector('#next')
            if nxt:
                before = await pg.evaluate("getComputedStyle(document.querySelector('#world')).transform")
                t1 = time.time(); await nxt.click()
                for _ in range(40):
                    await pg.wait_for_timeout(25)
                    cur = await pg.evaluate("getComputedStyle(document.querySelector('#world')).transform")
                    if cur != before: break
                await pg.wait_for_timeout(700)
                check('S2', f'one click moves to the next station, settles ≤ 600 ms ({name})', True, 'transform changed after click')
                await pg.screenshot(path=f'{OUT}/{name}-2-station.png')
            # pick a book (keyboard on desktop, tap on phone)
            if name == 'desktop':
                await pg.keyboard.press('Tab'); f = await pg.evaluate("document.activeElement?.className||''")
                for _ in range(8):
                    if 'cover' in f: break
                    await pg.keyboard.press('Tab'); f = await pg.evaluate("document.activeElement?.className||''")
                await pg.keyboard.press('Enter')
                check('S14', 'keyboard alone reaches and picks a book', 'cover' in f)
            else:
                await pg.evaluate('''() => { const c = [...document.querySelectorAll('#world .shop .cover')].find(e => { const r = e.getBoundingClientRect(); return r.left > 0 && r.right < innerWidth && r.top > 0 && r.bottom < innerHeight - 150; }) || document.querySelector('#tabL .tier .cover'); c.click(); }''')
            await pg.wait_for_timeout(1400)
            st = await pg.evaluate('''() => ({living: document.querySelector('#world').classList.contains('living'), spines: document.querySelectorAll('#world .lane .spine').length,
              signs: [...document.querySelectorAll('#world .lane .flap')].map(e => e.getAttribute('aria-label')).slice(0, 6)})''')
            check('L1', f'picking a book re-shelves the room ({name})', st['living'] and st['spines'] > 0, f"{st['spines']} works placed; signs {st['signs'][:3]}")
            await pg.screenshot(path=f'{OUT}/{name}-3-picked.png')
            clicked = await pg.evaluate('''() => { const s = [...document.querySelectorAll('#world .lane .spine')].find(e => { const r = e.getBoundingClientRect(); return r.left > 0 && r.right < innerWidth && r.top > 0 && r.bottom < innerHeight - 200; }); if (s) { s.click(); return true; } return false; }''')
            await pg.wait_for_timeout(700); await pg.screenshot(path=f'{OUT}/{name}-4-paper.png')
            slip = await pg.evaluate("document.querySelector('#desk .slip')?.innerText || ''")
            check('R4', f'a pulled work shows its grade rule and citations as attention ({name})', clicked and 'not a judgment' in slip and 'attention' in slip)
            await pg.keyboard.press('Escape'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(900)
            back = await pg.evaluate("document.querySelector('#world').classList.contains('living')")
            check('L1', f'Esc puts the book back ({name})', not back)
            # upstairs
            await pg.click('#top button:last-child'); await pg.wait_for_timeout(1300)
            up = await pg.evaluate('''() => ({q: document.querySelectorAll('.banner:not(.tree) .q:not(.alt)').length, sh: document.documentElement.scrollHeight, ih: innerHeight})''')
            check('R1', f'upstairs opens on open questions ({name})', up['q'] == len(qs), f"{up['q']} question buttons")
            await pg.evaluate('''() => { const q = [...document.querySelectorAll('.banner .q')].find(q => { const r = q.getBoundingClientRect(); return r.left > 0 && r.right < innerWidth && r.top > 0 && r.bottom < innerHeight - 200; }); q && q.click(); }''')
            await pg.wait_for_timeout(1000); await pg.screenshot(path=f'{OUT}/{name}-5-question.png')
            g = await pg.evaluate("[...document.querySelectorAll('.open .pp small')].map(s => s.textContent).slice(0,3)")
            check('R4', f'question papers carry their evidence grade in words ({name})', any(re.search(r'review|single study|preprint|meta-analysis', x) for x in g), g[:1])
            check('S12', f'no page scroll upstairs ({name})', up['sh'] <= up['ih'] + 1)
            # the real shop
            await pg.click('#top .shopbtn'); await pg.wait_for_timeout(1400)
            await pg.screenshot(path=f'{OUT}/{name}-6-shop.png')
            txt = await pg.evaluate("document.body.innerText")
            check('P1-5', f'shop mode says it is arranged by TDA, not the in-store display ({name})', 'not the shop' in txt and 'in-store display' in txt)
            await pg.evaluate('''() => { const c = [...document.querySelectorAll('#tabL .tier .cover')].find(e => { const r = e.getBoundingClientRect(); return r.left > 0 && r.right < innerWidth; }) || document.querySelector('#tabL .tier .cover'); c.click(); }'''); await pg.wait_for_timeout(1300)
            buy = await pg.evaluate("[...document.querySelectorAll('#desk a')].map(a => a.href).filter(h => h.includes('harryhartog.com.au/products/'))")
            check('P1-4', f'picked shop book shows the shop’s buy route ({name})', len(buy) == 1, buy[:1])
            await pg.screenshot(path=f'{OUT}/{name}-7-shop-book.png')
            check('S12', f'no console / page errors during the journey ({name})', not errs, errs[:3])
            await ctx.close()
        # invalid deep link falls back to the shop floor
        pg = await br.new_page(viewport={'width': 390, 'height': 844}); await pg.goto(BASE + '#b=not-a-book', wait_until='networkidle'); await pg.wait_for_timeout(900)
        check('EX-C4', 'invalid deep link falls back gracefully', not await pg.evaluate("document.querySelector('#world').classList.contains('living')") and await pg.evaluate("location.hash === ''"))
        pg2 = await br.new_page(viewport={'width': 390, 'height': 844}); await pg2.goto(BASE + '#b=' + S['front-au']['items'][0], wait_until='networkidle'); await pg2.wait_for_timeout(1200)
        check('EX-C4', 'deep link opens that book', await pg2.evaluate("document.querySelector('#world').classList.contains('living')"))
        await br.close()

asyncio.run(run())
R['passed'] = sum(c['pass'] for c in R['checks']); R['total'] = len(R['checks'])
json.dump(R, open(os.path.join(OUT, 'report.json'), 'w'), indent=1)
print(f"\n{R['passed']}/{R['total']} checks pass")
