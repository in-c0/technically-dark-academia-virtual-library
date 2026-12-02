# Outside judge for TDA v2 (headless Chromium via Playwright).
# Usage: python3 scripts/judge.py http://localhost:8811/   → prints PASS/FAIL per check, exit 1 on any FAIL.
import sys, json, asyncio
from playwright.async_api import async_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8811/"
VPS = [("1440x900", 1440, 900), ("1280x720", 1280, 720), ("390x844", 390, 844)]
results = []
def check(name, ok, detail=""):
    results.append((name, bool(ok), detail)); print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""))

async def run():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        snap = None
        for tag, w, h in VPS:
            ctx = await b.new_context(viewport={"width": w, "height": h}, is_mobile=w < 500, has_touch=w < 500)
            pg = await ctx.new_page(); errs = []
            pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
            pg.on("pageerror", lambda e: errs.append(str(e)))
            await pg.goto(URL, wait_until="networkidle"); await pg.wait_for_timeout(3500)
            snap = snap or await pg.evaluate("window.__TDA.S")
            noscroll = "document.documentElement.scrollHeight <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth + 1"
            check(f"[{tag}] arrival: no page scroll", await pg.evaluate(noscroll))
            check(f"[{tag}] arrival: 3D row or fallback shows real covers", await pg.evaluate("!document.querySelector('#row').hidden || document.querySelectorAll('#rowFallback button').length>0"))
            await pg.click("#enter"); await pg.wait_for_timeout(1800)
            check(f"[{tag}] hall: no page scroll", await pg.evaluate(noscroll))
            # recount: rail counts equal snapshot shelf sizes
            rail = await pg.evaluate("[...document.querySelectorAll('#rail [data-shelf]')].map(b=>[b.dataset.shelf, +(b.querySelector('small')?.textContent||-1)])")
            bad = [r for r in rail if r[1] != len(next(s for s in snap["shelves"] if s["id"] == r[0])["items"])]
            check(f"[{tag}] hall: every rail count equals an independent recount", rail and not bad, json.dumps(bad[:3]))
            first = await pg.evaluate("[...document.querySelectorAll('#sh-trending-daily .book')].length")
            check(f"[{tag}] hall: books visible without a search (today's shelf has cards)", first >= 10, str(first))
            await pg.evaluate("document.querySelector('#stage').scrollTo(0,0)"); await pg.wait_for_timeout(300)
            await pg.evaluate("document.querySelectorAll('#sh-trending-daily img').forEach(i=>i.loading='eager')"); await pg.wait_for_timeout(2500)
            imgs = await pg.evaluate("[...document.querySelectorAll('#sh-trending-daily img')].slice(0,12).map(i=>[i.src,i.complete&&i.naturalWidth>10])")
            check(f"[{tag}] hall: covers load (first 12 of today's shelf)", imgs and all(x[1] for x in imgs), str(sum(1 for x in imgs if not x[1])) + " missing")
            # Living shelf
            await pg.click("#sh-trending-daily .book"); await pg.wait_for_timeout(2500)
            lanes = await pg.evaluate("[...document.querySelectorAll('#sheet .lane h3')].map(x=>x.textContent)")
            paths = await pg.evaluate("[...document.querySelectorAll('#sheet .paths a')].map(a=>a.href)")
            check(f"[{tag}] living shelf: lanes render", len(lanes) >= 2, ",".join(lanes))
            check(f"[{tag}] living shelf: WorldCat + Open Library access paths", any("worldcat" in x for x in paths) and any("openlibrary.org" in x or "archive.org" in x for x in paths))
            await pg.click("#sheet .lane .book"); await pg.wait_for_timeout(1500)
            check(f"[{tag}] living shelf: hop to related book + back button", await pg.evaluate("!!document.querySelector('#ovback')"))
            await pg.keyboard.press("Escape"); await pg.wait_for_timeout(400)
            check(f"[{tag}] living shelf: Escape closes and keeps the shelf", await pg.evaluate("document.querySelector('#ov').hidden && location.hash.startsWith('#/hall')"))
            # research
            await pg.evaluate("location.hash='#/research/physics'"); await pg.wait_for_timeout(1200)
            cards = await pg.evaluate("[...document.querySelectorAll('.paper')].map(c=>c.querySelectorAll('.badge').length)")
            check(f"[{tag}] research: cards carry status + OA + citation badges", cards and min(cards) >= 3, f"{len(cards)} cards")
            check(f"[{tag}] research: 'importance' never claimed for citations", await pg.evaluate("!/most important|importance score|top papers by importance/i.test(document.body.innerText.replace(/not importance|not correctness or importance|not a judgment/gi,''))"))
            check(f"[{tag}] research: no page scroll", await pg.evaluate(noscroll))
            await pg.click(".paper"); await pg.wait_for_timeout(1500)
            check(f"[{tag}] paper: DOI/source link present", await pg.evaluate("[...document.querySelectorAll('#sheet .paths a')].some(a=>/doi.org|openalex/.test(a.href))"))
            await pg.keyboard.press("Escape")
            # world
            await pg.evaluate("location.hash='#/world'"); await pg.wait_for_timeout(4500)
            wl = await pg.evaluate("window.__TDA_WORLD ? [window.__TDA_WORLD.markers(), document.querySelectorAll('#venues [data-v]').length, window.__TDA_WORLD.visible().every(v=>v.visit_status==='verified_available')] : null")
            check(f"[{tag}] world: pins == list == count, default shows only checked official tours", wl and wl[0] == wl[1] and wl[0] > 0 and wl[2], json.dumps(wl))
            await pg.click("#venues [data-v]"); await pg.wait_for_timeout(600)
            check(f"[{tag}] world: selected venue shows its official visit link", await pg.evaluate("[...document.querySelectorAll('#venues .venue.on a')].some(a=>a.textContent.includes('Visit'))"))
            await pg.evaluate("location.hash='#/hall'"); await pg.wait_for_timeout(500); await pg.evaluate("location.hash='#/world'"); await pg.wait_for_timeout(2500)
            check(f"[{tag}] world: return restores the selected venue", await pg.evaluate("!!document.querySelector('#venues .venue.on')"))
            # deep links
            await pg.evaluate("location.hash='#/book/DOES-NOT-EXIST'"); await pg.wait_for_timeout(1200)
            check(f"[{tag}] bad deep link: honest message", await pg.evaluate("document.querySelector('#ovTitle')?.textContent.includes('not on today')"))
            check(f"[{tag}] zero console errors", not errs, "; ".join(errs[:3]))
            await ctx.close()
        await b.close()
    # data-level checks (run once): Living Shelf lanes must be per-item, not one list pasted on every book
    import collections, urllib.request
    L = json.loads(urllib.request.urlopen(urllib.request.Request(URL + "data/living.json", headers={"User-Agent": "Mozilla/5.0 tda-judge"})).read())
    for kind in ("livingBooks", "livingPapers"):
        lv = L[kind]; n = len(lv)
        for lane in ("author", "related", "latest", "prior", "opposing"):
            c = collections.Counter(x for v in lv.values() for x in v.get(lane, []))
            worst = c.most_common(1)
            check(f"data: {kind}.{lane} is per item (no title on >10% of shelves)", not worst or n < 20 or worst[0][1] <= max(4, n * 0.10), f"{worst} of {n}")
    S = json.loads(urllib.request.urlopen(urllib.request.Request(URL + "data/snapshot.json", headers={"User-Agent": "Mozilla/5.0 tda-judge"})).read())
    titles = [sh["title"] for w in S["wings"] for sh in w["shelves"]]
    check("data: citation-ranked shelves say so in their title", all(("cited" in t) for t in titles if t.startswith(("Landmark", "Research frontiers"))), str(set(titles)))
    fails = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(fails)}/{len(results)} checks passed")
    sys.exit(1 if fails else 0)
asyncio.run(run())
