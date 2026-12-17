// Official screenshots for 별길 따라쓰기 (star-path tracing) → docs/screenshots/.
// Uses the local Chrome via playwright-core and real mouse / CDP touch events.
// Usage: bun scripts/shots-trace.mjs [baseUrl] [outDir]
import { chromium } from 'playwright-core';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const base = process.argv[2] || 'http://127.0.0.1:4173/game/index.html';
const outDir = process.argv[3] || join(here, '..', 'docs', 'screenshots');
mkdirSync(outDir, { recursive: true });
const candidates = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean);
const executablePath = candidates.find((p) => existsSync(p));
const browser = await chromium.launch({ executablePath, headless: true, args: ['--hide-scrollbars', '--force-color-profile=srgb'] });
const problems = [];

async function open(viewport, query, opts = {}) {
  const ctx = await browser.newContext({
    viewport,
    deviceScaleFactor: opts.dpr || 1,
    locale: opts.locale || 'ko-KR',
    hasTouch: !!opts.touch,
    isMobile: !!opts.touch,
  });
  const page = await ctx.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push('[console] ' + m.text());
  });
  page.on('pageerror', (e) => problems.push('[pageerror] ' + e.message));
  await page.goto(base + query, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__GA_READY__ === true, null, { timeout: 15000 });
  await page.evaluate(() => document.fonts && document.fonts.ready);
  await page.waitForTimeout(1100);
  return { ctx, page };
}
async function shot(page, name) {
  await page.screenshot({ path: join(outDir, name + '.png') });
  console.log('shot', name + '.png');
}
async function pts(page, si, N, from = 0, to = 1) {
  return page.evaluate(
    ({ si, N, from, to }) => {
      const S = window.__GA_TRACE__.state();
      const c = window.TRACE_RULES.helpers.strokeCache(S.ch)[si];
      const L = window.__TRACE_VIEW__.layout();
      const out = [];
      for (let k = 0; k <= N; k++) {
        const t = from + ((to - from) * k) / N;
        const s = c.samples[Math.round(t * c.N)];
        out.push({ x: L.ox + s.x * L.s, y: L.oy + s.y * L.s });
      }
      return out;
    },
    { si, N, from, to }
  );
}
async function mouseStroke(page, si, N = 16, holdFraction = null, shotName = null) {
  const all = await pts(page, si, N);
  await page.mouse.move(all[0].x, all[0].y);
  await page.mouse.down();
  const holdAt = holdFraction == null ? -1 : Math.max(1, Math.round((all.length - 1) * holdFraction));
  for (let k = 1; k < all.length; k++) {
    await page.mouse.move(all[k].x, all[k].y);
    if (k === holdAt) {
      await page.waitForTimeout(160);
      if (shotName) await shot(page, shotName);
    }
  }
  await page.mouse.up();
  await page.waitForTimeout(90);
}
async function touchStroke(cdp, list, holdIndex = -1) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: list[0].x, y: list[0].y, id: 1 }] });
  for (let k = 1; k < list.length; k++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: list[k].x, y: list[k].y, id: 1 }] });
    if (k === holdIndex) return;
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

// 1) Home (desktop + phone) with the new tracing card
{
  const { ctx, page } = await open({ width: 1440, height: 900 }, '?lang=ko');
  await shot(page, 'home-desktop');
  await ctx.close();
  const ph = await open({ width: 390, height: 844 }, '?lang=ko', { dpr: 2, touch: true });
  await shot(ph.page, 'home-phone');
  await ph.ctx.close();
}

// 2) Desktop: ㅎ — two strokes written, the round stroke half drawn; then the done card
{
  const { ctx, page } = await open({ width: 1440, height: 900 }, '?start=trace:cons-first:13&lang=ko');
  await page.waitForTimeout(400);
  await mouseStroke(page, 0, 10);
  await mouseStroke(page, 1, 16);
  await page.waitForTimeout(250);
  await mouseStroke(page, 2, 44, 0.56, 'trace-desktop');
  await page.waitForTimeout(1000);
  await shot(page, 'trace-done');
  await ctx.close();
}

// 3) English guide view (ㄹ, violet theme)
{
  const { ctx, page } = await open({ width: 1440, height: 900 }, '?start=trace:cons-first:3&lang=en', { locale: 'en-US' });
  await page.waitForTimeout(500);
  await shot(page, 'trace-en');
  await ctx.close();
}

// 4) Tablet portrait (820×1180) — touch drag on ㄹ: stroke 1 done, stroke 2 held half way
{
  const { ctx, page } = await open({ width: 820, height: 1180 }, '?start=trace:cons-first:3&lang=ko', { dpr: 1.5, touch: true });
  await page.waitForTimeout(400);
  const cdp = await ctx.newCDPSession(page);
  await touchStroke(cdp, await pts(page, 0, 26));
  await page.waitForTimeout(180);
  const half = await pts(page, 1, 26, 0, 0.55);
  await touchStroke(cdp, half, half.length - 1);
  await page.waitForTimeout(200);
  await shot(page, 'trace-tablet');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await ctx.close();
}

// 5) Phone portrait (390×844 @2x) — touch drag on ㅎ, round stroke half drawn
{
  const { ctx, page } = await open({ width: 390, height: 844 }, '?start=trace:cons-first:13&lang=ko', { dpr: 2, touch: true });
  await page.waitForTimeout(400);
  const cdp = await ctx.newCDPSession(page);
  await touchStroke(cdp, await pts(page, 0, 10));
  await touchStroke(cdp, await pts(page, 1, 18));
  await page.waitForTimeout(180);
  const half = await pts(page, 2, 40, 0, 0.55);
  await touchStroke(cdp, half, half.length - 1);
  await page.waitForTimeout(180);
  await shot(page, 'trace-phone');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await ctx.close();
}

// 6) Course celebration after finishing every vowel in 새벽 홀소리
{
  const { ctx, page } = await open({ width: 1440, height: 900 }, '?start=trace:vowel-first:0&lang=ko');
  for (let i = 0; i < 10; i++) {
    let guard = 0;
    while (guard++ < 8) {
      const S = await page.evaluate(() => {
        const s = window.__GA_TRACE__.state();
        return { fin: s.finished, stroke: s.stroke, strokes: s.strokes };
      });
      if (S.fin) break;
      await mouseStroke(page, S.stroke, 7);
    }
    await page.waitForTimeout(260);
    if (i < 9) {
      const done = await page.$('#trace-done:not([hidden]) [data-done="next"]');
      if (done) await done.click();
      else await page.click('#btn-trace-next');
      await page.waitForTimeout(300);
    }
  }
  await page.waitForFunction(() => !document.getElementById('trace-celebrate').hidden, null, { timeout: 8000 });
  await page.waitForTimeout(650);
  await shot(page, 'trace-celebration');
  await ctx.close();
}

// 7) High contrast + large text + calm screen
{
  const { ctx, page } = await open({ width: 1440, height: 900 }, '?start=trace:cons-first:13&lang=ko');
  await page.evaluate(() => {
    const sv = JSON.parse(localStorage.getItem('garak.save.v1') || '{}');
    sv.settings = Object.assign({}, sv.settings, { contrast: 'high', textSize: 'large', calm: true, traceGuide: true });
    localStorage.setItem('garak.save.v1', JSON.stringify(sv));
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__GA_READY__ === true, null, { timeout: 15000 });
  await page.waitForTimeout(900);
  await mouseStroke(page, 0, 10);
  await page.waitForTimeout(250);
  await shot(page, 'trace-contrast');
  await ctx.close();
}

await browser.close();
if (problems.length) {
  console.error('PROBLEMS:\n' + problems.join('\n'));
  process.exit(1);
}
console.log('tracing screenshots done →', outDir);
