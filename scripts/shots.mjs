// Screenshot / smoke-capture helper using locally installed Chrome via playwright-core.
// Usage: bun scripts/shots.mjs [baseUrl] [outDir]
import { chromium } from 'playwright-core';
import { mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const base = process.argv[2] || 'http://127.0.0.1:4173/game/index.html';
const outDir = process.argv[3] || 'shots';
mkdirSync(outDir, { recursive: true });

const chromeCandidates = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean);
const executablePath = chromeCandidates.find((p) => existsSync(p));

const browser = await chromium.launch({ executablePath, headless: true, args: ['--hide-scrollbars', '--force-color-profile=srgb'] });
const errors = [];

async function pageFor(viewport, extra = '') {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, locale: 'ko-KR' });
  const page = await ctx.newPage();
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push('[console] ' + msg.text());
  });
  page.on('pageerror', (err) => errors.push('[pageerror] ' + err.message));
  await page.goto(base + extra, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__GA_READY__ === true, null, { timeout: 15000 });
  await page.evaluate(() => document.fonts && document.fonts.ready);
  await page.waitForTimeout(900);
  return { ctx, page };
}

async function shot(page, name) {
  await page.screenshot({ path: join(outDir, name + '.png') });
  console.log('shot', name);
}

const only = process.env.SHOTS_ONLY || '';
async function want(name) {
  return !only || only.split(',').includes(name);
}

const desktop = { width: 1440, height: 900 };
const phone = { width: 390, height: 844 };

if (await want('home')) {
  const { ctx, page } = await pageFor(desktop);
  await shot(page, '01-home-desktop');
  const { ctx: c2, page: p2 } = await pageFor(desktop, '?lang=en');
  await shot(p2, '02-home-en');
  await c2.close();
  const { ctx: c3, page: p3 } = await pageFor(phone);
  await shot(p3, '03-home-phone');
  await c3.close();
  await ctx.close();
}

if (await want('story')) {
  const { ctx, page } = await pageFor(desktop);
  await page.click('[data-go="story"]');
  await page.waitForTimeout(700);
  await shot(page, '04-story-desktop');
  await page.click('.act-card[data-act="1"]');
  await page.waitForTimeout(700);
  await shot(page, '05-act-modal');
  await ctx.close();
  const { ctx: c2, page: p2 } = await pageFor(phone);
  await p2.click('[data-go="story"]');
  await p2.waitForTimeout(600);
  await shot(p2, '06-story-phone');
  await c2.close();
}

if (await want('practice')) {
  const { ctx, page } = await pageFor(desktop);
  await page.click('[data-go="practice"]');
  await page.waitForTimeout(700);
  await shot(page, '07-practice-desktop');
  await page.click('#btn-practice-chart');
  await page.waitForTimeout(700);
  await shot(page, '08-chart-modal');
  await ctx.close();
}

if (await want('play')) {
  const { ctx, page } = await pageFor(desktop, '?lang=ko&start=story:1:0&seed=7');
  await page.waitForTimeout(700);
  await shot(page, '09-intro-modal');
  await page.click('[data-ia="start"]');
  await page.waitForTimeout(900);
  await shot(page, '10-play-act1-start');
  // play a few correct moves via clicking sockets using the public API
  for (let i = 0; i < 3; i++) {
    const target = await page.evaluate(() => {
      const S = window.__GA__.state();
      return S.order.indexOf(S.active);
    });
    await page.click(`.socket[data-index="${target}"]`);
    await page.waitForTimeout(320);
  }
  await page.waitForTimeout(300);
  await shot(page, '11-play-act1-progress');
  // one wrong move to show feedback
  const wrongIdx = await page.evaluate(() => {
    const S = window.__GA__.state();
    const correct = S.order.indexOf(S.active);
    return S.sockets.findIndex((s, i) => s.state === 'empty' && i !== correct);
  });
  await page.click(`.socket[data-index="${wrongIdx}"]`);
  await page.waitForTimeout(350);
  await shot(page, '12-play-act1-miss');
  await page.click('#btn-hint');
  await page.waitForTimeout(400);
  await shot(page, '13-play-act1-hint');
  await page.click('#btn-pause');
  await page.waitForTimeout(600);
  await shot(page, '14-pause-modal');
  await ctx.close();

  const { ctx: c2, page: p2 } = await pageFor(desktop, '?lang=ko&start=story:5:0&seed=3&go=1');
  await p2.waitForTimeout(600);
  await shot(p2, '15-play-jamo40');
  await c2.close();

  const { ctx: c3, page: p3 } = await pageFor(desktop, '?lang=ko&start=story:4:1&seed=5&go=1');
  await p3.waitForTimeout(600);
  await shot(p3, '16-play-vowels-all');
  await c3.close();

  const { ctx: c4, page: p4 } = await pageFor(phone, '?lang=ko&start=story:5:0&seed=3&go=1');
  await p4.waitForTimeout(600);
  await shot(p4, '17-play-jamo40-phone');
  const { ctx: c5, page: p5 } = await pageFor(phone, '?lang=ko&start=story:3:0&seed=3&go=1');
  await p5.waitForTimeout(600);
  await shot(p5, '18-play-cons-all-phone');
  await c5.close();
  await c4.close();
}

if (await want('pause')) {
  const { ctx, page } = await pageFor(desktop, '?lang=ko&start=story:1:0&go=1&seed=7');
  await page.waitForTimeout(400);
  await page.click('#btn-pause');
  await page.waitForTimeout(600);
  await shot(page, '14-pause-modal');
  await ctx.close();
}

async function clickSolve(page, max = 60) {
  const start = await page.evaluate(() => ({ vi: window.__GA__.state().verseIndex, set: window.__GA__.state().setId }));
  for (let i = 0; i < max; i++) {
    const info = await page.evaluate(() => {
      const S = window.__GA__.state();
      return { idx: S.order.indexOf(S.active), vi: S.verseIndex, set: S.setId, st: window.__GA__.status(), active: S.active };
    });
    if (info.st !== 'playing' || !info.active || info.vi !== start.vi || info.set !== start.set) break;
    await page.click(`.socket[data-index="${info.idx}"]`);
    await page.waitForTimeout(30);
  }
}

if (await want('results')) {
  // story result
  {
    const { ctx, page } = await pageFor(desktop, '?lang=ko&start=story:3:0&go=1&seed=21');
    await page.waitForTimeout(400);
    await clickSolve(page);
    await page.waitForSelector('.modal .m-title', { timeout: 5000 });
    await page.waitForTimeout(900);
    await shot(page, '19-result-story');
    await ctx.close();
  }
  // finale
  {
    const { ctx, page } = await pageFor(desktop, '?lang=ko&start=story:6:0&go=1&seed=22');
    await page.waitForTimeout(400);
    await clickSolve(page);
    await page.waitForSelector('.modal .m-title', { timeout: 5000 });
    await page.waitForTimeout(1000);
    await shot(page, '20-result-finale');
    await ctx.close();
  }
  // daily result
  {
    const { ctx, page } = await pageFor(desktop, '?lang=ko&start=daily:2026-12-17&go=1&seed=23');
    await page.waitForTimeout(400);
    for (let v = 0; v < 3; v++) {
      await clickSolve(page, 50);
      if (v < 2) await page.waitForFunction((n) => window.__GA__.state().verseIndex === n, v + 1, { timeout: 3000 });
      await page.waitForTimeout(150);
    }
    await page.waitForSelector('.modal .m-title', { timeout: 5000 });
    await page.waitForTimeout(900);
    await shot(page, '21-result-daily');
    await ctx.close();
  }
  // endless result
  {
    const { ctx, page } = await pageFor(desktop, '?lang=ko&start=endless&go=1&seed=24');
    await page.waitForTimeout(400);
    for (let i = 0; i < 3; i++) {
      const idx = await page.evaluate(() => {
        const S = window.__GA__.state();
        const c = S.order.indexOf(S.active);
        return S.sockets.findIndex((s, k) => s.state === 'empty' && k !== c);
      });
      await page.click(`.socket[data-index="${idx}"]`);
      await page.waitForTimeout(80);
    }
    await page.waitForSelector('.modal .m-title', { timeout: 5000 });
    await page.waitForTimeout(800);
    await shot(page, '22-result-endless');
    await ctx.close();
  }
  // howto
  {
    const { ctx, page } = await pageFor(desktop, '?lang=ko&start=story:1:0&go=1&seed=25');
    await page.waitForTimeout(400);
    await page.keyboard.press('Escape');
    await page.waitForSelector('.pause-modal');
    await page.click('.pause-modal [data-toggle="howto"]');
    await page.waitForTimeout(600);
    await shot(page, '23-howto-modal');
    await ctx.close();
  }
  // practice with guide
  {
    const { ctx, page } = await pageFor(desktop, '?lang=ko');
    await page.click('[data-go="practice"]');
    await page.waitForTimeout(400);
    await page.click('.set-card[data-set="vowels-all"]');
    await page.click('#btn-guide-toggle');
    await page.waitForTimeout(250);
    await page.click('#btn-practice-start');
    await page.waitForSelector('.modal.intro');
    await page.click('[data-ia="start"]');
    await page.waitForTimeout(700);
    await shot(page, '24-practice-guide');
    await ctx.close();
  }
  // phone result
  {
    const { ctx, page } = await pageFor(phone, '?lang=ko&start=story:2:2&go=1&seed=26');
    await page.waitForTimeout(400);
    await clickSolve(page);
    await page.waitForSelector('.modal .m-title', { timeout: 5000 });
    await page.waitForTimeout(900);
    await shot(page, '25-result-story-phone');
    await ctx.close();
  }
  // home with saved progress
  {
    const { ctx, page } = await pageFor(desktop, '?lang=ko&start=story:1:0&go=1&seed=27');
    await page.waitForTimeout(400);
    await clickSolve(page);
    await page.waitForSelector('.modal .m-title', { timeout: 5000 });
    await page.waitForTimeout(300);
    await page.click('.modal [data-ra="map"]');
    await page.waitForTimeout(500);
    await shot(page, '26-story-progress');
    await page.click('#btn-story-back');
    await page.waitForTimeout(500);
    await shot(page, '27-home-progress');
    await ctx.close();
  }
}

console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');
await browser.close();
