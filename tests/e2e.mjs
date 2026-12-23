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
  // hint flow: the first press gives the gentle tier without revealing the seat
  const s0 = await state(page);
  await page.click('#btn-hint');
  await page.waitForTimeout(160);
  const s1 = await state(page);
  check(s1.hints === s0.hints + 1 && s1.hintsLeft === 4, 'hint consumes one of five whispers');
  check(s1.hintLevel === 1 && s1.hintIndex === null, 'first hint is very easy tier and hides the seat');
  check(s1.score === Math.max(0, s0.score - 150), 'hint costs 150 light');
  check(await page.isVisible('#hint-panel'), 'hint panel visible');
  check((await page.textContent('#hint-badge')).includes('1 / 5'), 'hint badge shows tier 1 / 5');
  check((await page.locator('.socket.hinted').count()) === 0, 'easy hint does not mark a socket');
  check((await page.textContent('#hint-msg')).includes('조각') && (await page.textContent('#hint-msg')).includes('★'), 'tier 1 shows a tiny letter piece with ★');
  check((await page.locator('#hint-visual .hint-strip .hint-chip').count()) === 3, 'tier 1 visual shows a 3-letter piece');
  const ttsAfterHint = await page.evaluate(() => window.__garakTTS.last && window.__garakTTS.last.text);
  check(!!ttsAfterHint && ttsAfterHint.includes('1단계'), 'Chrome TTS receives the hint text');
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
      check(s.placed === 0 && s.hintsLeft === 5, 'next daily verse starts clean with 5 whispers');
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
  check((await p2.locator('.socket.hinted').count()) === 0 && (await p2.evaluate(() => window.__GA__.state().hintLevel)) === 1, 'phone gentle hint hides the seat');
  check(await p2.isVisible('#hint-panel'), 'phone hint panel visible');
  await p2.waitForTimeout(120);
  const hudSizes = await p2.evaluate(() =>
    ['#btn-replay', '#btn-a11y-play', '#btn-hint'].map((s) => {
      const r = document.querySelector(s).getBoundingClientRect();
      return { s, w: r.width, h: r.height };
    })
  );
  check(hudSizes.every((x) => Math.round(x.w) >= 44 && Math.round(x.h) >= 44), 'phone HUD buttons are >= 44px targets ' + hudSizes.map((x) => `${x.s}:${x.w.toFixed(2)}x${x.h.toFixed(2)}`).join(' '));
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
  check((await page.locator('.menu-card').count()) === 9, 'home menu has nine cards including tracing, tile sorting, teacher options and accessibility');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(overflow <= 1, 'home en: no horizontal overflow');
  await page.click('.menu-card[data-go="a11y"]');
  await page.waitForSelector('.a11y-modal');
  check((await page.textContent('.a11y-modal .m-title')).includes('Accessibility'), 'accessibility settings open from the home card');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(450);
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

// ---------------------------------------------------------------------------
console.log('Scenario 7: five-tier easy hint ladder, Chrome TTS, accessibility settings');
{
  const { ctx, page, errors } = await newPage({ width: 1440, height: 900 }, '?lang=ko&start=story:1:0&go=1&seed=7');
  await page.waitForTimeout(350);
  const S0 = await state(page);
  const correct = await page.evaluate(() => {
    const S = window.__GA__.state();
    return S.order.indexOf(S.active);
  });
  check(await page.evaluate(() => !!(window.__garakTTS && window.__garakTTS.supported)), 'Chrome speechSynthesis narrator is supported');
  const texts = [];
  for (let lvl = 1; lvl <= 5; lvl++) {
    await page.click('#btn-hint');
    await page.waitForTimeout(160);
    const s = await state(page);
    texts.push((await page.textContent('#hint-msg')).trim());
    check(s.hintLevel === lvl && s.hints === lvl && s.hintsLeft === 5 - lvl, `hint tier ${lvl} advances the ladder and spends one whisper`);
    check(s.score === Math.max(0, S0.score - 150 * lvl), `hint tier ${lvl} costs 150 light`);
    check((await page.textContent('#hint-badge')).includes(`${lvl} / 5`), `hint card badge shows ${lvl} / 5`);
    check((await page.locator('.socket.hinted').count()) === (lvl === 5 ? 1 : 0), `tier ${lvl} ${lvl === 5 ? 'marks' : 'does not mark'} a socket`);
    if (lvl === 5) check(Number(await page.getAttribute('.socket.hinted', 'data-index')) === correct && s.hintIndex === correct, 'tier 5 marks the correct socket');
    else check(s.hintIndex === null, `tier ${lvl} keeps hintIndex hidden`);
    if (lvl === 4) check((await page.locator('.socket.hint-zone').count()) >= 1, 'tier 4 highlights the empty-seat zone');
    if (lvl !== 4) check((await page.locator('.socket.hint-zone').count()) === 0, `tier ${lvl} does not highlight the zone`);
    if (lvl <= 2) {
      const chips = await page.locator('#hint-visual .hint-strip .hint-chip').count();
      check(chips === (lvl === 1 ? 3 : 5), `tier ${lvl} shows a ${lvl === 1 ? 3 : 5}-letter piece`);
      check((await page.locator('#hint-visual .hint-chip.is-target').count()) === 1, `tier ${lvl} marks the target in the piece with ★`);
    } else if (lvl === 3) {
      check((await page.locator('#hint-visual .hint-sequence .hint-chip').count()) === S0.order.length, 'tier 3 shows the whole consonant/vowel order');
      check((await page.locator('#hint-visual .hint-chip.is-target').count()) === 1, 'tier 3 marks the target in the full order');
    } else {
      check((await page.locator('#hint-visual .hint-chip').count()) === 0, `tier ${lvl} hides the letter strip`);
    }
    const spoken = await page.evaluate(() => window.__garakTTS.last && window.__garakTTS.last.text);
    const tierLabel = (await page.textContent('#hint-tier')).trim();
    check(!!spoken && spoken.includes(`${lvl}단계`) && spoken.includes(tierLabel), `Chrome TTS reads tier ${lvl} with its label`);
  }
  check(new Set(texts).size === 5, 'each hint tier gives different guidance');
  check(
    texts[0].includes('조각') && texts[1].includes('조각') && texts[2].includes('전체 순서') && texts[3].includes('점선') && texts[4].includes('여기에 놓으세요'),
    'very easy hints progress: tiny piece → wider piece → whole order → dashed zone → answer'
  );
  check(await page.isDisabled('#btn-hint'), 'hint button disables after the fifth tier');
  check((await page.getAttribute('#btn-hint', 'data-hint-level')) === '5', 'hint button exposes the tier level');
  // replay last voice
  const histBefore = await page.evaluate(() => window.__garakTTS.history.length);
  await page.click('#btn-replay');
  await page.waitForTimeout(140);
  check((await page.evaluate(() => window.__garakTTS.history.length)) === histBefore + 1, 'replay button re-speaks the last guidance');
  // place the correct tile: hint clears, new letter resets the ladder
  await page.click(`.socket[data-index="${correct}"]`);
  await page.waitForTimeout(280);
  const afterPlace = await state(page);
  check(afterPlace.placed === 1 && afterPlace.hintLevel === 0 && afterPlace.hintIndex === null, 'placing the star resets the hint ladder');
  check(!(await page.locator('#hint-panel').evaluate((el) => el.classList.contains('show'))), 'hint panel hides after a correct placement');
  check((await page.getAttribute('#btn-hint', 'data-hint-level')) === '0', 'next star starts again at tier 0');

  // settings modal from the HUD
  await page.click('#btn-a11y-play');
  await page.waitForSelector('.a11y-modal');
  await page.waitForTimeout(350);
  check((await page.textContent('.a11y-modal .m-title')).includes('읽어주기'), 'accessibility modal opens from the HUD');
  check((await page.locator('.a11y-steps li').count()) === 5, 'accessibility modal explains the five hint tiers');
  check(!(await page.textContent('.a11y-modal')).includes('특수교육'), 'settings modal avoids special-education wording');
  const sizes = await page.evaluate(() => {
    const sel = ['.a11y-switch', '.a11y-modal .seg-btn', '.a11y-select', '.a11y-modal [data-a11y="preview"]', '.a11y-modal .m-close'];
    return sel.map((s) => {
      const el = document.querySelector(s);
      if (!el) return { s, ok: false };
      const r = el.getBoundingClientRect();
      return { s, ok: r.height >= 44 && r.width >= 44, w: Math.round(r.width), h: Math.round(r.height) };
    });
  });
  check(sizes.every((x) => x.ok), 'accessibility controls meet 44px targets' + (sizes.every((x) => x.ok) ? '' : ': ' + JSON.stringify(sizes)));
  await page.click('.a11y-modal [data-seg="size"][data-value="xlarge"]');
  check((await page.evaluate(() => document.documentElement.dataset.textSize)) === 'xlarge', 'text size xlarge applies');
  const descSize = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.a11y-modal .m-desc')).fontSize));
  check(descSize >= 20, `text size visibly enlarges modal text (${Math.round(descSize)}px)`);
  await page.click('.a11y-modal [data-a11y-toggle="contrast"]');
  check((await page.evaluate(() => document.getElementById('app').dataset.contrast)) === 'high', 'high contrast applies');
  const hcBg = await page.evaluate(() => getComputedStyle(document.querySelector('.a11y-modal')).backgroundColor);
  check(hcBg === 'rgb(5, 6, 15)', `high contrast gives an opaque dark surface (${hcBg})`);
  await page.click('.a11y-modal [data-a11y-toggle="calm"]');
  check(await page.evaluate(() => document.documentElement.classList.contains('calm')), 'calm screen disables animations');
  await page.click('.a11y-modal [data-seg="rate"][data-value="0.7"]');
  await page.click('.a11y-modal [data-a11y-toggle="autoRead"]');
  const hist2 = await page.evaluate(() => window.__garakTTS.history.length);
  await page.click('.a11y-modal [data-a11y="preview"]');
  await page.waitForTimeout(150);
  const lastTts = await page.evaluate(() => window.__garakTTS.last);
  check((await page.evaluate(() => window.__garakTTS.history.length)) === hist2 + 1, 'preview speaks through Chrome TTS');
  check(lastTts.rate === 0.7, 'preview uses the chosen slower speech rate');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('garak.save.v1')).settings);
  check(saved.textSize === 'xlarge' && saved.contrast === 'high' && saved.calm === true && saved.ttsRate === 0.7 && saved.autoRead === false, 'accessibility settings persist to localStorage');
  const voiceCount = await page.locator('#a11y-voice option').count();
  if (voiceCount > 1) {
    const val = await page.locator('#a11y-voice option').nth(1).getAttribute('value');
    await page.selectOption('#a11y-voice', val);
    check((await page.evaluate(() => JSON.parse(localStorage.getItem('garak.save.v1')).settings.ttsVoice)) === val, 'voice choice persists');
  } else {
    check(voiceCount >= 1, 'voice picker lists the auto option');
  }
  await page.click('.a11y-modal .m-actions [data-close]');
  await page.waitForTimeout(500);
  check((await page.locator('.a11y-modal').count()) === 0, 'accessibility modal closes');
  // pause menu round trip
  await page.keyboard.press('Escape');
  await page.waitForSelector('.pause-modal');
  check((await page.locator('.pause-modal [data-toggle="tts"]').count()) === 1, 'pause menu has a read-aloud toggle');
  await page.click('.pause-modal [data-toggle="a11y"]');
  await page.waitForSelector('.a11y-modal');
  check((await page.textContent('.a11y-modal .m-title')).includes('읽어주기'), 'pause menu opens accessibility settings');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.pause-modal', { timeout: 3000 });
  check((await page.locator('.pause-modal').count()) === 1, 'closing accessibility settings returns to pause');
  await page.click('.pause-modal [data-pa="resume"]');
  await page.waitForTimeout(250);
  // reload persists settings
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__GA_READY__ === true);
  const afterReload = await page.evaluate(() => ({
    size: document.documentElement.dataset.textSize,
    contrast: document.getElementById('app').dataset.contrast,
    calm: document.documentElement.classList.contains('calm'),
    ttsRate: window.__garakTTS.rate,
    autoRead: JSON.parse(localStorage.getItem('garak.save.v1')).settings.autoRead,
  }));
  check(afterReload.size === 'xlarge' && afterReload.contrast === 'high' && afterReload.calm === true && afterReload.ttsRate === 0.7 && afterReload.autoRead === false, 'accessibility settings survive a reload');
  check(errors.length === 0, 'no console errors in scenario 7' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await ctx.close();
}

// ---------------------------------------------------------------------------
console.log('Scenario 8: English hints, compound visuals, phone large text & contrast');
{
  const { ctx, page, errors } = await newPage({ width: 1440, height: 900 }, '?lang=en&start=practice:vowels-all:normal&go=1&seed=5');
  await page.waitForTimeout(300);
  for (let k = 0; k < 30; k++) {
    const info = await page.evaluate(() => {
      const S = window.__GA__.state();
      const i = S.order.indexOf(S.active);
      return { kind: (window.HANGUL.lookup(S.active) || {}).kind, idx: i, st: window.__GA__.status() };
    });
    if (info.kind === 'compound' || info.st !== 'playing') break;
    await page.click(`.socket[data-index="${info.idx}"]`);
    await page.waitForTimeout(70);
  }
  const info = await page.evaluate(() => {
    const S = window.__GA__.state();
    return { ch: S.active, kind: (window.HANGUL.lookup(S.active) || {}).kind };
  });
  check(info.kind === 'compound', 'found a compound vowel to test on (' + info.ch + ')');
  await page.click('#btn-hint');
  await page.waitForTimeout(160);
  await page.click('#btn-hint');
  await page.waitForTimeout(160);
  const msgEn = (await page.textContent('#hint-msg')).trim();
  check(msgEn.includes('piece') && msgEn.includes('★'), 'English tier 2 shows the wider letter piece');
  check((await page.textContent('#hint-tier')).trim() === 'A bit more', 'English tier label is localized');
  check((await page.locator('#hint-visual .hint-strip .hint-chip').count()) === 5, 'English tier 2 visual shows a 5-letter piece');
  check((await page.locator('.socket.hint-rel').count()) >= 1, 'tier 2 links the piece letters on the board');
  const ttsEn = await page.evaluate(() => window.__garakTTS.last);
  check(!!ttsEn && ttsEn.lang === 'en-US' && /Hint 2/.test(ttsEn.text), 'English hints are spoken with en-US');
  await ctx.close();

  const { ctx: c2, page: p2, errors: e2 } = await newPage({ width: 390, height: 844 }, '?lang=ko&start=story:1:0&go=1&seed=4');
  await p2.click('#btn-a11y-play');
  await p2.waitForSelector('.a11y-modal');
  await p2.click('.a11y-modal [data-seg="size"][data-value="xlarge"]');
  await p2.click('.a11y-modal [data-a11y-toggle="contrast"]');
  await p2.click('.a11y-modal [data-a11y-toggle="calm"]');
  await p2.waitForTimeout(220);
  const modalFit = await p2.evaluate(() => {
    const m = document.querySelector('.a11y-modal');
    return { sw: m.scrollWidth, cw: m.clientWidth };
  });
  check(modalFit.sw <= modalFit.cw + 1, 'phone xlarge accessibility modal has no horizontal overflow');
  await p2.click('.a11y-modal .m-actions [data-close]');
  await p2.waitForTimeout(500);
  await p2.click('#btn-hint');
  await p2.waitForTimeout(450);
  await p2.click('#btn-hint');
  await p2.waitForTimeout(250);
  const fit = await p2.evaluate(() => {
    const panel = document.querySelector('#hint-panel');
    const r = panel.getBoundingClientRect();
    return {
      left: r.left,
      right: r.right,
      top: r.top,
      bottom: r.bottom,
      w: window.innerWidth,
      h: window.innerHeight,
      level: panel.dataset.level,
      cls: panel.className,
      fs: parseFloat(getComputedStyle(document.querySelector('#hint-msg')).fontSize),
      ow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
  check(fit.cls.includes('show') && fit.level === '2', 'phone hint panel shows tier 2');
  check(fit.left >= -1 && fit.right <= fit.w + 1 && fit.top >= -1 && fit.bottom <= fit.h + 1, 'phone hint panel stays inside the viewport');
  check(fit.fs >= 22, `phone hint text scales up (${Math.round(fit.fs)}px)`);
  check(fit.ow <= 1, 'phone xlarge play screen has no horizontal overflow');
  check(e2.length === 0, 'no console errors in scenario 8' + (e2.length ? ': ' + e2.join(' | ') : ''));
  await c2.close();
}

async function pageToday() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}

// ---------------------------------------------------------------------------
// 별길 따라쓰기 — tracing helpers and scenarios
// ---------------------------------------------------------------------------
async function newTouchPage(viewport, query) {
  const ctx = await browser.newContext({ viewport, locale: 'ko-KR', hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base + query, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__GA_READY__ === true, null, { timeout: 15000 });
  await page.waitForTimeout(400);
  return { ctx, page, errors };
}
const traceState = (page) => page.evaluate(() => window.__GA_TRACE__.state());
async function tracePoints(page, si, N = 18) {
  return page.evaluate(
    ({ si, N }) => {
      const S = window.__GA_TRACE__.state();
      const c = window.TRACE_RULES.helpers.strokeCache(S.ch)[si];
      const L = window.__TRACE_VIEW__.layout();
      const out = [];
      for (let k = 0; k <= N; k++) {
        const s = c.samples[Math.round((k / N) * c.N)];
        out.push({ x: L.ox + s.x * L.s, y: L.oy + s.y * L.s });
      }
      return out;
    },
    { si, N }
  );
}
async function mouseTraceStroke(page, si, N = 16) {
  const pts = await tracePoints(page, si, N);
  await page.mouse.move(pts[0].x, pts[0].y);
  await page.mouse.down();
  for (let k = 1; k < pts.length; k++) await page.mouse.move(pts[k].x, pts[k].y);
  await page.mouse.up();
  await page.waitForTimeout(50);
}
async function mouseTraceGlyph(page, N = 12, guardMax = 12) {
  for (let g = 0; g < guardMax; g++) {
    const S = await traceState(page);
    if (S.finished) break;
    await mouseTraceStroke(page, S.stroke, N);
  }
  await page.waitForTimeout(200);
}
async function touchStroke(cdp, pts, extra) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: pts[0].x, y: pts[0].y, id: 1 }] });
  const at = extra ? Math.floor(pts.length / 3) : -1;
  for (let k = 1; k < pts.length; k++) {
    const tp = [{ x: pts[k].x, y: pts[k].y, id: 1 }];
    if (extra && k >= at && k < at + 4) tp.push({ x: extra.x, y: extra.y, id: 2 });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: tp });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

// ---------------------------------------------------------------------------
console.log('Scenario 9: 별길 따라쓰기 — tracing basics (desktop, mouse, save, demo, keys)');
{
  const { ctx, page, errors } = await newPage({ width: 1440, height: 900 }, '?lang=ko');
  const cardTitle = await page.textContent('.menu-card[data-go="trace"] .menu-title');
  check(cardTitle === '별길 따라쓰기', 'home shows the tracing card in Korean');
  check((await page.textContent('#home-trace-cta')) === '따라쓰기 시작', 'home tracing card shows its start CTA');
  await page.click('.menu-card[data-go="trace"]');
  await page.waitForTimeout(700);
  check((await page.evaluate(() => document.getElementById('app').dataset.screen)) === 'trace', 'tracing card opens the trace screen');
  check((await page.evaluate(() => document.getElementById('app').dataset.mode)) === 'trace', 'app mode is trace');
  check((await page.evaluate(() => document.getElementById('app').dataset.theme)) === 'jade', 'trace screen adopts the course theme (jade vowels)');
  check(await page.isVisible('#trace-canvas'), 'tracing canvas is visible');
  check((await traceState(page)).ch === 'ㅏ', 'tracing opens on the first uncompleted vowel ㅏ');
  check((await page.locator('#trace-course-tabs [data-course]').count()) === 4, 'four tracing courses are listed');
  check((await page.locator('#trace-letters [data-ch]').count()) === 10, 'vowel-first course lists ten plain vowels');
  check((await page.locator('#trace-steps .t-step').count()) === 2 && (await page.locator('#trace-steps .t-step.now').count()) === 1, 'stroke order lists 2 strokes with the first current');
  check((await page.textContent('#trace-tip')).includes('긴 세로획'), 'star whisper shows the ㅏ stroke tip');
  check((await page.evaluate(() => getComputedStyle(document.getElementById('trace-canvas')).touchAction)) === 'none', 'canvas disables browser touch gestures (touch-action: none)');
  const us = await page.evaluate(() => getComputedStyle(document.getElementById('trace-canvas')).userSelect || getComputedStyle(document.getElementById('trace-canvas')).webkitUserSelect);
  check(us === 'none', 'canvas disables text selection while dragging');
  const sizes = await page.evaluate(() => {
    const sels = ['#btn-trace-back', '#btn-trace-locale', '#btn-trace-a11y', '#btn-trace-sound', '#btn-trace-prev', '#btn-trace-again', '#btn-trace-whisper', '#btn-trace-demo', '#btn-trace-next', '#trace-letters .t-letter', '#trace-course-tabs .t-tab', '#btn-trace-guide'];
    return sels.map((s) => {
      const el = document.querySelector(s);
      const r = el ? el.getBoundingClientRect() : { width: 0, height: 0 };
      return { s, w: Math.round(r.width), h: Math.round(r.height) };
    });
  });
  const smallTargets = sizes.filter((x) => x.w < 44 || x.h < 44);
  check(smallTargets.length === 0, 'all tracing controls meet 44px touch targets' + (smallTargets.length ? ': ' + JSON.stringify(smallTargets) : ''));
  const cv = await page.evaluate(() => {
    const r = document.getElementById('trace-canvas').getBoundingClientRect();
    return { w: r.width, h: r.height };
  });
  check(cv.w > 420 && cv.h > 420, `tracing stage canvas has room to draw (${Math.round(cv.w)}×${Math.round(cv.h)})`);

  const wrong = await page.evaluate(() => {
    const L = window.__TRACE_VIEW__.layout();
    return { x: L.ox + 80 * L.s, y: L.oy + 80 * L.s };
  });
  await page.mouse.click(wrong.x, wrong.y);
  await page.waitForTimeout(250);
  check((await traceState(page)).nudges === 1 && (await traceState(page)).tracing === false, 'touching away from the start star nudges without tracing');
  check((await page.textContent('#trace-coach')).includes('반짝이는 별'), 'coach tells the child to start on the glowing star');

  await mouseTraceStroke(page, 0, 18);
  let S = await traceState(page);
  check(S.completed.length === 1 && S.stroke === 1 && S.tracing === false, 'mouse drag along stroke 1 completes it and advances to stroke 2');
  check((await page.locator('#trace-steps .t-step.done').count()) === 1 && (await page.textContent('#trace-steps .t-step.now')).includes('가로획'), 'stroke order marks stroke 1 done and stroke 2 current');
  check((await page.textContent('#trace-progress-chip')).includes('2 / 2'), 'progress chip advances to stroke 2 of 2');
  check(await page.evaluate(() => !!(window.__garakTTS && window.__garakTTS.last)), 'tracing shares the Chrome TTS narrator');
  await mouseTraceStroke(page, 1, 18);
  await page.waitForTimeout(650);
  S = await traceState(page);
  check(S.finished === true && S.stars === 3 && S.accuracy > 0.95 && S.assists === 0, 'clean two-stroke trace wins 3 stars with no assist');
  check(await page.isVisible('#trace-done'), 'done card appears after the glyph completes');
  check((await page.locator('#trace-done .td-star.on').count()) === 3, 'done card fills three stars');
  check((await page.textContent('#trace-done .td-title')).includes('ㅏ 별자리'), 'done card names the finished constellation');
  const doneText = await page.textContent('#trace-done');
  check(doneText.includes('정확도 100%') && doneText.includes('별빛 +1,300'), 'done card shows accuracy and starlight points');
  const savedTrace = await page.evaluate(() => JSON.parse(localStorage.getItem('garak.save.v1')).trace);
  check(!!(savedTrace.glyphs['ㅏ'] && savedTrace.glyphs['ㅏ'].stars === 3), 'tracing best stars persist in garak.save.v1');
  check((await page.textContent('#trace-total-stars')) === '3', 'total tracing stars update in the header');
  check((await page.locator('#trace-letters .t-letter.active .ls.on').count()) === 3, 'rail tile shows three lit stars for ㅏ');
  check((await page.textContent('#trace-course-tabs .t-tab.active')).includes('3/30'), 'course tab shows stars collected for the course');
  check(await page.evaluate(() => !!(window.__garakTTS.last && /세 개/.test(window.__garakTTS.last.text))), 'Chrome TTS announces the three-star finish');

  await page.click('#trace-done [data-done="next"]');
  await page.waitForTimeout(350);
  check((await traceState(page)).ch === 'ㅑ' && (await page.isHidden('#trace-done')), 'next-letter button loads ㅑ and hides the done card');
  check((await page.locator('#trace-steps .t-step').count()) === 3, 'ㅑ lists three strokes');

  await page.click('#btn-trace-demo');
  await page.waitForTimeout(200);
  check((await page.evaluate(() => !!window.__TRACE_VIEW__.state().demo)) === true, 'Show me starts the model stroke animation');
  await page.waitForFunction(() => window.__GA_TRACE__.state().completed.length >= 1, null, { timeout: 6000 });
  await page.waitForTimeout(150);
  S = await traceState(page);
  check(S.assists === 1 && S.stroke === 1 && S.finished === false, 'model stroke completes stroke 1 and records one scaffold assist');
  await mouseTraceGlyph(page, 14);
  await page.waitForTimeout(650);
  S = await traceState(page);
  check(S.finished === true && S.assists === 1 && S.stars === 2, 'model stroke caps the finished glyph at two stars');
  check((await page.textContent('#trace-done')).includes('시범 보기 도움'), 'done card discloses that a model stroke helped');
  const savedAfter = await page.evaluate(() => JSON.parse(localStorage.getItem('garak.save.v1')).trace);
  check(savedAfter.glyphs['ㅑ'] && savedAfter.glyphs['ㅑ'].stars === 2 && savedAfter.plays === 2, 'save records 2 stars and two traced glyphs');

  await page.click('#trace-done [data-done="again"]');
  await page.waitForTimeout(300);
  S = await traceState(page);
  check(S.finished === false && S.stroke === 0 && S.assists === 0 && S.completed.length === 0, 'redo resets the glyph episode (stars/assists clear until rewritten)');
  check(await page.isHidden('#trace-done'), 'done card hides after redo');
  check((await page.locator('#trace-letters .t-letter.active .ls.on').count()) === 2, 'redo keeps the saved best stars on the rail');

  await page.click('#btn-trace-whisper');
  await page.waitForTimeout(250);
  check((await traceState(page)).tipsUsed === 1, 'star whisper counts the tip request');
  check((await page.textContent('#trace-coach')).includes('긴 세로획을 먼저'), 'star whisper shows the stroke-order guidance');
  check(await page.evaluate(() => !!(window.__garakTTS.last && window.__garakTTS.last.text.includes('별의 속삭임'))), 'star whisper is spoken through Chrome TTS');

  await page.click('#btn-trace-guide');
  await page.waitForTimeout(200);
  check((await page.getAttribute('#btn-trace-guide', 'aria-checked')) === 'false', 'guide switch turns off the dashed star path');
  check((await page.evaluate(() => JSON.parse(localStorage.getItem('garak.save.v1')).settings.traceGuide)) === false, 'guide path preference persists');
  check((await page.getAttribute('#trace-canvas', 'aria-label')).includes('ㅑ'), 'canvas exposes a spoken description for assistive tech');
  await page.click('#btn-trace-guide');
  await page.waitForTimeout(120);
  check((await page.getAttribute('#btn-trace-guide', 'aria-checked')) === 'true', 'guide switch turns the star path back on');

  await page.focus('#trace-canvas');
  await page.keyboard.press('Space');
  await page.waitForTimeout(150);
  check(await page.evaluate(() => !!window.__TRACE_VIEW__.state().demo), 'Space on the focused canvas starts the model stroke');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  check(await page.evaluate(() => !window.__TRACE_VIEW__.state().demo && window.__GA_TRACE__.status() === 'playing' && document.getElementById('app').dataset.screen === 'trace'), 'Escape cancels a model stroke without leaving the screen');
  const tipsBefore = (await traceState(page)).tipsUsed;
  await page.keyboard.press('h');
  await page.waitForTimeout(150);
  check((await traceState(page)).tipsUsed === tipsBefore + 1, 'H key triggers the star whisper');
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(250);
  check((await traceState(page)).ch === 'ㅓ', 'ArrowRight moves to the next letter (ㅓ)');
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(250);
  check((await traceState(page)).ch === 'ㅑ', 'ArrowLeft moves back to ㅑ');
  await page.keyboard.press('m');
  await page.waitForTimeout(150);
  check((await page.evaluate(() => JSON.parse(localStorage.getItem('garak.save.v1')).settings.muted)) === true, 'M toggles sound on the trace screen');
  await page.keyboard.press('m');
  await page.waitForTimeout(120);

  await mouseTraceStroke(page, 0, 14);
  const beforeLoc = await traceState(page);
  await page.click('#btn-trace-locale');
  await page.waitForTimeout(450);
  const afterLoc = await traceState(page);
  check((await page.evaluate(() => document.documentElement.lang)) === 'en' && (await page.textContent('#trace-course-title')) === 'Dawn Vowels', 'trace locale chip switches to English live');
  check(beforeLoc.completed.length === afterLoc.completed.length && beforeLoc.ch === afterLoc.ch && beforeLoc.assists === afterLoc.assists, 'locale switch keeps the tracing episode state');
  check((await page.textContent('#trace-tip')).startsWith('Long vertical'), 'star whisper tip switches language');
  check((await page.textContent('#btn-trace-demo')).includes('Show me'), 'controls switch language');
  await page.click('#btn-trace-locale');
  await page.waitForTimeout(350);
  check((await page.textContent('#trace-course-title')) === '새벽 홀소리', 'trace locale chip switches back to Korean');

  await page.click('#btn-trace-back');
  await page.waitForTimeout(600);
  check((await page.evaluate(() => document.getElementById('app').dataset.screen)) === 'home', 'back button returns home');
  check((await page.textContent('#home-trace-badge')).includes('5/120'), 'home tracing badge shows 5/120 collected stars');
  check((await page.textContent('#home-trace-cta')) === '이어서 쓰기', 'home tracing CTA says continue after playing');

  const dl = await newPage({ width: 1440, height: 900 }, '?start=trace:cons-first:0&lang=ko');
  await dl.page.waitForTimeout(500);
  check((await traceState(dl.page)).ch === 'ㄱ' && (await dl.page.textContent('#trace-course-title')) === '여명의 닿소리', 'deep link start=trace:cons-first:0 opens ㄱ in the consonant course');
  check((await dl.page.evaluate(() => document.getElementById('app').dataset.theme)) === 'dawn', 'consonant course uses the dawn theme');
  check((await dl.page.textContent('#trace-tip')).includes('가로로 쭉'), 'consonant tip explains ㄱ');
  check((await dl.page.textContent('#trace-glyph-name')).includes('기역'), 'stage names ㄱ as 기역');
  check(dl.errors.length === 0, 'no console errors on tracing deep link');
  await dl.ctx.close();
  check(errors.length === 0, 'no console errors in scenario 9' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await ctx.close();
}

// ---------------------------------------------------------------------------
console.log('Scenario 10: 별길 따라쓰기 — tablet/phone touch tracing, palm rejection, layout');
{
  const { ctx, page, errors } = await newTouchPage({ width: 820, height: 1180 }, '?start=trace:vowel-first:0&lang=ko');
  await page.waitForTimeout(500);
  const ov = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(ov <= 1, 'tablet portrait trace: no horizontal overflow');
  const geo = await page.evaluate(() => {
    const r = (s) => {
      const el = document.querySelector(s);
      return el ? el.getBoundingClientRect() : { width: 0, height: 0, left: 0, right: 0, top: 0, bottom: 0 };
    };
    const rail = r('#trace-rail');
    const cv = r('#trace-canvas');
    const letters = document.getElementById('trace-letters');
    return { railH: rail.height, railW: rail.width, cvW: cv.width, cvH: cv.height, scrollable: letters.scrollWidth > letters.clientWidth + 2, iw: innerWidth, ih: innerHeight };
  });
  check(geo.railH < 130 && geo.railW > 600, `tablet portrait: course tabs + letters collapse into a top strip (${Math.round(geo.railW)}×${Math.round(geo.railH)})`);
  check(geo.scrollable, 'tablet portrait: letter strip scrolls horizontally');
  check(geo.cvW > 700 && geo.cvH > 400, `tablet portrait: canvas is large enough for finger tracing (${Math.round(geo.cvW)}×${Math.round(geo.cvH)})`);
  const cdp = await ctx.newCDPSession(page);
  const p0 = await tracePoints(page, 0, 26);
  const bow = { x: geo.iw - 60, y: geo.ih - 120 };
  await touchStroke(cdp, p0, bow);
  await page.waitForTimeout(200);
  let S = await traceState(page);
  check(S.completed.length === 1 && S.stroke === 1 && S.off === 0, 'tablet touch drag completes stroke 1 while a second finger is ignored (palm rejection)');
  const p1 = await tracePoints(page, 1, 26);
  await touchStroke(cdp, p1);
  await page.waitForTimeout(650);
  S = await traceState(page);
  check(S.finished === true && S.stars === 3 && S.assists === 0, 'tablet touch drag finishes ㅏ with three stars');
  check(await page.isVisible('#trace-done'), 'tablet done card is visible after touch trace');
  const doneFit = await page.evaluate(() => {
    const card = document.querySelector('#trace-done .td-card').getBoundingClientRect();
    const next = document.querySelector('#trace-done [data-done="next"]').getBoundingClientRect();
    return { left: card.left, right: card.right, top: card.top, bottom: card.bottom, w: innerWidth, h: innerHeight, nw: next.width, nh: next.height };
  });
  check(doneFit.left >= 0 && doneFit.right <= doneFit.w && doneFit.top >= 0 && doneFit.bottom <= doneFit.h, 'tablet done card fits inside the viewport');
  check(doneFit.nw >= 44 && doneFit.nh >= 44, 'tablet done card buttons meet 44px targets');
  const smallT = await page.evaluate(() =>
    ['#btn-trace-back', '#btn-trace-locale', '#btn-trace-a11y', '#btn-trace-sound', '#btn-trace-prev', '#btn-trace-again', '#btn-trace-whisper', '#btn-trace-demo', '#btn-trace-next', '#trace-letters .t-letter', '#trace-course-tabs .t-tab', '#btn-trace-guide'].filter((s) => {
      const el = document.querySelector(s);
      if (!el) return true;
      const r = el.getBoundingClientRect();
      return r.width < 44 || r.height < 44;
    })
  );
  check(smallT.length === 0, 'tablet trace controls all meet 44px touch targets' + (smallT.length ? ': ' + smallT.join(',') : ''));
  check(errors.length === 0, 'no console errors on tablet tracing' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await ctx.close();

  const ph = await newTouchPage({ width: 390, height: 844 }, '?start=trace:vowel-first:0&lang=ko');
  const pp = ph.page;
  await pp.waitForTimeout(500);
  const pgeo = await pp.evaluate(() => {
    const cv = document.getElementById('trace-canvas').getBoundingClientRect();
    const controls = Array.from(document.querySelectorAll('#screen-trace .trace-controls .btn')).map((el) => {
      const r = el.getBoundingClientRect();
      return { id: el.id, l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height) };
    });
    const tools = Array.from(document.querySelectorAll('#screen-trace .trace-top-tools > *')).filter((el) => getComputedStyle(el).display !== 'none').map((el) => {
      const r = el.getBoundingClientRect();
      return { r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height) };
    });
    const title = document.getElementById('trace-course-title').getBoundingClientRect();
    return { ow: document.documentElement.scrollWidth - innerWidth, cvW: cv.width, cvH: cv.height, controls, tools, titleRight: title.right, titleVisible: title.width > 40, iw: innerWidth };
  });
  check(pgeo.ow <= 1, 'phone trace: no horizontal overflow');
  check(pgeo.cvW > 330 && pgeo.cvH >= 300, `phone trace: stage stays large (${Math.round(pgeo.cvW)}×${Math.round(pgeo.cvH)})`);
  check(pgeo.controls.every((c) => c.l >= 0 && c.r <= pgeo.iw + 0.5), 'phone trace: all five controls stay inside the viewport');
  check(pgeo.controls.every((c) => c.w >= 44 && c.h >= 44), 'phone trace: controls meet 44px targets');
  check(pgeo.tools.every((t) => t.r <= pgeo.iw + 0.5 && t.w >= 44 && t.h >= 44), 'phone trace: header tools fit and meet 44px');
  check(pgeo.titleVisible && pgeo.titleRight <= pgeo.iw, 'phone trace: course title stays visible without truncation');
  const pcdp = await ph.ctx.newCDPSession(pp);
  const q0 = await tracePoints(pp, 0, 22);
  await touchStroke(pcdp, q0);
  await pp.waitForTimeout(120);
  const q1 = await tracePoints(pp, 1, 22);
  await touchStroke(pcdp, q1);
  await pp.waitForTimeout(600);
  const PS = await traceState(pp);
  check(PS.finished === true && PS.stars === 3, 'phone touch drag traces ㅏ to three stars');
  const pdone = await pp.evaluate(() => {
    const c = document.querySelector('#trace-done .td-card').getBoundingClientRect();
    return { l: c.left, r: c.right, t: c.top, b: c.bottom, w: innerWidth, h: innerHeight };
  });
  check(pdone.l >= 0 && pdone.r <= pdone.w && pdone.t >= 0 && pdone.b <= pdone.h, 'phone done card fits inside the viewport');
  check(ph.errors.length === 0, 'no console errors on phone tracing' + (ph.errors.length ? ': ' + ph.errors.join(' | ') : ''));
  await ph.ctx.close();
}

// ---------------------------------------------------------------------------
console.log('Scenario 11: 별길 따라쓰기 — course celebration, next course, GA bridge hooks');
{
  const { ctx, page, errors } = await newPage({ width: 1280, height: 800 }, '?start=trace:vowel-first:0&lang=ko&fast=1');
  await page.waitForTimeout(500);
  let nextClicks = [];
  for (let i = 0; i < 10; i++) {
    await mouseTraceGlyph(page, 8);
    await page.waitForTimeout(260);
    if (i < 9) {
      const hasDone = await page.$('#trace-done:not([hidden]) [data-done="next"]');
      if (hasDone) await hasDone.click();
      else await page.click('#btn-trace-next');
      await page.waitForTimeout(240);
      nextClicks.push(await traceState(page).then((s) => s.ch));
    } else {
      await page.waitForTimeout(2400);
    }
  }
  check(nextClicks.join('') === 'ㅑㅓㅕㅗㅛㅜㅠㅡㅣ', 'tracing each vowel in order advances through the course: ' + nextClicks.join(' '));
  check(await page.isVisible('#trace-celebrate'), 'completing the vowel course opens the celebration overlay');
  const cel = await page.textContent('#trace-celebrate');
  check(cel.includes('새벽 홀소리') && cel.includes('모두 그렸어요'), 'celebration title names the finished course');
  check(cel.includes('별 30 / 30') && (await page.locator('#trace-celebrate .tc-glyph.done').count()) === 10, 'celebration shows all ten glyphs and 30/30 stars');
  check(await page.evaluate(() => !!(window.__garakTTS.last && window.__garakTTS.last.text.includes('새벽 홀소리'))), 'celebration is announced through Chrome TTS');
  check((await page.textContent('#trace-total-stars')) === '30', 'header total reflects 30 stars');
  await page.click('#trace-celebrate [data-cel="next-course"]');
  await page.waitForTimeout(500);
  check(await page.isHidden('#trace-celebrate'), 'next-course closes the celebration');
  check((await traceState(page)).ch === 'ㄱ' && (await traceState(page)).course === 'cons-first', 'next-course opens the consonant course on ㄱ');
  check((await page.evaluate(() => document.getElementById('app').dataset.theme)) === 'dawn', 'theme follows into the consonant course (dawn)');
  check((await page.textContent('#trace-course-tabs .t-tab.active')).includes('0/42'), 'new course tab starts with 0/42 stars');
  await page.click('#trace-course-tabs [data-course="vowel-twins"]');
  await page.waitForTimeout(450);
  const st = await traceState(page);
  check(st.course === 'vowel-twins' && ['ㅐ', 'ㅒ', 'ㅔ', 'ㅖ', 'ㅘ', 'ㅙ', 'ㅚ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅢ'].includes(st.ch), 'course tab switch opens the compound vowel course (' + st.ch + ')');
  check((await page.locator('#trace-letters [data-ch]').count()) === 11, 'compound vowel course lists eleven letters');
  const ga = await page.evaluate(() => {
    const b = window.__GA_TRACE__;
    const snap = b.snapshot();
    const ok = b.restore(JSON.parse(JSON.stringify(snap)));
    const S = b.state();
    return {
      version: b.version,
      ok,
      specCh: b.spec() && b.spec().ch,
      keys: ['reset', 'state', 'status', 'legalActions', 'step', 'progress', 'snapshot', 'restore', 'actionTags', 'phase'].every((k) => k in b),
      status: b.status(),
      phase: b.phase(),
      obs: window.TRACE_ENV.observe(S),
      legal: b.legalActions().map((a) => a.id),
    };
  });
  check(ga.version === 1 && ga.keys && ga.ok && ga.specCh === st.ch, 'window.__GA_TRACE__ v1 bridge exposes the Game-Anything API shape');
  check(ga.legal.includes('trace-down') && ga.legal.includes('demo') && ga.legal.includes('retry') && ga.legal.includes('tip') && ga.legal.includes('wait'), 'trace bridge legal actions cover pointer, demo, retry, tip and idle');
  check(ga.obs.ch === st.ch && ga.obs.strokes === st.strokes && ga.obs.phase === 'trace' && ga.status === 'playing', 'trace observation mirrors live episode state');
  check(errors.length === 0, 'no console errors in scenario 11' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await ctx.close();
}

// ---------------------------------------------------------------------------
console.log('Scenario 12: teacher options — repeat tracing, scaffolds, hint ceiling, course lock, persistence');
{
  const { ctx, page, errors } = await newPage({ width: 1440, height: 900 }, '?lang=ko');
  check((await page.locator('.menu-card').count()) === 9, 'home menu exposes nine cards including teacher options');
  await page.click('.menu-card[data-go="teacher"]');
  await page.waitForSelector('.teacher-modal');
  await page.waitForTimeout(520);
  check((await page.textContent('.teacher-modal .m-title')).includes('교사 옵션'), 'teacher options modal opens from the home card');
  const fit = await page.evaluate(() => {
    const m = document.querySelector('.teacher-modal');
    const r = m.getBoundingClientRect();
    return { top: r.top, bottom: r.bottom, ih: innerHeight, scroll: m.scrollHeight, client: m.clientHeight };
  });
  check(fit.top >= 0 && fit.bottom <= fit.ih && fit.scroll <= fit.client + 2, 'teacher modal fits the desktop viewport without scrolling');
  const tSmall = await page.evaluate(() =>
    Array.from(document.querySelectorAll('.teacher-modal .seg-btn, .teacher-modal .a11y-switch, .teacher-modal .teacher-actions .btn')).filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width < 44 || r.height < 44;
    }).length
  );
  check(tSmall === 0, 'teacher controls all meet 44px touch targets');
  await page.click('[data-teacher-seg="traceRepeatCount"][data-value="3"]');
  check((await page.getAttribute('[data-teacher-toggle="traceRepeat"]', 'aria-checked')) === 'true', 'choosing a repeat count turns repeat tracing on');
  await page.click('[data-teacher-toggle="allowDemo"]');
  await page.click('[data-teacher-seg="hintMaxLevel"][data-value="2"]');
  await page.click('[data-teacher-toggle="lockCourses"]');
  await page.click('.teacher-modal .m-actions [data-close]');
  await page.waitForTimeout(400);
  const savedT = await page.evaluate(() => JSON.parse(localStorage.getItem('garak.save.v1')).settings);
  check(savedT.traceRepeat === true && savedT.traceRepeatCount === 3 && savedT.allowDemo === false && savedT.hintMaxLevel === 2 && savedT.lockCourses === true, 'teacher options persist in garak.save.v1.settings');
  check((await page.textContent('#home-teacher-badge')).includes('반복 3회'), 'home teacher badge summarises repeat practice');

  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__GA_READY__ === true);
  await page.waitForTimeout(300);
  await page.click('.menu-card[data-go="trace"]');
  await page.waitForTimeout(450);
  const ST0 = await traceState(page);
  check(ST0.repeatTarget === 3 && ST0.repeatDone === 0 && ST0.ch === 'ㅏ', 'repeat settings apply to the tracing episode');
  check((await page.textContent('#trace-repeat-chip')).includes('1 / 3'), 'stage shows repeat progress (1 / 3)');
  check((await page.getAttribute('#btn-trace-repeat', 'aria-checked')) === 'true', 'trace repeat switch reflects saved teacher setting');
  check(await page.isDisabled('#btn-trace-demo'), 'teacher option disables the model-stroke button');
  check((await page.locator('.t-tab[data-course="cons-first"]').isDisabled()) === true, 'course order lock disables later courses until the first is complete');

  await mouseTraceGlyph(page, 18);
  await page.waitForTimeout(600);
  check(await page.isVisible('#trace-done'), 'first repetition shows the completion card');
  check((await page.locator('#trace-done [data-done="repeat"]').count()) === 1, 'completion card offers repeat again while repetitions remain');
  check((await page.textContent('#trace-done .td-meta')).includes('반복 1 / 3'), 'completion card shows repetition progress');
  await page.click('#trace-done [data-done="repeat"]');
  await page.waitForTimeout(300);
  let SR = await traceState(page);
  check(SR.finished === false && SR.repeatDone === 1 && SR.repeatTarget === 3, 'repeat action starts the next repetition of the same glyph');
  check((await page.textContent('#trace-repeat-chip')).includes('2 / 3'), 'repeat chip advances to 2 / 3');
  await mouseTraceGlyph(page, 18);
  await page.waitForTimeout(500);
  check((await page.locator('#trace-done [data-done="repeat"]').count()) === 1, 'second repetition still offers repeat again');
  await page.click('#trace-done [data-done="repeat"]');
  await page.waitForTimeout(250);
  await mouseTraceGlyph(page, 18);
  await page.waitForTimeout(500);
  const done3 = await page.textContent('#trace-done');
  check(done3.includes('반복 3 / 3') && done3.includes('반복 완료'), 'third repetition marks the repeat set complete');
  check((await page.locator('#trace-done [data-done="repeat"]').count()) === 0 && (await page.locator('#trace-done [data-done="next"]').count()) === 1, 'repeat button disappears once the repeat target is reached');
  check((await page.evaluate(() => JSON.parse(localStorage.getItem('garak.save.v1')).trace.plays)) === 3, 'all three repetitions are recorded in trace.plays');

  // hint ceiling applies to the puzzle HUD as well
  await page.goto(base + '?lang=ko&start=story:1:0&go=1&seed=7', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__GA_READY__ === true);
  await page.waitForTimeout(350);
  await page.click('#btn-hint');
  await page.waitForTimeout(150);
  await page.click('#btn-hint');
  await page.waitForTimeout(200);
  let PS = await state(page);
  check(PS.hintLevel === 2, 'puzzle hints advance up to the teacher ceiling');
  check((await page.textContent('#hint-badge')).includes('2 / 2'), 'hint badge shows the capped maximum');
  check(await page.isDisabled('#btn-hint'), 'hint button disables at the teacher ceiling instead of revealing the answer seat');
  check((await page.locator('.socket.hinted').count()) === 0, 'capped hints never mark the answer seat');

  // teacher reset + settings reset round-trip
  await page.click('#btn-a11y-play');
  await page.waitForSelector('.a11y-modal');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  check((await page.evaluate(() => document.getElementById('app').dataset.teacherLock)) === 'on', 'app exposes teacher lock state for styling/tests');
  check(errors.length === 0, 'no console errors in scenario 12' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await ctx.close();
}

console.log('\n' + passed + ' checks passed, ' + failures.length + ' failed');
if (failures.length) console.log('FAILURES:\n' + failures.join('\n'));
await browser.close();
process.exit(failures.length ? 1 : 0);
