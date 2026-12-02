import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const require = createRequire(import.meta.url);
const runtimeModules = process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES;
const { chromium } = require(runtimeModules ? resolve(runtimeModules, 'playwright') : 'playwright');
const browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}), args: ['--no-sandbox'] });
const errors = [];
try {
  for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }]) {
    const page = await browser.newPage({ viewport });
    page.on('pageerror', e => errors.push(`${viewport.width}: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error') errors.push(`${viewport.width}: ${m.text()}`); });
    const response = await page.goto(process.env.TDA_URL || 'http://127.0.0.1:8000', { waitUntil: 'networkidle' });
    assert.ok(response?.ok(), `page responds at ${viewport.width}px`);
    await page.waitForFunction(() => document.querySelector('#book-total')?.textContent !== '—' && document.querySelector('#paper-total')?.textContent !== '—' && document.querySelector('#tour-total')?.textContent !== '—');
    if (await page.locator('#analytics-consent').evaluate(d => d.open)) await page.locator('#reject-analytics').click();
    assert.equal(await page.locator('#book-total').textContent(), '19');
    assert.equal(await page.locator('#paper-total').textContent(), '41');
    assert.equal(await page.locator('#tour-total').textContent(), '7');
    assert.ok(!(await page.locator('#region option').allTextContents()).includes('total'));
    assert.ok(await page.locator('#earth-canvas').evaluate(c => c.width > 0));
    await page.locator('.book-title-button').first().click();
    assert.ok(page.url().includes('/book/the-german-ward'));
    assert.ok(await page.locator('#book-detail').isVisible());
    await page.goBack();
    await page.locator('.book-card .card-actions button').first().click();
    assert.equal(await page.locator('#saved-count').textContent(), '1');
    await page.locator('#share-shelf').click();
    assert.ok(await page.locator('#personal-status').count());
    await page.locator('#tour-search').fill('Qatar');
    assert.equal(await page.locator('#venue-result-count').textContent(), '1');
    await page.locator('.venue-row').first().click();
    assert.ok(page.url().includes('/place/qatar-national-library'));
    assert.equal(await page.locator('#atlas-view-toggle').isVisible(), viewport.width < 650);
    if (viewport.width < 650) {
      await page.locator('#atlas-view-toggle').click();
      assert.equal(await page.locator('.globe-panel').isVisible(), false);
      assert.equal(await page.locator('.venue-panel').isVisible(), true);
    }
    await page.screenshot({ path: `/tmp/tda-${viewport.width}.png`, fullPage: true });
    await page.close();
  }
  assert.deepEqual(errors, [], 'no browser console or page errors');
  console.log('E2E passed at 1440px and 390px: data coverage, globe canvas, local save/share path, tour filtering, no console errors. Screenshots: /tmp/tda-1440.png, /tmp/tda-390.png');
} finally { await browser.close(); }
