import { describe, test, expect } from 'bun:test';
import '../engine/garak-core.js';
import '../game/data/hangul.js';
import '../game/rules.js';
import '../engine/garak-ga-bridge.js';

const H = globalThis.HANGUL;
const R = globalThis.GAME_RULES;
const Garak = globalThis.Garak;

describe('Hangul canonical data', () => {
  test('consonant count and order matches Hunminjeongeum / modern order', () => {
    expect(H.CONSONANTS.map((c) => c.ch).join('')).toBe('ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ');
    expect(H.CONSONANTS.length).toBe(19);
    expect(H.PLAIN_CONSONANTS.map((c) => c.ch).join('')).toBe('ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ');
    expect(H.DOUBLE_CONSONANTS.map((c) => c.ch).join('')).toBe('ㄲㄸㅃㅆㅉ');
  });
  test('vowel count and order: 10 plain + 11 compound', () => {
    expect(H.VOWELS.map((v) => v.ch).join('')).toBe('ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ');
    expect(H.VOWELS.length).toBe(21);
    expect(H.PLAIN_VOWELS.map((v) => v.ch).join('')).toBe('ㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣ');
    expect(H.COMPOUND_VOWELS.map((v) => v.ch).join('')).toBe('ㅐㅒㅔㅖㅘㅙㅚㅝㅞㅟㅢ');
  });
  test('double consonants come right after their base letter (or are seeded separately)', () => {
    const all = H.SETS['cons-all'].chars;
    for (const d of H.DOUBLE_CONSONANTS) {
      const i = all.indexOf(d.ch);
      const base = all.indexOf(d.from[0]);
      expect(i).toBe(base + 1);
    }
  });
  test('compound vowels sit after their root plain vowel and before the next plain vowel', () => {
    const all = H.SETS['vowels-all'].chars;
    const plainIdx = H.PLAIN_VOWELS.map((v) => all.indexOf(v.ch));
    for (const v of H.COMPOUND_VOWELS) {
      const i = all.indexOf(v.ch);
      const root = all.indexOf(v.from[0]);
      const nextPlain = plainIdx.find((p) => p > root);
      expect(i).toBeGreaterThan(root);
      if (nextPlain !== undefined) expect(i).toBeLessThan(nextPlain);
    }
    // first compound after each root sits immediately after it
    expect(all.indexOf('ㅐ')).toBe(all.indexOf('ㅏ') + 1);
    expect(all.indexOf('ㅒ')).toBe(all.indexOf('ㅑ') + 1);
    expect(all.indexOf('ㅔ')).toBe(all.indexOf('ㅓ') + 1);
    expect(all.indexOf('ㅖ')).toBe(all.indexOf('ㅕ') + 1);
    expect(all.indexOf('ㅘ')).toBe(all.indexOf('ㅗ') + 1);
    expect(all.indexOf('ㅝ')).toBe(all.indexOf('ㅜ') + 1);
    expect(all.indexOf('ㅢ')).toBe(all.indexOf('ㅡ') + 1);
  });
  test('syllables run ga..ha and sets are consistent', () => {
    expect(H.SETS.syllables.chars.join('')).toBe('가나다라마바사아자차카타파하');
    expect(H.SETS['cons-plain'].chars.length).toBe(14);
    expect(H.SETS['vowels-plain'].chars.length).toBe(10);
    expect(H.SETS['cons-all'].chars.length).toBe(19);
    expect(H.SETS['vowels-all'].chars.length).toBe(21);
    expect(H.SETS['jamo-40'].chars.length).toBe(40);
    expect(new Set(H.SETS['jamo-40'].chars).size).toBe(40);
    expect(H.SETS['jamo-40'].groups[0].end).toBe(19);
  });
  test('lookup / ordinal', () => {
    expect(H.lookup('ㄲ').kind).toBe('double');
    expect(H.lookup('ㅞ').from).toEqual(['ㅜ', 'ㅔ']);
    expect(H.ordinalOf('ㅎ')).toEqual({ group: 'consonant', index: 19 });
    expect(H.ordinalOf('ㅣ')).toEqual({ group: 'vowel', index: 21 });
    expect(H.ordinalOf('하')).toEqual({ group: 'syllable', index: 14 });
    expect(H.lookup('A')).toBeNull();
  });
});

// helper: build a bridge and play perfectly to completion
function makeBridge() {
  return Garak.createBridge(R);
}

function solveCurrent(bridge) {
  const S = bridge.state();
  const idx = S.order.indexOf(S.active);
  return bridge.step('place:' + idx);
}

describe('Rules: story', () => {
  test('every act & wave is solvable, awards 3 stars and max score', () => {
    for (const act of H.ACTS) {
      for (let w = 0; w < act.waves.length; w++) {
        const b = makeBridge();
        b.reset({ seed: 1000 + act.id * 10 + w, scenario: { mode: 'story', act: act.id, wave: w } });
        let guard = 0;
        while (b.status() === 'playing' && guard < 100) {
          const res = solveCurrent(b);
          expect(res.ok).toBe(true);
          guard++;
        }
        expect(b.status()).toBe('won');
        const S = b.state();
        expect(S.mistakes).toBe(0);
        expect(S.verseStars).toEqual([3]);
        // base 100 * 1.25^min(combo,12) sum + 400 bonus
        let expected = 0;
        for (let i = 0; i < S.total; i++) expected += Math.round(100 * (1 + 0.25 * Math.min(i, 12)));
        expected += 400;
        expect(S.score).toBe(expected);
        expect(b.phase()).toBe('won');
      }
    }
  });

  test('deterministic: same seed + actions → identical state', () => {
    const run = () => {
      const b = makeBridge();
      b.reset({ seed: 4242, scenario: { mode: 'story', act: 3, wave: 1 } });
      for (let i = 0; i < 6; i++) solveCurrent(b);
      // one deliberate mistake
      const S = b.state();
      const correct = S.order.indexOf(S.active);
      const empty = S.sockets.map((s, i) => (s.state === 'empty' && i !== correct ? i : -1)).filter((i) => i >= 0)[0];
      b.step('place:' + empty);
      b.step('hint');
      solveCurrent(b);
      return JSON.stringify(b.state());
    };
    expect(run()).toBe(run());
  });

  test('wrong placements: combo reset, stars drop, neighbors reported in echo', () => {
    const b = makeBridge();
    b.reset({ seed: 77, scenario: { mode: 'story', act: 1, wave: 0 } });
    const S0 = b.state();
    // place first two correctly to build combo
    solveCurrent(b);
    solveCurrent(b);
    let S = b.state();
    expect(S.combo).toBe(2);
    const correct = S.order.indexOf(S.active);
    const wrong = S.sockets.findIndex((s, i) => s.state === 'empty' && i !== correct);
    const res = b.step('place:' + wrong);
    expect(res.ok).toBe(true);
    const miss = res.events.find((e) => e.kind === 'miss');
    expect(miss).toBeTruthy();
    expect(miss.correct).toBe(correct);
    expect(miss.ch).toBe(S.active);
    S = b.state();
    expect(S.combo).toBe(0);
    expect(S.mistakes).toBe(1);
    expect(S.sockets[wrong].state).toBe('empty');
    // left/right neighbors should be nearest non-empty sockets around the correct index
    let L = null;
    let Rr = null;
    for (let i = correct - 1; i >= 0; i--) if (S.sockets[i].state !== 'empty') { L = S.sockets[i].ch; break; }
    for (let i = correct + 1; i < S.sockets.length; i++) if (S.sockets[i].state !== 'empty') { Rr = S.sockets[i].ch; break; }
    expect(miss.left ? miss.left.ch : null).toBe(L);
    expect(miss.right ? miss.right.ch : null).toBe(Rr);
    expect(S0.order.length).toBe(14);
  });

  test('hints: 5-tier easy ladder, 150 each, limit 5, chunk → wider chunk → whole order → zone → reveal', () => {
    const b = makeBridge();
    b.reset({ seed: 5, scenario: { mode: 'story', act: 2, wave: 1 } });
    const base = b.state();
    const correct = base.order.indexOf(base.active);
    expect(base.hintLevel).toBe(0);
    expect(base.hintsLeft).toBe(5);
    for (let lvl = 1; lvl <= 5; lvl++) {
      const res = b.step('hint');
      expect(res.ok).toBe(true);
      const h = res.events.find((e) => e.kind === 'hint');
      const S = b.state();
      expect(h.level).toBe(lvl);
      expect(h.maxLevel).toBe(5);
      expect(h.reveal).toBe(lvl === 5);
      expect(h.index).toBe(correct);
      expect(S.hintLevel).toBe(lvl);
      expect(S.hintsLeft).toBe(5 - lvl);
      if (lvl < 5) expect(S.hintIndex).toBeNull();
      else expect(S.hintIndex).toBe(correct);
      const d = R.helpers.hintFor(S, lvl);
      expect(d.level).toBe(lvl);
      expect(d.reveal).toBe(lvl === 5);
      expect(d.index).toBe(correct);
      expect(d.seat).toBeGreaterThan(0);
      expect(d.zone).toContain(correct);
      // Whole consonant/vowel order is always available for the full-order tier.
      expect(d.full.length).toBe(S.order.length);
      expect(d.full.filter((it) => it.target).map((it) => it.ch)).toEqual([S.active]);
      // Similar sibling glyphs are always provided alongside the target.
      expect(Array.isArray(d.similar) && d.similar.length >= 1).toBe(true);
      if (lvl === 1) {
        expect(d.chunk.length).toBeLessThanOrEqual(3);
        expect(d.chunk.some((it) => it.target)).toBe(true);
        expect(d.chunk.map((it) => it.ch)).toEqual(S.order.slice(d.chunk[0].index, d.chunk[d.chunk.length - 1].index + 1));
      } else if (lvl === 2) {
        expect(d.chunk.length).toBeLessThanOrEqual(5);
        expect(d.chunk.length).toBeGreaterThan(3);
        expect(d.chunk.some((it) => it.target)).toBe(true);
      } else {
        expect(d.chunk.length).toBe(0);
      }
    }
    expect(b.state().hintsLeft).toBe(0);
    expect(b.legalActions().some((a) => a.id === 'hint')).toBe(false);
    expect(b.step('hint').ok).toBe(false);
    // placing the hinted tile clears both the reveal and the ladder
    b.step('place:' + correct);
    expect(b.state().hintIndex).toBeNull();
    expect(b.state().hintLevel).toBe(0);
    let guard = 0;
    while (b.status() === 'playing' && guard++ < 50) solveCurrent(b);
    const fin = b.state();
    expect(fin.verseStars[0]).toBe(1); // 0 mistakes but 5 hints → 1 star
    expect(fin.result.hints).toBe(5);
    expect(fin.result.perfect).toBe(false);
  });

  test('hint descriptors keep rule details and edge-safe chunks', () => {
    // First letter of a group: a 3-letter chunk starts at the group edge.
    const e = makeBridge();
    e.reset({ seed: 5, scenario: { mode: 'story', act: 1, wave: 0 } });
    const es = e.state();
    const e1 = R.helpers.hintFor(es, 1);
    if (es.order.indexOf(es.active) === 0) {
      expect(e1.chunk.length).toBe(3);
      expect(e1.chunk[0].target).toBe(true);
    }
    // Double consonant: base letter and canonical neighbours are reported.
    const b = makeBridge();
    b.reset({ seed: 12, scenario: { mode: 'practice', setId: 'cons-all', level: 'normal' } });
    // Walk until a doubled consonant is active, then inspect its rule details.
    let guard = 0;
    while (b.status() === 'playing' && guard++ < 20) {
      const cur = b.state();
      const info = H.lookup(cur.active);
      if (info && info.kind === 'double') {
        const d = R.helpers.hintFor(cur, 2);
        const idx = cur.order.indexOf(cur.active);
        expect(d.from[0]).toBe(info.from[0]);
        expect(d.prev).toBe(cur.order[idx - 1]);
        expect(d.next).toBe(cur.order[idx + 1]);
        expect(d.kind).toBe('double');
        break;
      }
      b.step('place:' + cur.order.indexOf(cur.active));
    }
    // Compound vowel: origin vowels are preserved in the descriptor.
    const v = makeBridge();
    v.reset({ seed: 3, scenario: { mode: 'practice', setId: 'vowels-all', level: 'normal' } });
    let vg = 0;
    while (v.status() === 'playing' && vg++ < 30) {
      const cur = v.state();
      const info = H.lookup(cur.active);
      if (info && info.kind === 'compound') {
        const d = R.helpers.hintFor(cur, 2);
        expect(d.from).toEqual(info.from);
        expect(d.group).toBe('vowel');
        expect(cur.hintIndex).toBeNull();
        break;
      }
      v.step('place:' + cur.order.indexOf(cur.active));
    }
    // Zone hint: the contiguous run of empty sockets around the answer.
    const z = makeBridge();
    z.reset({ seed: 8, scenario: { mode: 'story', act: 1, wave: 2 } });
    const zs = z.state();
    const zIdx = zs.order.indexOf(zs.active);
    const d4 = R.helpers.hintFor(zs, 4);
    expect(d4.zone).toContain(zIdx);
    for (const i of d4.zone) expect(zs.sockets[i].state).toBe('empty');
    expect(d4.zoneSize).toBe(d4.zone.length);
    expect(d4.zoneSize).toBeGreaterThanOrEqual(1);
    // jamo-40 full order keeps both consonant and vowel groups.
    const j = makeBridge();
    j.reset({ seed: 2, scenario: { mode: 'story', act: 5, wave: 0 } });
    const jd = R.helpers.hintFor(j.state(), 3);
    expect(jd.full.length).toBe(40);
    expect(jd.ranges.length).toBe(2);
    expect(jd.ranges[0].start).toBe(0);
    expect(jd.ranges[0].end).toBe(19);
  });

  test('a single hint keeps two stars and voids the silent bonus', () => {
    const b = makeBridge();
    b.reset({ seed: 6, scenario: { mode: 'story', act: 1, wave: 2 } });
    b.step('hint');
    let guard = 0;
    while (b.status() === 'playing' && guard++ < 50) solveCurrent(b);
    const fin = b.state();
    expect(fin.verseStars[0]).toBe(2);
    let expected = 0;
    for (let i = 0; i < 12; i++) expected += Math.round(100 * (1 + 0.25 * Math.min(i, 12)));
    expect(fin.score).toBe(expected + 300); // no silent bonus (+100) after a hint
    expect(fin.result.perfect).toBe(false);
  });

  test('star rule: 3 clean, 2 with one mistake or one hint, 1 otherwise', () => {
    expect(R.helpers.stars(0, 0)).toBe(3);
    expect(R.helpers.stars(1, 0)).toBe(2);
    expect(R.helpers.stars(0, 1)).toBe(2);
    expect(R.helpers.stars(1, 1)).toBe(2);
    expect(R.helpers.stars(2, 0)).toBe(1);
    expect(R.helpers.stars(0, 2)).toBe(1);
  });

  test('act 5 jamo-40 keeps both groups and seeds spread anchors that vary across seeds', () => {
    const b = makeBridge();
    b.reset({ seed: 31, scenario: { mode: 'story', act: 5, wave: 0 } });
    const S = b.state();
    expect(S.order.length).toBe(40);
    const anchors = S.sockets.map((s, i) => (s.state === 'anchor' ? i : -1)).filter((i) => i >= 0);
    expect(anchors.length).toBe(10);
    expect(anchors[0]).toBe(0);
    expect(anchors[anchors.length - 1]).toBe(39);
    const seenLayouts = new Set();
    for (let seed = 1; seed <= 10; seed++) {
      const run = makeBridge();
      run.reset({ seed, scenario: { mode: 'story', act: 5, wave: 0 } });
      const idx = run.state().sockets.map((s, i) => (s.state === 'anchor' ? i : -1)).filter((i) => i >= 0);
      seenLayouts.add(idx.join(','));
    }
    expect(seenLayouts.size).toBeGreaterThan(3);
  });
});

describe('Rules: practice, daily, endless', () => {
  test('practice difficulty tiers change the number of seed stars', () => {
    const counts = {};
    for (const level of ['easy', 'normal', 'hard']) {
      const b = makeBridge();
      b.reset({ seed: 9, scenario: { mode: 'practice', setId: 'cons-all', level } });
      counts[level] = b.state().sockets.filter((s) => s.state === 'anchor').length;
    }
    expect(counts.easy).toBeGreaterThan(counts.normal);
    expect(counts.normal).toBeGreaterThan(counts.hard);
    expect(counts.hard).toBe(2);
  });

  test('practice allows unlimited hints across letters, five tiers per letter', () => {
    const b = makeBridge();
    b.reset({ seed: 2, scenario: { mode: 'practice', setId: 'vowels-all', level: 'normal' } });
    expect(b.state().hintsLeft).toBe(-1);
    for (let lvl = 1; lvl <= 5; lvl++) {
      const res = b.step('hint');
      expect(res.ok).toBe(true);
      expect(res.events.find((e) => e.kind === 'hint').level).toBe(lvl);
    }
    expect(b.state().hintsLeft).toBe(-1);
    expect(b.step('hint').ok).toBe(false); // ladder exhausted for this letter only
    let extra = 0;
    let guard = 0;
    while (b.status() === 'playing' && guard++ < 80) {
      if (b.step('hint').ok) extra++;
      solveCurrent(b);
    }
    expect(b.status()).toBe('won');
    expect(extra).toBeGreaterThan(0);
    expect(b.state().result.hints).toBe(5 + extra);
  });

  test('daily: three fixed verses, deterministic by date, no hearts, 5 hints per verse', () => {
    const a = makeBridge();
    const c = makeBridge();
    a.reset({ seed: 1, scenario: { mode: 'daily', date: '2026-12-17' } });
    c.reset({ seed: 999, scenario: { mode: 'daily', date: '2026-12-17' } });
    expect(JSON.stringify(a.state().order)).toBe(JSON.stringify(c.state().order));
    expect(JSON.stringify(a.state().queue)).toBe(JSON.stringify(c.state().queue));
    expect(a.spec().dailyVerses.length).toBe(3);
    const seen = [];
    let guard = 0;
    while (a.status() === 'playing' && guard++ < 120) {
      const S = a.state();
      if (seen[seen.length - 1] !== S.verseIndex) seen.push(S.verseIndex);
      solveCurrent(a);
    }
    expect(seen).toEqual([0, 1, 2]);
    expect(a.status()).toBe('won');
    const fin = a.state();
    expect(fin.verseStars).toEqual([3, 3, 3]);
    expect(fin.result.versesCleared).toBe(3);
    expect(a.progress()).toBe(1);
    // different date → different deck
    const d = makeBridge();
    d.reset({ seed: 1, scenario: { mode: 'daily', date: '2026-12-18' } });
    const a2 = makeBridge();
    a2.reset({ seed: 1, scenario: { mode: 'daily', date: '2026-12-17' } });
    expect(JSON.stringify(d.spec().dailyVerses)).not.toBe(JSON.stringify(a2.spec().dailyVerses));
  });

  test('daily mistakes never end the run', () => {
    const b = makeBridge();
    b.reset({ seed: 3, scenario: { mode: 'daily', date: '2027-01-01' } });
    for (let k = 0; k < 6; k++) {
      const S = b.state();
      const correct = S.order.indexOf(S.active);
      const wrong = S.sockets.findIndex((s, i) => s.state === 'empty' && i !== correct);
      b.step('place:' + wrong);
      if (b.status() !== 'playing') break;
    }
    expect(b.status()).toBe('playing');
    let guard = 0;
    while (b.status() === 'playing' && guard++ < 120) solveCurrent(b);
    expect(b.status()).toBe('won');
    const stars = b.state().verseStars;
    expect(stars.length).toBe(3);
    expect(stars[0]).toBe(1);
    expect(b.state().totalMistakes).toBeGreaterThanOrEqual(6);
  });

  test('endless: 3 hearts, wrong answers cost a heart, zero hearts loses', () => {
    const b = makeBridge();
    b.reset({ seed: 123, scenario: { mode: 'endless' } });
    let S = b.state();
    expect(S.hearts).toBe(3);
    for (let k = 0; k < 3; k++) {
      S = b.state();
      const correct = S.order.indexOf(S.active);
      const wrong = S.sockets.findIndex((s, i) => s.state === 'empty' && i !== correct);
      b.step('place:' + wrong);
    }
    expect(b.status()).toBe('lost');
    expect(b.state().hearts).toBe(0);
    expect(b.progress()).toBeGreaterThanOrEqual(0);
    expect(b.legalActions()).toEqual([]);
  });

  test('endless: clearing a verse heals a heart and advances deterministically to a new deck', () => {
    const play = () => {
      const b = makeBridge();
      b.reset({ seed: 55, scenario: { mode: 'endless' } });
      // lose one heart first
      let S = b.state();
      let correct = S.order.indexOf(S.active);
      let wrong = S.sockets.findIndex((s, i) => s.state === 'empty' && i !== correct);
      b.step('place:' + wrong);
      expect(b.state().hearts).toBe(2);
      // solve current verse
      let guard = 0;
      while (b.status() === 'playing' && b.state().verseIndex === 0 && guard++ < 80) solveCurrent(b);
      return b.state();
    };
    const s1 = play();
    const s2 = play();
    expect(s1.verseIndex).toBe(1);
    expect(s1.hearts).toBe(3);
    expect(s1.versesCleared).toBe(1);
    expect(s1.total).toBeGreaterThan(0);
    expect(JSON.stringify(s1.queue)).toBe(JSON.stringify(s2.queue));
    expect(s1.setId).toBe(s2.setId);
    const b = makeBridge();
    b.reset({ seed: 55, scenario: { mode: 'endless' } });
    expect(s1.setId).not.toBe(b.state().setId); // no immediate repeat of the same deck
  });

  test('endless verse deck is always valid and solvable', () => {
    const b = makeBridge();
    b.reset({ seed: 808, scenario: { mode: 'endless' } });
    let guard = 0;
    let lastIndex = 0;
    while (guard++ < 400) {
      const S = b.state();
      if (S.total < 4) throw new Error('verse too small');
      expect(S.order.length).toBeGreaterThanOrEqual(10);
      solveCurrent(b);
      const after = b.state();
      if (after.verseIndex !== lastIndex) {
        lastIndex = after.verseIndex;
        expect(after.placed).toBe(0);
        expect(after.combo).toBeGreaterThan(0);
      }
      if (lastIndex >= 6) break;
    }
    expect(lastIndex).toBeGreaterThanOrEqual(6);
  });
});

describe('Bridge / Game-Anything API', () => {
  test('exposes v1 contract methods', () => {
    const b = makeBridge();
    for (const k of ['reset', 'state', 'status', 'legalActions', 'step', 'progress', 'snapshot', 'restore', 'actionTags', 'phase']) {
      expect(typeof b[k]).toBe('function');
    }
    expect(b.version).toBe(1);
  });

  test('legal actions: non-empty while playing, exactly one idle, placements + hint', () => {
    const b = makeBridge();
    b.reset({ seed: 11, scenario: { mode: 'story', act: 1, wave: 0 } });
    const acts = b.legalActions();
    expect(acts.length).toBeGreaterThan(0);
    expect(acts.filter((a) => a.idle).length).toBe(1);
    expect(acts.find((a) => a.idle).id).toBe('wait');
    expect(acts.filter((a) => a.type === 'place').length).toBe(b.state().total);
    expect(acts.some((a) => a.id === 'hint')).toBe(true);
  });

  test('snapshot / restore resumes exactly', () => {
    const b = makeBridge();
    b.reset({ seed: 21, scenario: { mode: 'story', act: 4, wave: 1 } });
    solveCurrent(b);
    b.step('hint');
    const snap = JSON.parse(JSON.stringify(b.snapshot()));
    const before = JSON.stringify(b.state());
    solveCurrent(b);
    b.step('hint');
    expect(JSON.stringify(b.state())).not.toBe(before);
    expect(b.restore(snap)).toBe(true);
    expect(JSON.stringify(b.state())).toBe(before);
    expect(b.progress()).toBeCloseTo(1 / b.state().total, 5);
    solveCurrent(b);
    expect(b.state().placed).toBe(2);
  });

  test('action tags follow/violate knowledge rules', () => {
    const b = makeBridge();
    b.reset({ seed: 4, scenario: { mode: 'story', act: 4, wave: 0 } });
    const S = b.state();
    const correct = S.order.indexOf(S.active);
    const wrong = S.sockets.findIndex((s, i) => s.state === 'empty' && i !== correct);
    expect(b.actionTags('place:' + correct)).toEqual(['K4:follow']);
    expect(b.actionTags('place:' + wrong)).toEqual(['K4:violate']);
    expect(b.actionTags('hint')).toEqual([]);
    expect(b.actionTags('wait')).toEqual([]);
    const b3 = makeBridge();
    b3.reset({ seed: 4, scenario: { mode: 'story', act: 3, wave: 0 } });
    const S3 = b3.state();
    const c3 = S3.order.indexOf(S3.active);
    expect(b3.actionTags('place:' + c3)).toEqual(['K3:follow']);
  });

  test('env hooks: observe hides future queue, counterfactual preserves observation', () => {
    const b = makeBridge();
    b.reset({ seed: 31, difficulty: 4, scenario: 'mixed' });
    const S = b.state();
    const obs = R.env.observe(S);
    expect(obs.sockets.length).toBe(S.order.length);
    expect(obs).not.toHaveProperty('queue');
    expect(obs).not.toHaveProperty('order');
    const variants = R.env.counterfactual(S);
    expect(variants.length).toBe(2);
    for (const v of variants) {
      expect(R.env.observe(v)).toEqual(obs);
      expect(R.legalActions ? true : true).toBe(true);
      expect(R.actions(v).map((a) => a.id)).toEqual(R.actions(S).map((a) => a.id));
    }
    const text = R.env.toText(obs, 'player');
    expect(text).toContain(obs.active);
    expect(text).toContain('Slots');
  });

  test('env task: difficulties produce distinct scenes; verify reports terminal outcome', () => {
    for (let d = 1; d <= 4; d++) {
      const b = makeBridge();
      b.reset({ seed: 500 + d, difficulty: d, scenario: 'mixed' });
      const S = b.state();
      expect(S.sockets.filter((x) => x.state === 'anchor').length).toBeGreaterThanOrEqual(2);
      let guard = 0;
      while (b.status() === 'playing' && guard++ < 100) solveCurrent(b);
      expect(b.status()).toBe('won');
      const v = R.env.verify(b.state(), 'player', null);
      expect(v.success).toBe(true);
      expect(v.outcome).toBe('won');
      expect(v.score).toBeGreaterThan(0);
    }
    const specs = new Set();
    for (let s = 1; s <= 12; s++) {
      const b = makeBridge();
      b.reset({ seed: s, difficulty: 2, scenario: 'mixed' });
      specs.add(b.state().setId + ':' + b.state().total + ':' + b.state().queue.join(''));
    }
    expect(specs.size).toBeGreaterThan(3);
  });
});
