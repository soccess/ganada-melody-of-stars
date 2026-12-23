// 별길 따라쓰기 — pure tracing rules (no DOM, no timers, no Math.random, no Date).
// State is plain JSON; a seeded RNG lives inside the state (S._rng) even though the
// tracing physics are deterministic. Pointer input arrives as actions:
//   { type: 'trace', event: 'down' | 'move' | 'up', x, y }   (glyph box 0..100)
//   { type: 'demo' } | { type: 'retry' } | { type: 'tip' } | { type: 'wait' }
(function (root) {
  'use strict';
  const J = root.JAMO_STROKES;
  if (!J) throw new Error('jamo-strokes.js must load before trace-rules.js');

  const VERSION = 1;
  const DENSE_N = 320; // uniform arc-length samples per stroke
  const COMPLETE_AT = 0.93; // stroke is written once the tip passes 93% of the path
  const FORWARD = 0.55; // how far a single fast pointer move may advance along the path
  const BACK = 0.08; // how far behind the tip a moving finger may stray
  const START_BASE = 15;
  const TOL_BASE = 4.5;
  const DEMO_SCORE = 0.55;
  const STAR3 = 0.74;
  const STAR2 = 0.46;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const r3 = (v) => Math.round(v * 1000) / 1000;

  // ---------------------------------------------------------------------------
  // Stroke geometry
  // ---------------------------------------------------------------------------
  function startRadius(sw) {
    return START_BASE + (sw - 10) * 0.45;
  }
  function tolerance(sw) {
    return sw + TOL_BASE;
  }

  function buildCache(stroke) {
    const pts = stroke.pts;
    const segLen = [];
    let total = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
      segLen.push(l);
      total += l;
    }
    const cum = [0];
    for (let i = 0; i < segLen.length; i++) cum.push(cum[i] + segLen[i]);
    const N = DENSE_N;
    const samples = [];
    let seg = 0;
    for (let k = 0; k <= N; k++) {
      const target = (total * k) / N;
      while (seg < segLen.length - 1 && cum[seg + 1] < target) seg++;
      const l = segLen[seg] || 1;
      const u = clamp((target - cum[seg]) / l, 0, 1);
      const a = pts[seg];
      const b = pts[seg + 1] || a;
      samples.push({ x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u, t: k / N });
    }
    return {
      pts,
      length: total,
      samples,
      N,
      start: { x: pts[0][0], y: pts[0][1] },
      end: { x: pts[pts.length - 1][0], y: pts[pts.length - 1][1] },
    };
  }

  const cacheByCh = {};
  function strokeCache(ch) {
    if (!cacheByCh[ch]) {
      const g = J.glyph(ch);
      cacheByCh[ch] = g.strokes.map(buildCache);
    }
    return cacheByCh[ch];
  }
  function pointAt(ch, strokeIdx, t) {
    const c = strokeCache(ch)[strokeIdx];
    const s = c.samples[clamp(Math.round(t * c.N), 0, c.N)];
    return { x: s.x, y: s.y, t: s.t };
  }
  // Sub-polyline between arc-length fractions t0..t1 (inclusive) in glyph units.
  function partialPath(ch, strokeIdx, t0, t1) {
    const c = strokeCache(ch)[strokeIdx];
    const i0 = clamp(Math.floor(t0 * c.N), 0, c.N);
    const i1 = clamp(Math.ceil(t1 * c.N), 0, c.N);
    const out = [];
    for (let k = i0; k <= i1; k++) out.push([c.samples[k].x, c.samples[k].y]);
    return out;
  }
  function project(cache, x, y, tMin, tMax) {
    const N = cache.N;
    const i0 = clamp(Math.floor(tMin * N), 0, N);
    const i1 = clamp(Math.ceil(tMax * N), i0, N);
    let bd = Infinity;
    let bk = i0;
    for (let k = i0; k <= i1; k++) {
      const s = cache.samples[k];
      const dx = s.x - x;
      const dy = s.y - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bd) {
        bd = d2;
        bk = k;
      }
    }
    const s = cache.samples[bk];
    return { dist: Math.sqrt(bd), t: s.t, x: s.x, y: s.y };
  }

  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------
  // Repeat-practice target: 1 = normal single writing, 0 = endless repeats,
  // 3/5/10 (or any positive integer) = write the same glyph this many times.
  function repeatTargetOf(spec) {
    if (!spec || spec.repeatTarget == null) return 1;
    const n = Number(spec.repeatTarget);
    if (!Number.isFinite(n)) return 1;
    if (n === 0) return 0;
    return clamp(Math.round(n), 1, 99);
  }
  function repeatRemainingOf(S) {
    if (!S) return false;
    const target = S.repeatTarget == null ? 1 : S.repeatTarget;
    if (target === 1) return false;
    if (target === 0) return true;
    return (Number(S.repeatDone) || 0) < target;
  }

  function resetState(S, spec) {
    const sc = spec && spec.scenario === 'mixed' ? 'mixed' : 'course';
    const ch = spec && J.glyph(spec.ch) ? spec.ch : 'ㅏ';
    const g = J.glyph(ch);
    S.scenario = sc;
    S.difficulty = clamp(Math.round(Number(spec && spec.difficulty) || 1), 1, 4);
    S.course = J.courseOf(ch).id;
    S.ch = ch;
    S.strokes = g.strokes.length;
    S.stroke = 0;
    S.phase = 'trace';
    S.finished = false;
    S.won = false;
    S.prog = 0;
    S.completed = [];
    S.on = 0;
    S.off = 0;
    S.dev = 0;
    S.maxDev = 0;
    S.offStreak = 0;
    S.restarts = 0; // restarts inside the current stroke (score penalty)
    S.totalRestarts = 0;
    S.nudges = 0;
    S.assists = 0;
    S.tipsUsed = 0;
    S.tracing = false;
    S.awaitingUp = false;
    S.strokeCounts = { start: 0, nudges: 0 };
    S.accuracy = 0;
    S.stars = 0;
    S.points = 0;
    S.result = null;
    S.repeatTarget = repeatTargetOf(spec);
    S.repeatDone = 0;
    S.events = [];
  }

  function init(seed, t) {
    void seed;
    void t;
    resetState(this, { scenario: 'course', difficulty: 1, ch: 'ㅏ' });
  }

  function statusOf(S) {
    if (!S) return 'playing';
    return S.finished ? 'won' : 'playing';
  }

  function progressOf(S) {
    if (!S) return 0;
    if (S.finished) return 1;
    return clamp((S.completed.length + (S.tracing || S.awaitingUp || S.prog > 0 ? S.prog : 0)) / S.strokes, 0, 1);
  }

  function phaseOf(S) {
    return S ? S.phase : 'trace';
  }

  // ---------------------------------------------------------------------------
  // Action normalisation + legal actions
  // ---------------------------------------------------------------------------
  function normalizeAction(action) {
    if (action == null) return null;
    let a;
    if (typeof action === 'string') a = { id: action };
    else if (typeof action === 'object') a = Object.assign({}, action);
    else return null;
    const id = typeof a.id === 'string' ? a.id : '';
    if (!a.type) {
      if (id.indexOf('trace-') === 0) {
        a.type = 'trace';
        if (!a.event) a.event = id.slice(6);
      } else if (id) a.type = id;
    }
    if (a.type === 'trace' && !a.event && id.indexOf('trace-') === 0) a.event = id.slice(6);
    if (a.type === 'trace') {
      if (['down', 'move', 'up'].indexOf(a.event) < 0) return null;
      a.x = Number(a.x);
      a.y = Number(a.y);
      if (a.event === 'up' && !(Number.isFinite(a.x) && Number.isFinite(a.y))) {
        a.x = 0;
        a.y = 0;
      }
      if (!(Number.isFinite(a.x) && Number.isFinite(a.y))) return null;
      a.id = 'trace-' + a.event;
    } else if (['demo', 'retry', 'tip', 'repeat', 'wait'].indexOf(a.type) < 0) {
      return null;
    } else {
      a.id = a.type;
    }
    return a;
  }

  function actions(S) {
    const list = [];
    if (!S) return list;
    if (!S.finished) {
      if (S.tracing) list.push({ id: 'trace-move', type: 'trace', event: 'move' });
      else if (!S.awaitingUp) list.push({ id: 'trace-down', type: 'trace', event: 'down' });
      list.push({ id: 'trace-up', type: 'trace', event: 'up' });
      list.push({ id: 'demo', type: 'demo' });
      list.push({ id: 'retry', type: 'retry' });
      list.push({ id: 'tip', type: 'tip' });
    } else {
      if (repeatRemainingOf(S)) list.push({ id: 'repeat', type: 'repeat' });
      list.push({ id: 'retry', type: 'retry' });
    }
    list.push({ id: 'wait', type: 'wait', idle: true });
    return list;
  }

  function legalFor(S, action) {
    const a = normalizeAction(action);
    if (!a) return false;
    return actions(S).some((x) => x.id === a.id);
  }

  // ---------------------------------------------------------------------------
  // Scoring
  // ---------------------------------------------------------------------------
  function starsFor(score, assists, strokes) {
    let stars = score >= STAR3 ? 3 : score >= STAR2 ? 2 : 1;
    if (assists > 0) stars = Math.min(stars, assists >= strokes ? 1 : 2);
    return stars;
  }

  function completeStroke(S, via) {
    const g = J.glyph(S.ch);
    const idx = S.stroke;
    const n = g.strokes.length;
    let score;
    if (via === 'demo') {
      score = DEMO_SCORE;
      S.assists++;
    } else {
      const meanDev = S.on > 0 ? S.dev / S.on : 0;
      const tol = tolerance(g.sw);
      const pathScore = clamp(1 - Math.max(0, meanDev - 2) / (tol - 2), 0, 1);
      const clean = clamp(1 - (S.on + S.off > 0 ? S.off / (S.on + S.off) : 0) * 4, 0, 1);
      score = clamp(0.62 * pathScore + 0.38 * clean - 0.12 * S.restarts, 0.05, 1);
    }
    const entry = {
      index: idx,
      score: r3(score),
      via: via || 'trace',
      meanDev: S.on > 0 ? Math.round((S.dev / S.on) * 100) / 100 : 0,
      on: S.on,
      off: S.off,
    };
    S.completed.push(entry);
    S.tracing = false;
    S.awaitingUp = via === 'demo' ? false : true;
    S.offStreak = 0;
    S.events.push({ kind: 'stroke', index: idx, score: entry.score, via: entry.via, next: Math.min(idx + 1, n - 1), total: n });
    if (S.completed.length >= n) {
      finishGlyph(S);
    } else {
      S.stroke = idx + 1;
      S.prog = 0;
      S.on = 0;
      S.off = 0;
      S.dev = 0;
      S.maxDev = 0;
      S.restarts = 0;
    }
  }

  function finishGlyph(S) {
    const g = J.glyph(S.ch);
    const n = g.strokes.length;
    const total = S.completed.reduce((sum, c) => sum + c.score, 0);
    const acc = clamp(total / n, 0, 1);
    const stars = starsFor(acc, S.assists, n);
    S.accuracy = r3(acc);
    S.stars = stars;
    S.points = Math.round(acc * 1000) + stars * 100;
    S.finished = true;
    S.won = true;
    S.phase = 'won';
    S.tracing = false;
    S.awaitingUp = false;
    S.prog = 1;
    S.repeatDone = (Number(S.repeatDone) || 0) + 1;
    const meanDev = S.completed.reduce((sum, c) => sum + (c.meanDev || 0), 0) / n;
    S.result = {
      ch: S.ch,
      id: g.id,
      course: S.course,
      stars,
      accuracy: S.accuracy,
      points: S.points,
      strokes: n,
      assists: S.assists,
      restarts: S.totalRestarts,
      meanDev: Math.round(meanDev * 100) / 100,
      tips: S.tipsUsed,
      viaDemo: S.assists > 0,
      repeatTarget: S.repeatTarget,
      repeatDone: S.repeatDone,
      iteration: S.repeatDone,
    };
    S.events.push({ kind: 'done', result: S.result });
  }

  // ---------------------------------------------------------------------------
  // apply
  // ---------------------------------------------------------------------------
  function apply(S, action, t) {
    void t;
    const a = normalizeAction(action);
    S.events = [];
    if (!a) return;
    const g = J.glyph(S.ch);
    const caches = strokeCache(S.ch);

    if (a.type === 'wait') return;

    if (a.type === 'retry') {
      resetState(S, { scenario: S.scenario, difficulty: S.difficulty, ch: S.ch, repeatTarget: S.repeatTarget });
      S.events.push({ kind: 'retry', ch: S.ch });
      return;
    }

    if (a.type === 'repeat') {
      if (!S.finished || !repeatRemainingOf(S)) return;
      const done = Number(S.repeatDone) || 0;
      const target = S.repeatTarget;
      resetState(S, { scenario: S.scenario, difficulty: S.difficulty, ch: S.ch, repeatTarget: target });
      S.repeatDone = done;
      S.events.push({ kind: 'repeat', ch: S.ch, iteration: done + 1, target });
      return;
    }

    if (a.type === 'tip') {
      S.tipsUsed++;
      S.events.push({ kind: 'tip', ch: S.ch, stroke: S.finished ? g.strokes.length - 1 : S.stroke, id: g.id });
      return;
    }

    if (a.type === 'demo') {
      if (S.finished) return;
      S.prog = 0;
      S.on = 0;
      S.off = 0;
      S.dev = 0;
      S.maxDev = 0;
      S.restarts = 0;
      S.offStreak = 0;
      completeStroke(S, 'demo');
      return;
    }

    if (a.type !== 'trace') return;

    if (a.event === 'down') {
      if (S.finished || S.tracing || S.awaitingUp) return;
      const idx = S.stroke;
      const c = caches[idx];
      const tip = pointAt(S.ch, idx, S.prog);
      const dStart = Math.hypot(a.x - c.start.x, a.y - c.start.y);
      const dTip = Math.hypot(a.x - tip.x, a.y - tip.y);
      const sr = startRadius(g.sw);
      if (S.prog > 0.02 && dTip <= sr + 2 && dStart > sr * 0.7) {
        S.tracing = true;
        S.offStreak = 0;
        S.events.push({ kind: 'resume', stroke: idx, prog: r3(S.prog) });
      } else if (dStart <= sr) {
        const restart = S.prog > 0.02 || S.on > 0;
        if (restart) {
          S.restarts++;
          S.totalRestarts++;
        } else {
          S.strokeCounts.start++;
        }
        S.prog = 0;
        S.off = 0;
        S.dev = 0;
        S.maxDev = 0;
        S.offStreak = 0;
        S.on = 1; // the touch-down on the start star counts as the first on-path sample
        S.tracing = true;
        S.events.push({ kind: restart ? 'restart' : 'start', stroke: idx });
      } else {
        S.nudges++;
        S.strokeCounts.nudges++;
        S.events.push({ kind: 'nudge', reason: 'start', stroke: idx });
      }
      return;
    }

    if (a.event === 'move') {
      if (!S.tracing || S.finished) return;
      const idx = S.stroke;
      const c = caches[idx];
      const tol = tolerance(g.sw);
      const p = project(c, a.x, a.y, Math.max(0, S.prog - BACK), Math.min(1, S.prog + FORWARD));
      if (p.dist <= tol) {
        S.on++;
        S.dev += p.dist;
        if (p.dist > S.maxDev) S.maxDev = p.dist;
        S.offStreak = 0;
        if (p.t > S.prog) S.prog = Math.min(1, p.t);
        if (S.prog >= COMPLETE_AT) completeStroke(S, 'trace');
      } else {
        S.off++;
        S.offStreak++;
        if (S.offStreak === 5) S.events.push({ kind: 'nudge', reason: 'path', stroke: idx });
      }
      return;
    }

    if (a.event === 'up') {
      if (S.tracing) {
        S.tracing = false;
        S.offStreak = 0;
        S.events.push({ kind: 'lift', stroke: S.stroke, prog: r3(S.prog) });
      }
      if (S.awaitingUp) S.awaitingUp = false;
    }
  }

  // Knowledge tags for the stroke-order rule K6.
  function tagsFor(S, action) {
    if (!S || S.finished) return [];
    const a = normalizeAction(action);
    if (!a || a.type !== 'trace') return [];
    const g = J.glyph(S.ch);
    const caches = strokeCache(S.ch);
    if (a.event === 'down') {
      const idx = S.stroke;
      const c = caches[idx];
      const sr = startRadius(g.sw);
      if (Math.hypot(a.x - c.start.x, a.y - c.start.y) <= sr) return ['K6:follow'];
      const tip = pointAt(S.ch, idx, S.prog);
      if (S.prog > 0.02 && Math.hypot(a.x - tip.x, a.y - tip.y) <= sr + 2) return ['K6:follow'];
      return ['K6:violate'];
    }
    if (a.event === 'move') {
      if (!S.tracing) return [];
      const idx = S.stroke;
      const p = project(caches[idx], a.x, a.y, Math.max(0, S.prog - BACK), Math.min(1, S.prog + FORWARD));
      return [p.dist <= tolerance(g.sw) ? 'K6:follow' : 'K6:violate'];
    }
    return [];
  }

  // ---------------------------------------------------------------------------
  // Headless env (Game-Anything environment v1 shape, same style as GAME_RULES.env)
  // ---------------------------------------------------------------------------
  function strokeCountOf(ch) {
    return J.glyph(ch).strokes.length;
  }
  function mixedPool(difficulty) {
    const pool = J.ORDER.filter((c) => {
      const n = strokeCountOf(c);
      if (difficulty <= 1) return n <= 2;
      if (difficulty === 2) return n <= 3;
      if (difficulty === 3) return n <= 4;
      return n >= 4;
    });
    return pool.length ? pool : J.ORDER.slice();
  }

  const env = {
    version: 1,
    task(desc, rng) {
      const d = desc || {};
      const difficulty = clamp(Math.round(Number(d.difficulty) || 1), 1, 4);
      const scenario = d.scenario === 'mixed' || (d.scenario && d.scenario.mode === 'mixed') ? 'mixed' : 'course';
      let ch = typeof d.ch === 'string' && J.glyph(d.ch) ? d.ch : null;
      if (!ch) {
        if (scenario === 'mixed') {
          const pool = mixedPool(difficulty);
          ch = pool[Math.floor(rng.next() * pool.length)];
        } else {
          const course = J.course(d.course);
          const idx = d.index != null && Number.isFinite(Number(d.index)) ? clamp(Math.round(Number(d.index)), 0, course.chars.length - 1) : Math.floor(rng.next() * course.chars.length);
          ch = course.chars[idx];
        }
      }
      const course = J.courseOf(ch);
      const repeatTarget = repeatTargetOf(d);
      const spec = { scenario, difficulty, course: course.id, ch, repeatTarget };
      return {
        descriptor: {
          seed: d.seed == null ? 1 : d.seed,
          split: d.split || 'train',
          difficulty,
          scenario,
          course: course.id,
          ch,
          repeatTarget,
        },
        spec,
      };
    },
    setup(S, taskObj) {
      const t = taskObj && taskObj.spec ? taskObj.spec : taskObj || {};
      resetState(S, { scenario: t.scenario, difficulty: t.difficulty, ch: t.ch, repeatTarget: t.repeatTarget });
    },
    observe(S) {
      const repeatTarget = S.repeatTarget == null ? 1 : S.repeatTarget;
      const repeatDone = Number(S.repeatDone) || 0;
      return {
        course: S.course,
        ch: S.ch,
        stroke: S.stroke,
        strokes: S.strokes,
        progress: r3(progressOf(S)),
        tracing: !!S.tracing,
        completedStrokes: S.completed.length,
        assists: S.assists,
        tipsUsed: S.tipsUsed,
        restarts: S.totalRestarts,
        phase: S.phase,
        stars: S.stars,
        accuracy: S.accuracy,
        repeatTarget,
        repeatDone,
        iteration: S.finished ? repeatDone : repeatDone + 1,
        repeatRemaining: repeatRemainingOf(S),
      };
    },
    toText(obs) {
      const lines = [
        'Hangul jamo star-path tracing (' + obs.course + '), letter ' + obs.ch + '.',
        'Stroke ' + Math.min(obs.stroke + 1, obs.strokes) + ' of ' + obs.strokes + '; progress ' + Math.round(obs.progress * 100) + '%.',
      ];
      if (obs.repeatTarget !== 1) {
        const total = obs.repeatTarget === 0 ? 'endless' : String(obs.repeatTarget);
        lines.push('Repeat practice: writing ' + obs.iteration + ' of ' + total + '.');
      }
      lines.push(
        obs.phase === 'won'
          ? 'Finished: ' + obs.stars + ' star(s), accuracy ' + Math.round(obs.accuracy * 100) + '%.'
          : 'Put the finger on the glowing start star and drag along the dashed star path in writing order.'
      );
      return lines.join('\n');
    },
    seats() {
      return ['player'];
    },
    active() {
      return 'player';
    },
    legal(S) {
      return actions(S);
    },
    legalFor,
    verify(S) {
      const outcome = statusOf(S);
      return {
        success: outcome === 'won',
        outcome,
        score: S.points,
        metrics: {
          stars: S.stars,
          accuracy: S.accuracy,
          assists: S.assists,
          restarts: S.totalRestarts,
          nudges: S.nudges,
          tips: S.tipsUsed,
          strokes: S.strokes,
          repeatTarget: S.repeatTarget == null ? 1 : S.repeatTarget,
          repeatDone: Number(S.repeatDone) || 0,
        },
      };
    },
    // Tracing shows every stroke guide, so no future information is hidden. The two
    // variants change the RNG and an unused salt; observations must stay identical.
    counterfactual(S) {
      const a = clone(S);
      a._rng = (a._rng ^ 0x51ed270b) >>> 0;
      a._layoutSalt = 1;
      const b = clone(S);
      b._rng = (b._rng + 0x9e3779b9) >>> 0;
      b._layoutSalt = 2;
      return [a, b];
    },
    reward(S) {
      return statusOf(S) === 'won' ? 1 : 0;
    },
  };

  // ---------------------------------------------------------------------------
  // Bridge: window.__GA_TRACE__ v1-shaped API (same conventions as __GA__)
  // ---------------------------------------------------------------------------
  const mulberry = (root.Garak && root.Garak.core && root.Garak.core.mulberry)
    ? root.Garak.core.mulberry
    : function (seed) {
        let s = (seed >>> 0) || 1;
        return function () {
          s = (s + 0x6d2b79f5) >>> 0;
          let t = s;
          t = Math.imul(t ^ (t >>> 15), t | 1);
          t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
      };
  function rngFrom(fn) {
    return { next: fn, int: (lo, hi) => lo + Math.floor(fn() * (hi - lo + 1)), pick: (arr) => arr[Math.floor(fn() * arr.length)], chance: (p) => fn() < p };
  }

  function createTraceBridge(def) {
    const listeners = new Set();
    let S = null;
    let seed = 1;
    let task = null;
    let spec = null;
    let actionLog = [];

    function emit(evt) {
      for (const fn of Array.from(listeners)) {
        try {
          fn(evt);
        } catch (err) {
          if (root.console) console.error('[Garak.traceBridge]', err);
        }
      }
    }
    function makeTools() {
      const rand = () => {
        S._rng = (S._rng + 0x6d2b79f5) >>> 0;
        let t = S._rng;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      return {
        rand,
        int: (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1)),
        pick: (arr) => arr[Math.floor(rand() * arr.length)],
        chance: (p) => rand() < p,
        log: (text, kind) => {
          if (!Array.isArray(S.log)) S.log = [];
          S.log.push({ t: S.turn, text, kind: kind || 'info' });
          if (S.log.length > 40) S.log.shift();
        },
      };
    }
    const state = () => (S ? clone(S) : null);
    const status = () => (S ? def.status(S) : 'playing');

    function reset(arg) {
      let desc;
      if (arg && typeof arg === 'object') desc = clone(arg);
      else desc = { seed: arg == null ? 1 : arg };
      seed = (Number(desc.seed) >>> 0) || 1;
      S = { _rng: seed, seed, turn: 0, log: [], events: [], _stepEvents: [] };
      def.init.call(S, seed, makeTools());
      const taskRng = rngFrom(mulberry((seed ^ 0x9e3779b9) >>> 0));
      task = def.env.task(desc, taskRng);
      spec = task.spec;
      def.env.setup(S, task);
      actionLog = [];
      S.turn = 0;
      emit({ type: 'reset', state: state(), spec: clone(spec), task: clone(task) });
      return state();
    }

    function step(action) {
      if (!S) return { ok: false, error: 'not-ready', events: [] };
      const a = def.normalizeAction(action);
      if (!a) return { ok: false, error: 'illegal-action', events: [] };
      const legalList = def.actions(S);
      const entry = legalList.find((x) => x.id === a.id);
      if (!entry) return { ok: false, error: 'illegal-action', events: [] };
      S.turn = (S.turn || 0) + 1;
      S.lastAction = entry.id;
      S.events = [];
      def.apply(S, a, makeTools());
      const events = Array.isArray(S.events) ? clone(S.events) : [];
      S._stepEvents = events;
      actionLog.push(entry.id);
      if (actionLog.length > 400) actionLog.shift();
      const st = status();
      const result = { ok: true, id: entry.id, events, status: st };
      emit({ type: 'step', action: clone(a), events: clone(events), state: state(), status: st });
      return result;
    }

    function snapshot() {
      return { version: 1, seed, turn: S ? S.turn : 0, task: clone(task), spec: clone(spec), state: state(), actionLog: actionLog.slice() };
    }
    function restore(snap) {
      if (!snap || typeof snap !== 'object') return false;
      const raw = snap.state && typeof snap.state === 'object' ? snap.state : snap;
      S = clone(raw);
      if (S._rng == null) S._rng = 1;
      if (S.turn == null) S.turn = 0;
      seed = snap.seed != null ? snap.seed : S.seed || 1;
      task = snap.task ? clone(snap.task) : null;
      spec = snap.spec ? clone(snap.spec) : null;
      actionLog = Array.isArray(snap.actionLog) ? snap.actionLog.slice() : [];
      emit({ type: 'restore', state: state(), spec: clone(spec) });
      return true;
    }

    return {
      version: 1,
      reset,
      state,
      status,
      legalActions: () => (S ? clone(def.actions(S)) : []),
      step,
      progress: () => (S ? def.progress(S) : 0),
      snapshot,
      restore,
      actionTags: (action) => (S ? clone(def.tags(S, action)) : []),
      phase: () => (S ? def.phase(S) : 'trace'),
      spec: () => clone(spec),
      task: () => clone(task),
      actionLog: () => actionLog.slice(),
      on(fn) {
        listeners.add(fn);
        return () => listeners.delete(fn);
      },
      emit,
    };
  }

  const TRACE_RULES = {
    id: 'ganada-star-path-tracing',
    version: VERSION,
    init,
    actions,
    apply,
    status: statusOf,
    progress: progressOf,
    tags: tagsFor,
    phase: phaseOf,
    normalizeAction,
    env,
    constants: {
      DENSE_N,
      COMPLETE_AT,
      FORWARD,
      BACK,
      START_BASE,
      TOL_BASE,
      DEMO_SCORE,
      STAR3,
      STAR2,
      TOTAL_GLYPHS: J.total,
      COURSES: J.COURSES.length,
    },
    helpers: {
      startRadius,
      tolerance,
      strokeCache,
      pointAt,
      partialPath,
      project,
      starsFor,
      strokeCountOf,
      mixedPool,
      resetState,
      finishGlyph,
      repeatTargetOf,
      repeatRemaining: repeatRemainingOf,
    },
  };

  root.TRACE_RULES = TRACE_RULES;
  root.TRACE_ENV = env;
  root.createTraceBridge = createTraceBridge;
})(typeof window !== 'undefined' ? window : globalThis);
