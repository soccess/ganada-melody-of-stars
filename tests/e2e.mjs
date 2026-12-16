// End-to-end browser flows (real Chrome via playwright-core against the local server).
// Run: bun tests/e2e.mjs [baseUrl]
import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';

const base = process.argv[2] || 'http://127.0.0.1:4173/game/index.html';
const chromeCandidates = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean);
const executablePath = chromeCandidates.find((p) => existsSync(p));
const browser = await chromium.launch({ executablePath, headless: true });

let passed = 0;
const failures = [];
function check(cond, msg) {
  if (cond) {
    passed++;
    console.log('  ok  ' + msg);
  } else {
    failures.push(msg);
    console.log('  FAIL ' + msg);
  }
}

async function newPage(viewport = { width: 1440, height: 900 }, query = '?lang=ko') {
  const ctx = await browser.newContext({ viewport, locale: 'ko-KR' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base + query, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__GA_READY__ === true);
  await page.waitForTimeout(350);
  return { ctx, page, errors };
}
const state = (page) => page.evaluate(() => window.__GA__.state());
const status = (page) => page.evaluate(() => window.__GA__.status());
async function solveVerse(page, max = 80) {
  const start = await page.evaluate(() => {
    const S = window.__GA__.state();
    return { vi: S.verseIndex, set: S.setId };
  });
  let placed = 0;
  for (let i = 0; i < max; i++) {
    const info = await page.evaluate(() => {
      const S = window.__GA__.state();
      return { idx: S.order.indexOf(S.active), set: S.setId, vi: S.verseIndex, st: window.__GA__.status() };
    });
    if (info.st !== 'playing') break;
    if (info.vi !== start.vi || info.set !== start.set) break;
    if (info.idx < 0) break;
    await page.click(`.socket[data-index="${info.idx}"]`, { timeout: 4000 });
    placed++;
    await page.waitForTimeout(25);
  }
  return placed;
}
async function clickWrong(page) {
  const idx = await page.evaluate(() => {
    const S = window.__GA__.state();
    const c = S.order.indexOf(S.active);
    return S.sockets.findIndex((s, i) => s.state === 'empty' && i !== c);
  });
  await page.click(`.socket[data-index="${idx}"]`);
  await page.waitForTimeout(60);
}

// ---------------------------------------------------------------------------
console.log('Scenario 1: story flow, result, unlock-free progression, persistence');
{
  const { ctx, page, errors } = await newPage();
  check((await page.textContent('#home-story-cta')).includes('이야기 시작'), 'home story CTA shows start');
  await page.click('[data-go="story"]');
  await page.waitForTimeout(300);
  check(await page.isVisible('#story-path .act-card[data-act="1"]'), 'story map visible');
  check((await page.locator('.act-card.locked').count()) === 5, 'acts 2-6 start locked');
  await page.click('.act-card[data-act="2"]', { force: true }).catch(() => {});
  await page.waitForTimeout(150);
  check(await page.isVisible('#toast.show'), 'locked act shows toast');
  await page.click('.act-card[data-act="1"]');
  await page.waitForSelector('.act-modal');
  check((await page.locator('.wave-row').count()) === 3, 'act modal lists 3 verses');
  await page.click('.wave-row [data-wave="0"]');
  await page.waitForSelector('.modal.intro');
  check((await page.textContent('.modal.intro .m-title')).includes('여명의 자음'), 'intro shows act title');
  await page.click('[data-ia="start"]');
  await page.waitForTimeout(300);
  check((await state(page)).mode === 'story' && (await state(page)).act === 1, 'story act 1 running');
  check((await page.locator('.socket').count()) === 14, '14 sockets rendered');
  const placed = await solveVerse(page);
  check(placed === 8, 'placed 8 tiles (anchors 6)');
  await page.waitForSelector('.modal', { timeout: 4000 });
  await page.waitForTimeout(250);
  check((await page.locator('.modal .stars-row.hero .star.on').count()) === 3, '3 stars awarded on flawless clear');
  const resultTitle = await page.textContent('.modal .m-title');
  check(resultTitle.includes('가락을 완성했습니다'), 'result modal title');
  check((await page.locator('.modal .bonus-chip').count()) === 2, 'flawless + silent bonus chips shown');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('garak.save.v1')));
  check(saved.story['1'].waves[0].stars === 3, 'save records 3 stars for act1 wave1');
  // next verse
  await page.click('.modal [data-ra="next"]');
  await page.waitForSelector('.modal.intro');
  check((await page.evaluate(() => window.__GA__.state().wave)) === 1, 'next verse is wave index 1');
  await page.click('[data-ia="start"]');
  await page.waitForTimeout(200);
  check((await page.textContent('#hud-verse-label')).includes('둘째'), 'HUD shows second verse');
  // pause modal & locale toggle
  await page.keyboard.press('Escape');
  await page.waitForSelector('.pause-modal');
  check((await page.textContent('.pause-modal .m-title')) === '잠시 멈춤', 'pause modal title (ko)');
  const before = await state(page);
  await page.click('.pause-modal [data-toggle="locale"]');
  await page.waitForTimeout(350);
  check((await page.textContent('.pause-modal .m-title')).trim() === 'Paused', 'locale switches live to English in pause modal');
  check((await page.textContent('#hud-act-title')) === 'Consonants of Dawn', 'HUD re-rendered in English');
  const after = await state(page);
  check(JSON.stringify(before) === JSON.stringify(after), 'locale switch keeps the episode state identical');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  check((await page.locator('.modal-backdrop').count()) === 0, 'Esc resumes and closes modal');
  check((await page.evaluate(() => document.documentElement.lang)) === 'en', 'document lang set to en');
  // replay to Korean via pause again
  await page.keyboard.press('Escape');
  await page.waitForSelector('.pause-modal');
  await page.click('.pause-modal [data-toggle="locale"]');
  await page.waitForTimeout(350);
  check((await page.textContent('.pause-modal .m-title')) === '잠시 멈춤', 'locale switches back to Korean');
  await page.click('.pause-modal [data-pa="resume"]');
  await page.waitForTimeout(250);
  // hint flow
  const s0 = await state(page);
  await page.click('#btn-hint');
  await page.waitForTimeout(120);
  const s1 = await state(page);
  check(s1.hints === s0.hints + 1 && s1.hintsLeft === 2, 'hint consumes one whisper');
  check(s1.score === Math.max(0, s0.score - 150), 'hint costs 150 light');
  check((await page.locator('.socket.hinted').count()) === 1, 'hinted socket highlighted');
  const hintIdx = await page.evaluate(() => window.__GA__.state().hintIndex);
  check(Number(await page.getAttribute('.socket.hinted', 'data-index')) === hintIdx, 'hint highlight is on correct socket');
  // keyboard cursor + Enter
  const target = await page.evaluate(() => {
    const S = window.__GA__.state();
    return S.order.indexOf(S.active);
  });
  for (let k = 0; k < 16; k++) {
    const cur = await page.evaluate(() => document.querySelector('.socket.cursor')?.dataset.index);
    if (Number(cur) === target) break;
    await page.keyboard.press('ArrowRight');
  }
  check(Number(await page.evaluate(() => document.querySelector('.socket.cursor')?.dataset.index)) === target, 'arrow keys move keyboard cursor');
  const pBefore = (await state(page)).placed;
  await page.keyboard.press('Enter');
  await page.waitForTimeout(120);
  check((await state(page)).placed === pBefore + 1, 'Enter places the active tile at cursor');
  // drag flow
  const dragTarget = await page.evaluate(() => {
    const S = window.__GA__.state();
    if (window.__GA__.status() !== 'playing') return -1;
    return S.order.indexOf(S.active);
  });
  if (dragTarget >= 0) {
    const placedBeforeDrag = (await state(page)).placed;
    const tile = await page.locator('#active-tile').boundingBox();
    const sock = await page.locator(`.socket[data-index="${dragTarget}"]`).boundingBox();
    await page.mouse.move(tile.x + tile.width / 2, tile.y + tile.height / 2);
    await page.mouse.down();
    await page.mouse.move(sock.x + sock.width / 2, sock.y + sock.height / 2, { steps: 8 });
    await page.waitForTimeout(60);
    await page.mouse.up();
    await page.waitForTimeout(150);
    check((await state(page)).placed === placedBeforeDrag + 1, 'drag and drop places the active tile');
  }
  // finish verse by clicks, result shows 2 stars (1 hint)
  await solveVerse(page);
  await page.waitForSelector('.modal', { timeout: 4000 });
  await page.waitForTimeout(200);
  check((await page.locator('.modal .stars-row.hero .star.on').count()) === 2, '2 stars after one hint');
  await page.click('.modal [data-ra="map"]');
  await page.waitForTimeout(350);
  check(await page.isVisible('#story-path'), 'back on story map from result');
  const starsText = await page.textContent('#story-total-stars');
  check(starsText.trim() === '5', 'story total stars = 3 + 2');
  check(errors.length === 0, 'no console errors in scenario 1' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await ctx.close();
}

// ---------------------------------------------------------------------------
console.log('Scenario 2: practice, guide toggle, auto-next, give up');
{
  const { ctx, page, errors } = await newPage();
  await page.click('[data-go="practice"]');
  await page.waitForTimeout(300);
  check((await page.locator('.set-card').count()) === 6, '6 practice sets');
  await page.click('.set-card[data-set="vowels-plain"]');
  await page.click('.diff-btn[data-diff="hard"]');
  await page.waitForTimeout(200);
  check((await page.textContent('#practice-selected-name')).includes('씨앗 둘'), 'diff selection updates summary');
  await page.click('#btn-guide-toggle');
  check((await page.getAttribute('#btn-guide-toggle', 'aria-checked')) === 'true', 'guide toggle on');
  await page.click('#btn-practice-start');
  await page.waitForSelector('.modal.intro');
  await page.click('[data-ia="start"]');
  await page.waitForTimeout(300);
  const s = await state(page);
  check(s.mode === 'practice' && s.setId === 'vowels-plain' && s.hintsLeft === -1, 'practice round with unlimited hints');
  check((await page.locator('.loom-grid .socket').count()) === 10, '10 vowel sockets');
  check((await page.locator('.socket[data-state="anchor"]').count()) === 2, 'hard difficulty seeds 2 anchors');
  check(await page.isVisible('#cheatsheet'), 'cheatsheet visible in practice with guide on');
  check((await page.locator('#hud-hints').textContent()) === '∞', 'HUD shows infinite hints');
  await solveVerse(page);
  // auto-next: a fresh practice verse starts on its own
  await page.waitForFunction(() => window.__GA__.status() === 'playing' && window.__GA__.state().placed === 0, null, { timeout: 5000 });
  await page.waitForTimeout(150);
  const s2 = await state(page);
  check(s2.mode === 'practice' && s2.placed === 0 && s2.score === 0, 'practice auto-continues to a fresh verse');
  check(s2.hintsLeft === -1 && s2.active != null, 'auto-continued practice verse is playable');
  // open pause and give up back to practice screen
  await page.keyboard.press('Escape');
  await page.waitForSelector('.pause-modal');
  const snap = JSON.stringify(await state(page));
  await page.waitForTimeout(300);
  check(JSON.stringify(await state(page)) === snap, 'state is frozen while paused');
  await page.click('.pause-modal [data-pa="giveup"]');
  await page.waitForTimeout(350);
  check(await page.isVisible('#screen-practice'), 'give up returns to practice screen');
  check(errors.length === 0, 'no console errors in scenario 2' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await ctx.close();
}

// ---------------------------------------------------------------------------
console.log('Scenario 3: endless mode, hearts, best score & retry');
{
  const { ctx, page, errors } = await newPage({ width: 1440, height: 900 }, '?lang=ko&start=endless&go=1&seed=11');
  await page.waitForTimeout(300);
  let s = await state(page);
  check(s.mode === 'endless' && s.hearts === 3, 'endless starts with 3 hearts');
  check((await page.locator('#hud-hearts .star.on').count()) === 3, 'HUD shows 3 hearts');
  await solveVerse(page);
  await page.waitForFunction(() => window.__GA__.state().verseIndex === 1, null, { timeout: 3000 });
  s = await state(page);
  check(s.versesCleared === 1 && s.hearts === 3 && s.score > 0, 'verse cleared, hearts intact');
  for (let i = 0; i < 3; i++) await clickWrong(page);
  check((await status(page)) === 'lost', 'three misses end the endless run');
  await page.waitForSelector('.modal .m-title', { timeout: 3000 });
  await page.waitForTimeout(200);
  check((await page.textContent('.modal .m-title')).includes('가락이 잦아들었습니다'), 'endless result modal title');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('garak.save.v1')));
  check(saved.bestEndless > 0, 'best endless score saved');
  await page.click('.modal [data-ra="retry"]');
  await page.waitForSelector('.modal.intro');
  await page.click('[data-ia="start"]');
  await page.waitForTimeout(250);
  s = await state(page);
  check(s.hearts === 3 && s.score === 0 && s.versesCleared === 0, 'retry starts a fresh endless run');
  check(errors.length === 0, 'no console errors in scenario 3' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await ctx.close();
}

// ---------------------------------------------------------------------------
console.log('Scenario 4: daily mode (3 verses, share, save badge)');
{
  const today = await pageToday();
  const { ctx, page, errors } = await newPage({ width: 1440, height: 900 }, `?lang=ko&start=daily:${today}&go=1&seed=3`);
  await page.waitForTimeout(300);
  let s = await state(page);
  check(s.mode === 'daily' && s.verseTotal === 3 && s.hearts === 0, 'daily has 3 verses and no hearts');
  check((await page.textContent('#hud-verse-label')).includes('1 / 3'), 'daily HUD shows verse 1 / 3');
  for (let v = 0; v < 3; v++) {
    await solveVerse(page, 40);
    if (v < 2) {
      await page.waitForFunction((n) => window.__GA__.state().verseIndex === n, v + 1, { timeout: 3000 });
      s = await state(page);
      check(s.placed === 0 && s.hintsLeft === 3, 'next daily verse starts clean with 3 whispers');
    }
  }
  await page.waitForSelector('.modal .m-title', { timeout: 4000 });
  await page.waitForTimeout(200);
  check((await page.textContent('.modal .m-title')).includes('오늘의 별을 완성했습니다'), 'daily result title');
  check((await page.locator('.modal .verse-stars-col').count()) === 3, 'daily result shows 3 verse star groups');
  check((await page.locator('.modal .stars-row.small .star.on').count()) === 9, 'all 9 daily stars earned');
  await page.evaluate(() => {
    window.__copied = '';
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: (t) => { window.__copied = t; return Promise.resolve(); } }, configurable: true });
  });
  await page.click('.modal [data-ra="share"]');
  await page.waitForTimeout(150);
  const copied = await page.evaluate(() => window.__copied);
  check(copied.includes('오늘의 별을 완성했습니다') && copied.includes('★ 9/9'), 'share text contains stars and score');
  await page.click('.modal [data-ra="home"]');
  await page.waitForTimeout(400);
  check(await page.isVisible('#screen-home'), 'home visible after daily result');
  check((await page.textContent('#home-daily-badge')).includes('오늘 완성'), 'home daily badge shows completion');
  check((await page.textContent('#home-story-cta')).length > 0, 'home story CTA present');
  check(errors.length === 0, 'no console errors in scenario 4' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await ctx.close();
}

// ---------------------------------------------------------------------------
console.log('Scenario 5: mobile layouts & no horizontal overflow');
{
  const { ctx, page, errors } = await newPage({ width: 390, height: 844 }, '?lang=ko&start=story:5:0&go=1&seed=3');
  await page.waitForTimeout(400);
  const overflowX = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(overflowX <= 1, 'jamo-40 phone: no horizontal overflow');
  const fit = await page.evaluate(() => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    let ok = true;
    let maxRight = 0;
    let minLeft = 1e9;
    let maxBottom = 0;
    document.querySelectorAll('.socket').forEach((el) => {
      const r = el.getBoundingClientRect();
      maxRight = Math.max(maxRight, r.right);
      minLeft = Math.min(minLeft, r.left);
      maxBottom = Math.max(maxBottom, r.bottom);
    });
    const hand = document.querySelector('#hand').getBoundingClientRect();
    return { ok, maxRight, minLeft, maxBottom, handTop: hand.top, w, h, handBottom: hand.bottom };
  });
  check(fit.minLeft >= 0 && fit.maxRight <= fit.w + 0.5, `jamo-40 phone sockets fit width (${Math.round(fit.minLeft)}..${Math.round(fit.maxRight)} of ${fit.w})`);
  check(fit.maxBottom <= fit.handTop + 2, `jamo-40 phone board ends above the hand (${Math.round(fit.maxBottom)} <= ${Math.round(fit.handTop)})`);
  check(fit.handBottom <= fit.h + 1, 'hand fits inside phone viewport');
  // solve one full phone verse via taps
  const placed = await solveVerse(page);
  check(placed >= 20, 'phone jamo-40 verse solvable by tapping');
  await ctx.close();

  const { ctx: c2, page: p2, errors: e2 } = await newPage({ width: 390, height: 844 }, '?lang=ko&start=story:1:0&go=1&seed=4');
  await p2.waitForTimeout(350);
  await p2.click('#btn-hint');
  await p2.waitForTimeout(150);
  check((await p2.locator('.socket.hinted').count()) === 1, 'phone hint works');
  const overflow2 = await p2.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(overflow2 <= 1, 'act1 phone: no horizontal overflow');
  const tapSizes = await p2.evaluate(() => {
    let min = 1e9;
    document.querySelectorAll('.socket').forEach((el) => {
      const r = el.getBoundingClientRect();
      min = Math.min(min, r.width, r.height);
    });
    return min;
  });
  check(tapSizes >= 44, `phone sockets are >= 44px touch targets (${Math.round(tapSizes)}px)`);
  check(e2.length === 0, 'no console errors in phone act1' + (e2.length ? ': ' + e2.join(' | ') : ''));
  await c2.close();
  check(errors.length === 0, 'no console errors in scenario 5' + (errors.length ? ': ' + errors.join(' | ') : ''));
}

// ---------------------------------------------------------------------------
console.log('Scenario 6: home locale toggle & how-to');
{
  const { ctx, page, errors } = await newPage({ width: 1440, height: 900 }, '?lang=ko&screen=story');
  check(await page.isVisible('#screen-story'), 'deep link screen=story works');
  await page.click('#btn-story-back');
  await page.waitForTimeout(300);
  await page.click('#btn-locale');
  await page.waitForTimeout(300);
  check((await page.textContent('.menu-card[data-go="story"] .menu-title')) === 'Story', 'home locale toggle switches to English');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(overflow <= 1, 'home en: no horizontal overflow');
  await page.click('.menu-card[data-go="chart"]');
  await page.waitForSelector('.chart-modal');
  check((await page.textContent('.chart-modal .m-title')) === 'Order Codex', 'chart modal opens in English');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  check((await page.locator('.modal-backdrop').count()) === 0, 'Esc closes chart modal');
  // sound toggle
  await page.click('#btn-sound-home');
  await page.waitForTimeout(150);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('garak.save.v1')));
  check(saved.settings.muted === true, 'mute toggle persists');
  check(errors.length === 0, 'no console errors in scenario 6' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await ctx.close();
}

async function pageToday() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}

console.log('\n' + passed + ' checks passed, ' + failures.length + ' failed');
if (failures.length) console.log('FAILURES:\n' + failures.join('\n'));
await browser.close();
process.exit(failures.length ? 1 : 0);
