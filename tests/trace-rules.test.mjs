// 별길 따라쓰기 — pure rules, stroke data, bridge, env and all 40 glyphs.
import { describe, test, expect } from 'bun:test';
import '../engine/garak-core.js';
import '../game/data/hangul.js';
import '../game/data/jamo-strokes.js';
import '../game/trace-rules.js';

const { JAMO_STROKES: J, TRACE_RULES: R, createTraceBridge, HANGUL: H } = globalThis;
const env = R.env;

function newBridge(desc) {
  const b = createTraceBridge(R);
  b.reset(Object.assign({ seed: 7 }, desc || {}));
  return b;
}

// Trace the current stroke by walking the engine's own stroke samples, like a finger would.
function traceStroke(b, opts) {
  const o = opts || {};
  const S = b.state();
  const ch = S.ch;
  const si = S.stroke;
  const c = R.helpers.strokeCache(ch)[si];
  const step = o.step || 0.025;
  const jitter = o.jitter || 0;
  const offEvery = o.offEvery || 0;
  const startJitter = o.startJitter || 0;
  const res = [];
  res.push(b.step({ type: 'trace', event: 'down', x: c.start.x + startJitter, y: c.start.y + startJitter }));
  let k = 0;
  for (let t = step; t <= 1.0001; t += step) {
    const p = R.helpers.pointAt(ch, si, Math.min(1, t));
    let x = p.x;
    let y = p.y;
    if (jitter) {
      // perpendicular-ish wobble that still stays inside the tolerance band
      const w = Math.sin(k * 1.7) * jitter;
      x += w;
      y += Math.cos(k * 1.3) * jitter * 0.6;
    }
    if (offEvery && k > 0 && k % offEvery === 0) {
      res.push(b.step({ type: 'trace', event: 'move', x: p.x + 40, y: p.y + 40 }));
    }
    res.push(b.step({ type: 'trace', event: 'move', x, y }));
    k++;
    if (b.state().finished) break;
  }
  res.push(b.step({ type: 'trace', event: 'up', x: 0, y: 0 }));
  return res;
}

function traceGlyph(b, opts) {
  let guard = 0;
  while (b.status() === 'playing' && guard++ < 20) traceStroke(b, opts);
  return b.state();
}

describe('jamo stroke data (필순)', () => {
  test('40 jamo in four courses, canonical order preserved', () => {
    expect(J.total).toBe(40);
    expect(J.allChars().length).toBe(40);
    expect(new Set(J.allChars()).size).toBe(40);
    expect(J.COURSES.map((c) => c.id)).toEqual(['vowel-first', 'cons-first', 'cons-twins', 'vowel-twins']);
    expect(J.COURSES.map((c) => c.chars.length)).toEqual([10, 14, 5, 11]);
    const vowelsPlain = H.VOWELS.filter((v) => v.kind === 'plain').map((v) => v.ch);
    const consPlain = H.CONSONANTS.filter((c) => c.kind === 'plain').map((c) => c.ch);
    const doubles = H.CONSONANTS.filter((c) => c.kind === 'double').map((c) => c.ch);
    const compounds = H.VOWELS.filter((v) => v.kind === 'compound').map((v) => v.ch);
    expect(J.course('vowel-first').chars).toEqual(vowelsPlain);
    expect(J.course('cons-first').chars).toEqual(consPlain);
    expect(J.course('cons-twins').chars).toEqual(doubles);
    expect(J.course('vowel-twins').chars).toEqual(compounds);
    for (const ch of J.allChars()) {
      const g = J.glyph(ch);
      expect(g.course).toBe(J.courseOf(ch).id);
      expect(g.theme).toBe(J.courseOf(ch).theme);
      expect(R.helpers.strokeCountOf(ch)).toBe(g.strokes.length);
    }
  });

  const KINDS = new Set(['v', 'h', 'tickR', 'tickL', 'tickU', 'tickD', 'bentRD', 'bentDR', 'bentDL', 'midRL', 'slantL', 'slantR', 'topTick', 'circle']);

  test('every stroke is a valid centre line inside the 100 × 100 box', () => {
    for (const ch of J.allChars()) {
      const g = J.glyph(ch);
      expect(g.strokes.length).toBeGreaterThanOrEqual(1);
      for (const st of g.strokes) {
        expect(KINDS.has(st.kind)).toBe(true);
        expect(st.pts.length).toBeGreaterThanOrEqual(2);
        for (const [x, y] of st.pts) {
          expect(Number.isFinite(x) && Number.isFinite(y)).toBe(true);
          expect(x).toBeGreaterThanOrEqual(0);
          expect(x).toBeLessThanOrEqual(100);
          expect(y).toBeGreaterThanOrEqual(0);
          expect(y).toBeLessThanOrEqual(100);
        }
        const cache = R.helpers.strokeCache(ch)[g.strokes.indexOf(st)];
        expect(cache.length).toBeGreaterThan(18);
        expect(cache.samples.length).toBeGreaterThan(150);
      }
    }
  });

  test('textbook stroke counts and stroke-order families', () => {
    const counts = {};
    for (const ch of J.allChars()) counts[ch] = J.glyph(ch).strokes.length;
    // Vowels: ㅡ ㅣ 1획 · ㅏ ㅓ ㅗ ㅜ 2획 · ㅑ ㅕ ㅛ ㅠ 3획
    expect([counts['ㅡ'], counts['ㅣ']]).toEqual([1, 1]);
    expect(['ㅏ', 'ㅓ', 'ㅗ', 'ㅜ'].map((c) => counts[c])).toEqual([2, 2, 2, 2]);
    expect(['ㅑ', 'ㅕ', 'ㅛ', 'ㅠ'].map((c) => counts[c])).toEqual([3, 3, 3, 3]);
    // Consonants: ㄱ ㄴ ㅇ 1획 · ㄷ ㅅ ㅈ ㅋ 2획 · ㄹ ㅁ ㅊ ㅌ ㅎ 3획 · ㅂ ㅍ 4획
    expect(['ㄱ', 'ㄴ', 'ㅇ'].map((c) => counts[c])).toEqual([1, 1, 1]);
    expect(['ㄷ', 'ㅅ', 'ㅈ', 'ㅋ'].map((c) => counts[c])).toEqual([2, 2, 2, 2]);
    expect(['ㄹ', 'ㅁ', 'ㅊ', 'ㅌ', 'ㅎ'].map((c) => counts[c])).toEqual([3, 3, 3, 3, 3]);
    expect(['ㅂ', 'ㅍ'].map((c) => counts[c])).toEqual([4, 4]);
    // Doubles are written twice: ㄲ 2 · ㄸ 4 · ㅃ 8 · ㅆ 4 · ㅉ 4
    expect(['ㄲ', 'ㄸ', 'ㅃ', 'ㅆ', 'ㅉ'].map((c) => counts[c])).toEqual([2, 4, 8, 4, 4]);
    // Compound vowels = left component then right component
    expect(['ㅐ', 'ㅒ', 'ㅔ', 'ㅖ', 'ㅘ', 'ㅙ', 'ㅚ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅢ'].map((c) => counts[c])).toEqual([3, 4, 3, 4, 4, 5, 3, 4, 5, 3, 2]);
    // Order families (top→bottom, left→right; bent single strokes)
    const kinds = (ch) => J.glyph(ch).strokes.map((s) => s.kind);
    expect(kinds('ㄱ')).toEqual(['bentRD']);
    expect(kinds('ㄴ')).toEqual(['bentDR']);
    expect(kinds('ㄷ')).toEqual(['h', 'bentDR']);
    expect(kinds('ㄹ')).toEqual(['bentRD', 'h', 'bentDR']);
    // ㄹ middle horizontal stroke runs left-to-right just like pencil handwriting.
    const rMid = J.glyph('ㄹ').strokes[1];
    expect(rMid.pts[1][0]).toBeGreaterThan(rMid.pts[0][0]);
    expect(rMid.pts[1][1]).toBe(rMid.pts[0][1]);
    // ㅌ vertical side connects cleanly from top bar (y=18) down to bottom.
    expect(J.glyph('ㅌ').strokes[2].pts[0][1]).toBe(18);
    // ㅢ puts ㅡ on the left and ㅣ on the right (never a cross).
    expect(J.glyph('ㅢ').strokes[0].pts[1][0]).toBeLessThan(J.glyph('ㅢ').strokes[1].pts[0][0]);
    // ㅝ, ㅞ, ㅟ keep ㅜ's bar to the left of the right vertical stem.
    expect(J.glyph('ㅝ').strokes[0].pts[1][0]).toBeLessThan(J.glyph('ㅝ').strokes[3].pts[0][0]);
    expect(J.glyph('ㅞ').strokes[0].pts[1][0]).toBeLessThan(J.glyph('ㅞ').strokes[3].pts[0][0]);
    expect(J.glyph('ㅟ').strokes[0].pts[1][0]).toBeLessThan(J.glyph('ㅟ').strokes[2].pts[0][0]);
    expect(kinds('ㅁ')).toEqual(['v', 'bentRD', 'h']);
    expect(kinds('ㅂ')).toEqual(['v', 'v', 'h', 'h']);
    expect(kinds('ㅅ')).toEqual(['slantL', 'slantR']);
    expect(kinds('ㅇ')).toEqual(['circle']);
    expect(kinds('ㅈ')).toEqual(['bentDL', 'slantR']);
    expect(kinds('ㅊ')).toEqual(['topTick', 'bentDL', 'slantR']);
    expect(kinds('ㅎ')).toEqual(['topTick', 'h', 'circle']);
    // ㅊ and ㅎ top horizontal strokes always move left-to-right on a flat horizontal line.
    for (const ch of ['ㅊ', 'ㅎ']) {
      const top = J.glyph(ch).strokes[0];
      expect(top.pts[1][0]).toBeGreaterThan(top.pts[0][0]);
      expect(top.pts[1][1]).toBe(top.pts[0][1]);
    }
    expect(kinds('ㅏ')).toEqual(['v', 'tickR']);
    expect(kinds('ㅓ')).toEqual(['tickL', 'v']);
    expect(kinds('ㅗ')).toEqual(['tickU', 'h']);
    expect(kinds('ㅜ')).toEqual(['h', 'tickD']);
    expect(kinds('ㅘ')).toEqual(['tickU', 'h', 'v', 'tickR']);
    expect(kinds('ㅝ')).toEqual(['h', 'tickD', 'tickL', 'v']);
    expect(kinds('ㅢ')).toEqual(['h', 'v']);
    // ㅇ starts at the top and sweeps counterclockwise (top → left)
    const c = R.helpers.strokeCache('ㅇ')[0];
    expect(c.start.x).toBeCloseTo(50, 0);
    expect(c.start.y).toBeLessThan(20);
    const left = R.helpers.pointAt('ㅇ', 0, 0.25);
    expect(left.x).toBeLessThan(20);
    // Twin consonants put the left letter first, then the right letter
    const kk = J.glyph('ㄲ');
    expect(kk.strokes[0].pts[0][0]).toBeLessThan(30);
    expect(kk.strokes[1].pts[0][0]).toBeGreaterThan(55);
  });
});

describe('tracing rules', () => {
  test('clean trace of ㅏ completes both strokes in order with 3 stars', () => {
    const b = newBridge({ ch: 'ㅏ', course: 'vowel-first' });
    expect(b.status()).toBe('playing');
    const first = traceStroke(b, {});
    const S1 = b.state();
    expect(S1.tracing).toBe(false);
    expect(S1.completed.length).toBe(1);
    expect(S1.stroke).toBe(1);
    expect(first.some((r) => r.events.some((e) => e.kind === 'stroke' && e.index === 0))).toBe(true);
    const second = traceStroke(b, {});
    const S2 = b.state();
    expect(b.status()).toBe('won');
    expect(S2.stroke).toBe(1);
    expect(S2.result.stars).toBe(3);
    expect(S2.accuracy).toBeGreaterThan(0.95);
    expect(S2.points).toBeGreaterThan(1100);
    expect(second.some((r) => r.events.some((e) => e.kind === 'done'))).toBe(true);
    expect(b.progress()).toBe(1);
    expect(b.phase()).toBe('won');
    expect(env.verify(S2).success).toBe(true);
    expect(env.reward(S2)).toBe(1);
    const obs = env.observe(S2);
    expect(obs).toMatchObject({ ch: 'ㅏ', course: 'vowel-first', strokes: 2, completedStrokes: 2, phase: 'won', stars: 3 });
    expect(env.toText(obs)).toContain('ㅏ');
  });

  test('same seed + same actions → identical final state (determinism & snapshot/restore)', () => {
    const a = newBridge({ ch: 'ㄹ', seed: 42 });
    traceStroke(a, {});
    const snap = JSON.parse(JSON.stringify(a.snapshot()));
    traceGlyph(a, {});
    const b = newBridge({ ch: 'ㅏ', seed: 1 });
    expect(b.restore(snap)).toBe(true);
    traceGlyph(b, {});
    expect(b.state()).toEqual(a.state());
    expect(b.actionLog()).toEqual(a.actionLog());
    expect(a.state().result.stars).toBe(3);
    const c = newBridge({ ch: 'ㄹ', seed: 42 });
    traceGlyph(c, {});
    expect(c.state().result).toEqual(a.state().result);
    expect(c.state().completed).toEqual(a.state().completed);
  });

  test('must start at the glowing start star; wrong start nudges without losing state', () => {
    const b = newBridge({ ch: 'ㅏ' });
    const bad = b.step({ type: 'trace', event: 'down', x: 84, y: 52 });
    expect(bad.ok).toBe(true);
    expect(bad.events[0]).toMatchObject({ kind: 'nudge', reason: 'start' });
    expect(b.state().tracing).toBe(false);
    expect(b.state().stroke).toBe(0);
    expect(b.state().nudges).toBe(1);
    expect(b.actionTags({ type: 'trace', event: 'down', x: 84, y: 52 })).toEqual(['K6:violate']);
    expect(b.actionTags({ type: 'trace', event: 'down', x: 38, y: 10 })).toEqual(['K6:follow']);
    const good = b.step({ type: 'trace', event: 'down', x: 38, y: 10 });
    expect(good.events[0]).toMatchObject({ kind: 'start', stroke: 0 });
    expect(b.state().tracing).toBe(true);
    expect(b.legalActions().map((a) => a.id)).toEqual(['trace-move', 'trace-up', 'demo', 'retry', 'tip', 'wait']);
    expect(b.legalActions().find((a) => a.idle).id).toBe('wait');
    expect(b.legalActions().find((a) => a.id === 'wait').input).toBeUndefined();
  });

  test('off-path moves do not advance; returning to the path resumes; lifting keeps progress', () => {
    const b = newBridge({ ch: 'ㅏ' });
    b.step({ type: 'trace', event: 'down', x: 38, y: 10 });
    const mid = R.helpers.pointAt('ㅏ', 0, 0.5);
    const on = b.step({ type: 'trace', event: 'move', x: mid.x, y: mid.y });
    expect(on.ok).toBe(true);
    expect(b.state().prog).toBeCloseTo(0.5, 2);
    const tagsOn = b.actionTags({ type: 'trace', event: 'move', x: mid.x, y: mid.y });
    expect(tagsOn).toEqual(['K6:follow']);
    const progBefore = b.state().prog;
    const offPts = [[90, 20], [92, 22], [94, 24], [96, 26], [98, 28]];
    let nudge = null;
    for (const [x, y] of offPts) {
      const r = b.step({ type: 'trace', event: 'move', x, y });
      if (r.events.some((e) => e.kind === 'nudge' && e.reason === 'path')) nudge = r;
      expect(r.ok).toBe(true);
    }
    expect(nudge).not.toBeNull();
    expect(b.state().prog).toBeCloseTo(progBefore, 5);
    expect(b.state().off).toBeGreaterThanOrEqual(5);
    expect(b.actionTags({ type: 'trace', event: 'move', x: 98, y: 28 })).toEqual(['K6:violate']);
    // lift → partial progress stays; finger returns and resumes from the tip
    b.step({ type: 'trace', event: 'up', x: 98, y: 28 });
    expect(b.state().tracing).toBe(false);
    expect(b.state().prog).toBeCloseTo(progBefore, 5);
    const tip = R.helpers.pointAt('ㅏ', 0, b.state().prog);
    const resume = b.step({ type: 'trace', event: 'down', x: tip.x + 2, y: tip.y + 1 });
    expect(resume.events[0]).toMatchObject({ kind: 'resume', stroke: 0 });
    const end = R.helpers.pointAt('ㅏ', 0, 1);
    b.step({ type: 'trace', event: 'move', x: end.x, y: end.y });
    expect(b.state().completed.length).toBe(1);
    expect(b.state().tracing).toBe(false);
    expect(b.state().awaitingUp).toBe(true);
    // moves while awaiting lift are rejected and cannot skip into the next stroke
    const rejected = b.step({ type: 'trace', event: 'move', x: end.x, y: end.y });
    expect(rejected.ok).toBe(false);
    b.step({ type: 'trace', event: 'up', x: end.x, y: end.y });
    expect(b.state().awaitingUp).toBe(false);
    expect(b.state().stroke).toBe(1);
  });

  test('touching the start star again restarts the stroke and costs accuracy', () => {
    const b = newBridge({ ch: 'ㅐ' });
    b.step({ type: 'trace', event: 'down', x: 34, y: 10 });
    const p = R.helpers.pointAt('ㅐ', 0, 0.4);
    b.step({ type: 'trace', event: 'move', x: p.x, y: p.y });
    b.step({ type: 'trace', event: 'up', x: p.x, y: p.y });
    expect(b.state().prog).toBeGreaterThan(0.3);
    const r = b.step({ type: 'trace', event: 'down', x: 34, y: 10 });
    expect(r.events[0]).toMatchObject({ kind: 'restart', stroke: 0 });
    expect(b.state().prog).toBe(0);
    expect(b.state().totalRestarts).toBe(1);
    expect(b.state().restarts).toBe(1);
    traceStroke(b, {});
    traceGlyph(b, {});
    const S = b.state();
    expect(S.finished).toBe(true);
    expect(S.result.restarts).toBe(1);
    expect(S.result.stars).toBeLessThanOrEqual(3);
  });

  test('sloppy and wandering traces earn fewer stars; every completion earns at least one', () => {
    const clean = newBridge({ ch: 'ㅏ' });
    traceGlyph(clean, {});
    const sloppy = newBridge({ ch: 'ㅏ' });
    traceGlyph(sloppy, { jitter: 12 });
    const wander = newBridge({ ch: 'ㅏ' });
    traceGlyph(wander, { offEvery: 4 });
    expect(clean.state().result.stars).toBe(3);
    expect(sloppy.state().result.stars).toBeLessThan(3);
    expect(sloppy.state().result.stars).toBeGreaterThanOrEqual(1);
    expect(wander.state().result.accuracy).toBeLessThan(clean.state().result.accuracy);
    expect(wander.state().result.stars).toBeLessThanOrEqual(2);
    for (const S of [clean.state(), sloppy.state(), wander.state()]) {
      expect(S.result.stars).toBeGreaterThanOrEqual(1);
      expect(env.verify(S).success).toBe(true);
    }
  });

  test('demo is a scaffold: it completes the stroke, caps stars at 2 (all demo → 1)', () => {
    const one = newBridge({ ch: 'ㅏ' });
    const d1 = one.step({ type: 'demo' });
    expect(d1.ok).toBe(true);
    expect(d1.events[0]).toMatchObject({ kind: 'stroke', via: 'demo', next: 1 });
    expect(one.state().assists).toBe(1);
    expect(one.state().stroke).toBe(1);
    traceStroke(one, {});
    expect(one.status()).toBe('won');
    expect(one.state().result.stars).toBe(2);
    expect(one.state().result.viaDemo).toBe(true);

    const both = newBridge({ ch: 'ㅏ' });
    both.step('demo');
    both.step('demo');
    expect(both.status()).toBe('won');
    expect(both.state().result.stars).toBe(1);
    expect(both.state().assists).toBe(2);
    expect(both.actionTags('demo')).toEqual([]);
    // demo after completion is rejected
    expect(both.step('demo').ok).toBe(false);
  });

  test('retry resets the glyph; tip counts whispers; illegal actions are rejected', () => {
    const b = newBridge({ ch: 'ㅎ' });
    expect(b.step({ type: 'trace', event: 'move', x: 10, y: 10 }).ok).toBe(false); // not tracing
    expect(b.step({ type: 'trace', event: 'down', x: NaN, y: 1 }).ok).toBe(false);
    expect(b.step('bogus').ok).toBe(false);
    const tip = b.step('tip');
    expect(tip.ok).toBe(true);
    expect(tip.events[0]).toMatchObject({ kind: 'tip', ch: 'ㅎ', id: 'hieut', stroke: 0 });
    expect(b.state().tipsUsed).toBe(1);
    b.step('demo');
    traceGlyph(b, {});
    expect(b.status()).toBe('won');
    const retry = b.step('retry');
    expect(retry.ok).toBe(true);
    expect(retry.events[0]).toMatchObject({ kind: 'retry', ch: 'ㅎ' });
    expect(b.status()).toBe('playing');
    const S = b.state();
    expect([S.stroke, S.assists, S.stars, S.completed.length, S.tipsUsed, S.prog]).toEqual([0, 0, 0, 0, 0, 0]);
    expect(S.phase).toBe('trace');
  });

  test('every one of the 40 jamo can be traced cleanly to 3 stars', () => {
    for (const ch of J.allChars()) {
      const b = newBridge({ ch });
      traceGlyph(b, {});
      const S = b.state();
      expect(S.finished).toBe(true);
      expect(S.result.stars).toBe(3);
      expect(S.completed.length).toBe(J.glyph(ch).strokes.length);
      expect(S.result.assists).toBe(0);
      expect(S.result.accuracy).toBeGreaterThan(0.95);
    }
  });
});

describe('headless env + tasks (Game-Anything conventions)', () => {
  test('task picking is deterministic per seed and filters mixed difficulty by stroke count', () => {
    const rng = (seed) => {
      let s = seed >>> 0;
      const next = () => {
        s = (s + 0x6d2b79f5) >>> 0;
        let t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      return { next, int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)), pick: (a) => a[Math.floor(next() * a.length)] };
    };
    const a = env.task({ scenario: 'mixed', difficulty: 1 }, rng(5));
    const b = env.task({ scenario: 'mixed', difficulty: 1 }, rng(5));
    expect(a.spec).toEqual(b.spec);
    expect(R.helpers.strokeCountOf(a.spec.ch)).toBeLessThanOrEqual(2);
    for (let s = 1; s <= 30; s++) {
      expect(R.helpers.strokeCountOf(env.task({ scenario: 'mixed', difficulty: 2 }, rng(s)).spec.ch)).toBeLessThanOrEqual(3);
      expect(R.helpers.strokeCountOf(env.task({ scenario: 'mixed', difficulty: 4 }, rng(s)).spec.ch)).toBeGreaterThanOrEqual(4);
    }
    const c = env.task({ scenario: 'course', course: 'cons-twins', index: 2 }, rng(1));
    expect(c.spec).toMatchObject({ course: 'cons-twins', ch: 'ㅃ' });
    const d = env.task({ ch: 'ㅢ' }, rng(1));
    expect(d.spec.course).toBe('vowel-twins');
    const e = newBridge({ scenario: 'mixed', difficulty: 4, seed: 400001 });
    const sp = e.spec();
    expect(sp.scenario).toBe('mixed');
    expect(R.helpers.strokeCountOf(sp.ch)).toBeGreaterThanOrEqual(4);
  });

  test('counterfactual variants keep observations identical (no hidden future information)', () => {
    const b = newBridge({ ch: 'ㅊ' });
    b.step({ type: 'trace', event: 'down', x: 34, y: 17 });
    const p = R.helpers.pointAt('ㅊ', 0, 0.5);
    b.step({ type: 'trace', event: 'move', x: p.x, y: p.y });
    const [v1, v2] = env.counterfactual(b.state());
    expect(v1._rng).not.toBe(v2._rng);
    const o = env.observe(b.state());
    expect(env.observe(v1)).toEqual(o);
    expect(env.observe(v2)).toEqual(o);
    expect(env.legal(v1)).toEqual(env.legal(v2));
  });

  test('bridge snapshot round-trips', () => {
    const b = newBridge({ ch: 'ㅙ' });
    b.step('tip');
    traceStroke(b, {});
    const snap = JSON.parse(JSON.stringify(b.snapshot()));
    const fresh = newBridge({ ch: 'ㅏ' });
    expect(fresh.restore(snap)).toBe(true);
    expect(fresh.state()).toEqual(b.state());
    expect(fresh.spec()).toEqual(b.spec());
    traceGlyph(fresh, {});
    expect(fresh.status()).toBe('won');
    expect(fresh.state().result.stars).toBe(3);
  });
});

describe('repeat tracing practice (teacher option, pure rules + env)', () => {
  test('repeatTargetOf normalises teacher counts (1 normal, 0 endless, 3/5/10 repeats)', () => {
    expect(R.helpers.repeatTargetOf(null)).toBe(1);
    expect(R.helpers.repeatTargetOf({})).toBe(1);
    expect(R.helpers.repeatTargetOf({ repeatTarget: 1 })).toBe(1);
    expect(R.helpers.repeatTargetOf({ repeatTarget: 0 })).toBe(0);
    expect(R.helpers.repeatTargetOf({ repeatTarget: 3 })).toBe(3);
    expect(R.helpers.repeatTargetOf({ repeatTarget: 5 })).toBe(5);
    expect(R.helpers.repeatTargetOf({ repeatTarget: 10 })).toBe(10);
    expect(R.helpers.repeatTargetOf({ repeatTarget: 500 })).toBe(99);
    expect(R.helpers.repeatTargetOf({ repeatTarget: 'abc' })).toBe(1);
  });

  test('finite repeats: repeat action is legal only while repetitions remain, then exhausted', () => {
    const b = newBridge({ ch: 'ㅏ', repeatTarget: 3 });
    expect(b.state().repeatTarget).toBe(3);
    expect(b.state().repeatDone).toBe(0);
    expect(b.legalActions().map((a) => a.id)).not.toContain('repeat');
    for (let n = 1; n <= 3; n++) {
      traceGlyph(b, {});
      const S = b.state();
      expect(S.finished).toBe(true);
      expect(S.repeatDone).toBe(n);
      expect(S.result.repeatDone).toBe(n);
      expect(S.result.repeatTarget).toBe(3);
      const ids = b.legalActions().map((a) => a.id);
      if (n < 3) {
        expect(ids).toContain('repeat');
        const obs = env.observe(S);
        expect(obs).toMatchObject({ repeatTarget: 3, repeatDone: n, iteration: n, repeatRemaining: true });
        expect(env.toText(obs)).toContain('Repeat practice: writing ' + n + ' of 3.');
        const r = b.step('repeat');
        expect(r.ok).toBe(true);
        expect(r.events[0]).toMatchObject({ kind: 'repeat', ch: 'ㅏ', iteration: n + 1, target: 3 });
        const S2 = b.state();
        expect(S2.finished).toBe(false);
        expect(S2.repeatDone).toBe(n);
        expect(S2.repeatTarget).toBe(3);
        expect(env.observe(S2)).toMatchObject({ repeatDone: n, iteration: n + 1, repeatRemaining: true });
      } else {
        expect(ids).not.toContain('repeat');
        const obs = env.observe(S);
        expect(obs).toMatchObject({ repeatTarget: 3, repeatDone: 3, iteration: 3, repeatRemaining: false });
        expect(b.step('repeat').ok).toBe(false);
        // starting a fresh retry keeps the repeat target but resets the repetition counter
        expect(b.step('retry').ok).toBe(true);
        expect(b.state().repeatDone).toBe(0);
        expect(b.state().repeatTarget).toBe(3);
      }
    }
  });

  test('endless repeats (0) always allow another repetition after finishing', () => {
    const b = newBridge({ ch: 'ㅡ', repeatTarget: 0 });
    for (let n = 1; n <= 4; n++) {
      traceGlyph(b, {});
      expect(b.state().repeatDone).toBe(n);
      const ids = b.legalActions().map((a) => a.id);
      expect(ids).toContain('repeat');
      expect(env.observe(b.state())).toMatchObject({ repeatTarget: 0, repeatDone: n, repeatRemaining: true });
      const r = b.step('repeat');
      expect(r.ok).toBe(true);
      expect(b.state().finished).toBe(false);
      expect(b.state().repeatTarget).toBe(0);
      expect(b.state().repeatDone).toBe(n);
    }
  });

  test('normal tracing (no repeatTarget) keeps the original legal action surface', () => {
    const b = newBridge({ ch: 'ㅏ' });
    expect(b.state().repeatTarget).toBe(1);
    traceGlyph(b, {});
    expect(b.state().repeatDone).toBe(1);
    expect(b.legalActions().map((a) => a.id)).toEqual(['retry', 'wait']);
    expect(b.step('repeat').ok).toBe(false);
  });

  test('env.task forwards repeatTarget into task specs and observations', () => {
    const rng = () => ({ next: () => 0.5, int: (lo) => lo, pick: (a) => a[0] });
    const task = env.task({ ch: 'ㅎ', repeatTarget: 5 }, rng());
    expect(task.spec.repeatTarget).toBe(5);
    expect(task.descriptor.repeatTarget).toBe(5);
    const b = newBridge({ scenario: 'mixed', difficulty: 2, ch: 'ㅎ', repeatTarget: 5 });
    expect(b.state().repeatTarget).toBe(5);
    expect(env.observe(b.state()).repeatTarget).toBe(5);
    expect(env.verify(b.state()).metrics.repeatTarget).toBe(5);
  });

  test('repeat state round-trips through snapshot/restore deterministically', () => {
    const a = newBridge({ ch: 'ㅏ', seed: 9, repeatTarget: 5 });
    traceGlyph(a, {});
    a.step('repeat');
    traceGlyph(a, {});
    const snap = JSON.parse(JSON.stringify(a.snapshot()));
    const b = newBridge({ ch: 'ㅁ', seed: 1 });
    expect(b.restore(snap)).toBe(true);
    expect(b.state().repeatTarget).toBe(5);
    expect(b.state().repeatDone).toBe(2);
    const c = newBridge({ ch: 'ㅏ', seed: 9, repeatTarget: 5 });
    traceGlyph(c, {});
    c.step('repeat');
    traceGlyph(c, {});
    expect(b.state()).toEqual(c.state());
    expect(b.actionLog()).toEqual(c.actionLog());
  });
});
