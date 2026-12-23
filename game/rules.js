// 가나다: 별의 가락 — pure rules. No DOM, no Math.random, no Date.
// State is a plain JSON object; the seeded RNG lives inside the state (S._rng).
(function (root) {
  'use strict';
  const H = root.HANGUL;
  if (!H) throw new Error('HANGUL data must load before rules.js');

  // Graded prompting ladder (least-to-most) with very concrete visual aids:
  // 1 = tiny piece of the order (3 letters, target marked ★)
  // 2 = a little wider piece (5 letters, target marked ★)
  // 3 = whole consonant/vowel order (every letter of the set)
  // 4 = dashed empty-seat zone between nearest placed neighbours
  // 5 = reveal the exact answer seat.
  const HINT_LIMIT = 5;
  const HINT_TIERS = 5;
  const HINT_CHUNK_SMALL = 3;
  const HINT_CHUNK_WIDE = 5;
  const HINT_COST = 150;
  const BASE_POINTS = 100;
  const COMBO_STEP = 0.25;
  const COMBO_CAP = 12;
  const PERFECT_BONUS = 300;
  const SILENT_BONUS = 100;

  // ---------------------------------------------------------------------------
  // helpers
  // ---------------------------------------------------------------------------
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const clone = (x) => JSON.parse(JSON.stringify(x));

  function shuffleWith(arr, rng) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = rng.int(0, i);
      const tmp = a[i];
      a[i] = a[j];
      a[j] = tmp;
    }
    return a;
  }

  // Adapter so both Garak.Rng instances and Game-Anything kernels' tool objects work.
  function asRng(random) {
    if (random && typeof random.int === 'function' && typeof random.next === 'function') return random;
    if (typeof random === 'function') {
      const next = random;
      return {
        next,
        int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
        pick: (arr) => arr[Math.floor(next() * arr.length)],
        chance: (p) => next() < p,
        shuffle: (arr) => {
          const a = arr.slice();
          for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(next() * (i + 1));
            const tmp = a[i];
            a[i] = a[j];
            a[j] = tmp;
          }
          return a;
        },
      };
    }
    throw new Error('env.task needs a seeded random source');
  }
  function toolsToRng(t) {
    return {
      next: () => t.rand(),
      int: (lo, hi) => t.int(lo, hi),
      pick: (arr) => t.pick(arr),
      chance: (p) => t.chance(p),
      shuffle: (arr) => shuffleWith(arr, { int: (lo, hi) => t.int(lo, hi) }),
    };
  }

  // Anchor positions: keep start/end framed when k >= 3 and randomise the remaining
  // seats using the seeded RNG so every new run produces a fresh board layout.
  function anchorIndices(n, k, rng) {
    if (k >= n) return Array.from({ length: n }, (_, i) => i);
    if (k <= 0) return [];
    if (k === 1) return [rng.int(0, n - 1)];
    if (k === 2) {
      return shuffleWith(Array.from({ length: n }, (_, i) => i), rng).slice(0, 2).sort((a, b) => a - b);
    }
    const set = new Set([0, n - 1]);
    const interior = shuffleWith(Array.from({ length: n - 2 }, (_, i) => i + 1), rng);
    for (let i = 0; i < interior.length && set.size < k; i++) set.add(interior[i]);
    return Array.from(set).sort((a, b) => a - b);
  }

  function plainAnchorIndices(chars) {
    const out = [];
    for (let i = 0; i < chars.length; i++) {
      const info = H.lookup(chars[i]);
      if (info && info.kind === 'plain') out.push(i);
    }
    return out;
  }

  function makeSpec(config, rng) {
    const setId = config.setId;
    const chars = H.charsOf(setId);
    const n = chars.length;
    let anchors;
    if (Array.isArray(config.anchorIndices)) {
      anchors = config.anchorIndices.filter((i) => i >= 0 && i < n);
    } else if (config.rule === 'plain') {
      anchors = plainAnchorIndices(chars);
    } else {
      const k = clamp(Math.round(config.anchorsCount == null ? Math.round(n * 0.25) : config.anchorsCount), 0, n - 1);
      anchors = anchorIndices(n, k, rng);
    }
    const anchorSet = new Set(anchors);
    const free = [];
    for (let i = 0; i < n; i++) if (!anchorSet.has(i)) free.push(i);
    const queue = shuffleWith(free, rng).map((i) => chars[i]);
    return {
      mode: config.mode,
      setId,
      anchors,
      queue,
      act: config.act == null ? null : config.act,
      wave: config.wave == null ? null : config.wave,
      level: config.level == null ? null : config.level,
      date: config.date == null ? null : config.date,
      verseIndex: config.verseIndex == null ? 0 : config.verseIndex,
      verseTotal: config.verseTotal == null ? 1 : config.verseTotal,
    };
  }

  // ---- spec builders --------------------------------------------------------
  function storySpec(actId, waveIdx, rng) {
    const act = H.ACTS.find((a) => a.id === Number(actId)) || H.ACTS[0];
    const w = clamp(Number(waveIdx) || 0, 0, act.waves.length - 1);
    const def = act.waves[w];
    return makeSpec(
      { mode: 'story', setId: act.set, anchorsCount: def.anchors, rule: def.rule, act: act.id, wave: w, verseIndex: 0, verseTotal: 1 },
      rng
    );
  }

  function practiceSpec(setId, level, rng, anchorsCount, anchorIndices) {
    const set = H.SETS[setId] || H.SETS['cons-plain'];
    const id = set.id;
    const n = set.chars.length;
    const lvl = level === 'easy' || level === 'hard' ? level : 'normal';
    if (Array.isArray(anchorIndices)) {
      return makeSpec({ mode: 'practice', setId: id, anchorIndices, level: lvl, verseIndex: 0, verseTotal: 1 }, rng);
    }
    let k;
    if (typeof anchorsCount === 'number') k = anchorsCount;
    else if (lvl === 'easy') k = Math.max(3, Math.round(n * 0.45));
    else if (lvl === 'hard') k = 2;
    else k = Math.max(2, Math.round(n * 0.25));
    k = clamp(k, 1, n - 1);
    return makeSpec({ mode: 'practice', setId: id, anchorsCount: k, level: lvl, verseIndex: 0, verseTotal: 1 }, rng);
  }

  function dailySpec(dateKey) {
    const date = dateKey || '2026-01-01';
    const rng = { next: mulberry(H.dailySeed(date)) };
    rng.int = (lo, hi) => lo + Math.floor(rng.next() * (hi - lo + 1));
    const verses = H.DAILY_VERSES.map((v, i) =>
      makeSpec({ mode: 'daily', setId: v.setId, anchorsCount: v.anchors, date, verseIndex: i, verseTotal: H.DAILY_VERSES.length }, rng)
    );
    const first = clone(verses[0]);
    first.verseTotal = verses.length;
    first.dailyVerses = verses;
    return first;
  }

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

  function weightedPickEndless(prevSetId, rng) {
    const list = H.ENDLESS.sets;
    let total = 0;
    for (const s of list) total += s.weight;
    let chosen = list[0].setId;
    for (let tries = 0; tries < 5; tries++) {
      let r = rng.next() * total;
      chosen = list[0].setId;
      for (const s of list) {
        r -= s.weight;
        if (r <= 0) {
          chosen = s.setId;
          break;
        }
      }
      if (chosen !== prevSetId) break;
    }
    if (chosen === prevSetId) {
      const others = list.filter((s) => s.setId !== prevSetId);
      if (others.length) chosen = others[Math.floor(rng.next() * others.length)].setId;
    }
    return chosen;
  }

  function endlessSpec(prevSetId, versesCleared, rng) {
    const setId = weightedPickEndless(prevSetId || null, rng);
    const n = H.charsOf(setId).length;
    const rates = H.ENDLESS.anchorRates;
    const rate = rates[Math.min(versesCleared, rates.length - 1)];
    let k = Math.round(n * rate);
    if (setId === 'jamo-40') k = Math.max(8, k);
    k = clamp(k, 2, n - 1);
    return makeSpec({ mode: 'endless', setId, anchorsCount: k, verseIndex: versesCleared, verseTotal: 0 }, rng);
  }

  function mixedSpec(difficulty, rng) {
    const d = clamp(Number(difficulty) || 1, 1, 4);
    let setId;
    let k;
    if (d === 1) {
      if (rng.next() < 0.5) {
        setId = 'cons-plain';
        k = 4 + Math.floor(rng.next() * 3);
      } else {
        setId = 'vowels-plain';
        k = 3 + Math.floor(rng.next() * 3);
      }
    } else if (d === 2) {
      if (rng.next() < 0.5) {
        setId = 'cons-all';
        k = 4 + Math.floor(rng.next() * 3);
      } else {
        setId = 'vowels-plain';
        k = 2;
      }
    } else if (d === 3) {
      const pick = Math.floor(rng.next() * 3);
      if (pick === 0) {
        setId = 'cons-all';
        k = 3;
      } else if (pick === 1) {
        setId = 'vowels-all';
        k = 5;
      } else {
        setId = 'syllables';
        k = 3;
      }
    } else {
      const pick = Math.floor(rng.next() * 3);
      if (pick === 0) {
        setId = 'jamo-40';
        k = 10;
      } else if (pick === 1) {
        setId = 'vowels-all';
        k = 2;
      } else {
        setId = 'syllables';
        k = 2;
      }
    }
    return makeSpec({ mode: 'mixed', setId, anchorsCount: k, level: 'd' + d, verseIndex: 0, verseTotal: 1 }, rng);
  }

  // Build a spec for a task descriptor (shared by bridge reset and headless env.task).
  function specForDescriptor(desc, random) {
    const d = desc || {};
    const rng = asRng(random);
    const sc = d.scenario;
    if (sc && typeof sc === 'object') {
      const s = sc;
      if (s.mode === 'story') return storySpec(s.act == null ? 1 : s.act, s.wave == null ? 0 : s.wave, rng);
      if (s.mode === 'practice') return practiceSpec(s.setId || 'cons-plain', s.level || 'normal', rng, s.anchorsCount, s.anchors);
      if (s.mode === 'daily') return dailySpec(s.date || d.date || '2026-01-01');
      if (s.mode === 'endless') return endlessSpec(null, 0, rng);
      if (s.mode === 'mixed') return mixedSpec(s.difficulty == null ? d.difficulty : s.difficulty, rng);
    }
    if (sc === 'story') return storySpec(d.act == null ? 1 : d.act, d.wave == null ? 0 : d.wave, rng);
    if (sc === 'practice') return practiceSpec(d.setId || 'cons-plain', d.level || 'normal', rng, d.anchorsCount, d.anchors);
    if (sc === 'daily') return dailySpec(d.date || '2026-01-01');
    if (sc === 'endless') return endlessSpec(null, 0, rng);
    return mixedSpec(d.difficulty == null ? 1 : d.difficulty, rng);
  }

  // ---------------------------------------------------------------------------
  // state lifecycle
  // ---------------------------------------------------------------------------
  function loadVerse(S, spec, opts) {
    const o = opts || {};
    const order = H.charsOf(spec.setId).slice();
    const anchorSet = new Set(spec.anchors || []);
    S.setId = spec.setId;
    S.order = order;
    S.sockets = order.map((ch, i) => ({ ch, state: anchorSet.has(i) ? 'anchor' : 'empty' }));
    S.queue = (spec.queue || []).slice();
    S.active = S.queue.length ? S.queue[0] : null;
    S.verseIndex = spec.verseIndex == null ? 0 : spec.verseIndex;
    S.total = S.queue.length;
    S.placed = 0;
    S.mistakes = 0;
    S.hints = 0;
    S.hintIndex = null;
    S.hintLevel = 0;
    S.hintsLeft = S.mode === 'practice' || S.mode === 'endless' ? -1 : HINT_LIMIT;
    S.phase = 'place';
    if (o.first) {
      S.act = spec.act == null ? null : spec.act;
      S.wave = spec.wave == null ? null : spec.wave;
      S.date = spec.date == null ? null : spec.date;
      S.level = spec.level == null ? null : spec.level;
      S.dailyVerses = spec.dailyVerses ? clone(spec.dailyVerses) : null;
      S.verseTotal = spec.verseTotal == null ? 1 : spec.verseTotal;
    }
  }

  function resetAll(S, spec) {
    S.mode = spec.mode;
    S.combo = 0;
    S.maxCombo = 0;
    S.score = 0;
    S.totalMistakes = 0;
    S.totalHints = 0;
    S.totalPlaced = 0;
    S.hearts = spec.mode === 'endless' ? H.ENDLESS.hearts : 0;
    S.maxHearts = S.hearts;
    S.versesCleared = 0;
    S.verseStars = [];
    S.doneTiles = 0;
    S.finished = false;
    S.dead = false;
    S.result = null;
    S.events = [];
    S._stepEvents = [];
    S.lastAction = null;
    loadVerse(S, spec, { first: true });
    if (S.mode === 'endless') S.verseTotal = 0;
    S.plannedTotal = S.mode === 'daily' && S.dailyVerses ? S.dailyVerses.reduce((sum, v) => sum + v.queue.length, 0) : S.total;
  }

  function statusOf(S) {
    if (!S) return 'playing';
    if (S.dead) return 'lost';
    if (S.finished) return 'won';
    return 'playing';
  }

  function progressOf(S) {
    if (!S) return 0;
    if (S.mode === 'daily' && S.plannedTotal > 0) return clamp((S.doneTiles + S.placed) / S.plannedTotal, 0, 1);
    if (!S.total) return S.finished ? 1 : 0;
    return clamp(S.placed / S.total, 0, 1);
  }

  // ---------------------------------------------------------------------------
  // queries used by rules, agents and the view
  // ---------------------------------------------------------------------------
  function hintsAllowed(S) {
    return S.hintsLeft !== 0;
  }

  // Ladder state: each press of ? (action "hint") advances one tier.
  function hintLevelOf(S) {
    return S && S.hintLevel ? clamp(S.hintLevel, 0, HINT_TIERS) : 0;
  }
  function hintsRemaining(S) {
    if (!S || !S.active) return false;
    return hintsAllowed(S) && hintLevelOf(S) < HINT_TIERS;
  }
  function seatOf(S, index) {
    const set = H.SETS[S.setId];
    if (set && set.groups) {
      for (const g of set.groups) if (index >= g.start && index < g.end) return index - g.start + 1;
    }
    return index + 1;
  }
  // Small consecutive slice of the canonical order around `index`, kept inside
  // the letter's own group (consonants / vowels / syllables) when it has one.
  function chunkAround(S, index, size) {
    const set = H.SETS[S.setId];
    let gStart = 0;
    let gEnd = S.order.length - 1;
    if (set && set.groups) {
      for (const g of set.groups) {
        if (index >= g.start && index < g.end) {
          gStart = g.start;
          gEnd = g.end - 1;
          break;
        }
      }
    }
    const span = gEnd - gStart + 1;
    const take = Math.min(size, span);
    const half = Math.floor((take - 1) / 2);
    let start = index - half;
    if (start < gStart) start = gStart;
    if (start + take - 1 > gEnd) start = gEnd - take + 1;
    const out = [];
    for (let i = start; i < start + take; i++) {
      out.push({ ch: S.order[i], target: i === index, index: i });
    }
    return out;
  }

  // Structured descriptor for tier `level` (1..HINT_TIERS) of the active letter.
  // The view turns this into localized text and visuals; rules stay text-free.
  function hintFor(S, level) {
    if (!S || !S.active || statusOf(S) !== 'playing') return null;
    const idx = correctIndexOf(S);
    if (idx < 0) return null;
    const lvl = clamp(Number(level) || hintLevelOf(S) + 1, 1, HINT_TIERS);
    const info = H.lookup(S.active) || {};
    const nb = neighborsOf(S, idx);
    let start = idx;
    while (start - 1 >= 0 && S.sockets[start - 1].state === 'empty') start--;
    let end = idx;
    while (end + 1 < S.sockets.length && S.sockets[end + 1].state === 'empty') end++;
    const zone = [];
    for (let i = start; i <= end; i++) zone.push(i);
    const set = H.SETS[S.setId];
    const ranges = set && set.groups
      ? set.groups.map((g) => ({ start: g.start, end: g.end, labelKey: g.labelKey || null }))
      : [{ start: 0, end: S.order.length, labelKey: null }];
    const full = S.order.map((ch, i) => ({ ch, target: i === idx, index: i }));
    const orderSet = new Set(S.order);
    const similar = typeof H.similarOf === 'function'
      ? H.similarOf(S.active).map((ch) => ({ ch, inSet: orderSet.has(ch) }))
      : [];
    const chunk =
      lvl === 1 ? chunkAround(S, idx, HINT_CHUNK_SMALL)
      : lvl === 2 ? chunkAround(S, idx, HINT_CHUNK_WIDE)
      : [];
    return {
      level: lvl,
      maxLevel: HINT_TIERS,
      ch: S.active,
      index: idx,
      ordinal: idx + 1,
      total: S.sockets.length,
      seat: seatOf(S, idx),
      group: info.group || 'consonant',
      kind: info.kind || 'plain',
      name: info.name || null,
      roman: info.roman || null,
      from: info.from ? info.from.slice() : null,
      prev: idx > 0 ? S.order[idx - 1] : null,
      next: idx + 1 < S.order.length ? S.order[idx + 1] : null,
      left: nb.left ? nb.left.ch : null,
      right: nb.right ? nb.right.ch : null,
      zone,
      zoneSize: zone.length,
      chunk,
      chunkSize: chunk.length,
      similar,
      full,
      ranges,
      reveal: lvl >= HINT_TIERS,
    };
  }

  function starRating(mistakes, hints) {
    if (mistakes === 0 && hints === 0) return 3;
    if (mistakes <= 1 && hints <= 1) return 2;
    return 1;
  }

  function correctIndexOf(S, ch) {
    return S.order.indexOf(ch == null ? S.active : ch);
  }

  function neighborsOf(S, index) {
    let left = null;
    let right = null;
    for (let i = index - 1; i >= 0; i--) {
      if (S.sockets[i].state !== 'empty') {
        left = { ch: S.sockets[i].ch, index: i, anchor: S.sockets[i].state === 'anchor' };
        break;
      }
    }
    for (let i = index + 1; i < S.sockets.length; i++) {
      if (S.sockets[i].state !== 'empty') {
        right = { ch: S.sockets[i].ch, index: i, anchor: S.sockets[i].state === 'anchor' };
        break;
      }
    }
    return { left, right };
  }

  function activeNeighbors(S) {
    if (!S.active) return { left: null, right: null };
    return neighborsOf(S, S.order.indexOf(S.active));
  }

  function actions(S) {
    const list = [];
    if (!S || statusOf(S) !== 'playing') return list;
    if (S.active) {
      for (let i = 0; i < S.sockets.length; i++) {
        if (S.sockets[i].state === 'empty') {
          list.push({ id: 'place:' + i, type: 'place', at: 'sock:' + i, index: i, char: S.active, label: 'place ' + S.active });
        }
      }
      if (hintsRemaining(S)) {
        const nextLevel = hintLevelOf(S) + 1;
        list.push({ id: 'hint', type: 'hint', level: nextLevel, maxLevel: HINT_TIERS, label: 'hint' });
      }
    }
    list.push({ id: 'wait', type: 'wait', idle: true, label: 'wait' });
    return list;
  }

  function buildResult(S, outcome) {
    return {
      mode: S.mode,
      outcome,
      score: S.score,
      stars: S.verseStars.slice(),
      mistakes: S.totalMistakes,
      hints: S.totalHints,
      maxCombo: S.maxCombo,
      placed: S.totalPlaced,
      versesCleared: S.versesCleared,
      set: S.setId,
      act: S.act,
      wave: S.wave,
      verseIndex: S.verseIndex,
      date: S.date,
      level: S.level,
      hearts: S.hearts,
      perfect: S.totalMistakes === 0 && S.totalHints === 0,
    };
  }

  function ruleIdFor(ch) {
    const info = H.lookup(ch);
    if (!info) return 'K1';
    if (info.group === 'consonant') return info.kind === 'double' ? 'K3' : 'K1';
    if (info.group === 'vowel') return info.kind === 'compound' ? 'K4' : 'K2';
    return 'K5';
  }

  // ---------------------------------------------------------------------------
  // apply: the single mutation point
  // ---------------------------------------------------------------------------
  function apply(S, action, t) {
    if (!action || !S) return;
    S.events = [];
    if (statusOf(S) !== 'playing') return;
    if (action.id === 'wait') return;

    if (action.id === 'hint') {
      if (!S.active || !hintsRemaining(S)) return;
      const idx = correctIndexOf(S);
      const ch = S.active;
      const level = hintLevelOf(S) + 1;
      S.score = Math.max(0, S.score - HINT_COST);
      S.hints++;
      S.totalHints++;
      if (S.hintsLeft > 0) S.hintsLeft--;
      S.hintLevel = level;
      if (level >= HINT_TIERS) S.hintIndex = idx;
      S.events.push({
        kind: 'hint',
        level,
        maxLevel: HINT_TIERS,
        index: idx,
        ch,
        penalty: HINT_COST,
        hintsLeft: S.hintsLeft,
        reveal: level >= HINT_TIERS,
      });
      S.phase = 'hint';
      return;
    }

    let idx = -1;
    if (typeof action.id === 'string' && action.id.indexOf('place:') === 0) idx = Number(action.id.slice(6));
    else if (typeof action.index === 'number') idx = action.index;
    if (!Number.isInteger(idx) || idx < 0 || idx >= S.sockets.length) return;
    if (!S.active || S.sockets[idx].state !== 'empty') return;

    const ch = S.active;
    const correct = correctIndexOf(S);
    const info = H.lookup(ch) || {};

    if (idx === correct) {
      const before = S.combo;
      const mult = 1 + COMBO_STEP * Math.min(before, COMBO_CAP);
      const points = Math.round(BASE_POINTS * mult);
      S.combo = before + 1;
      if (S.combo > S.maxCombo) S.maxCombo = S.combo;
      S.score += points;
      S.placed++;
      S.totalPlaced++;
      S.sockets[idx].state = 'filled';
      S.hintIndex = null;
      S.hintLevel = 0;
      S.queue.shift();
      S.active = S.queue.length ? S.queue[0] : null;
      const clears = S.queue.length === 0;
      S.events.push({
        kind: 'place',
        index: idx,
        ch,
        points,
        combo: S.combo,
        comboBefore: before,
        mult,
        equation: info.from ? info.from.join(' + ') : null,
        charKind: info.kind || 'plain',
        group: info.group || 'consonant',
        clears,
      });

      if (clears) {
        const stars = starRating(S.mistakes, S.hints);
        const perfect = S.mistakes === 0;
        const silent = S.hints === 0;
        const perfectBonus = perfect ? PERFECT_BONUS : 0;
        const silentBonus = silent ? SILENT_BONUS : 0;
        S.score += perfectBonus + silentBonus;
        S.verseStars.push(stars);
        S.versesCleared++;
        S.doneTiles += S.total;
        S.events.push({
          kind: 'verse',
          stars,
          perfect,
          silent,
          bonus: perfectBonus + silentBonus,
          perfectBonus,
          silentBonus,
          score: S.score,
          mistakes: S.mistakes,
          hints: S.hints,
          maxCombo: S.maxCombo,
          verseIndex: S.verseIndex,
          verseTotal: S.verseTotal,
        });

        if (S.mode === 'endless') {
          const healed = S.hearts < S.maxHearts;
          if (healed) S.hearts++;
          const rng = toolsToRng(t);
          S.verseIndex = S.verseIndex + 1;
          const nextSpec = endlessSpec(S.setId, S.versesCleared, rng);
          nextSpec.verseIndex = S.verseIndex;
          loadVerse(S, nextSpec, { first: false });
          S.events.push({ kind: 'advance', verseIndex: S.verseIndex, setId: S.setId, total: S.total, healed, hearts: S.hearts });
        } else if (S.mode === 'daily' && S.dailyVerses && S.verseIndex + 1 < S.dailyVerses.length) {
          S.verseIndex++;
          const vs = clone(S.dailyVerses[S.verseIndex]);
          vs.mode = 'daily';
          vs.verseIndex = S.verseIndex;
          vs.verseTotal = S.dailyVerses.length;
          loadVerse(S, vs, { first: false });
          S.events.push({ kind: 'advance', verseIndex: S.verseIndex, setId: S.setId, total: S.total, hearts: 0, healed: false });
        } else {
          S.finished = true;
          S.phase = 'won';
          S.result = buildResult(S, 'won');
          S.events.push({ kind: 'win', result: S.result });
        }
      }
      return;
    }

    // wrong socket
    const nb = neighborsOf(S, correct);
    S.combo = 0;
    S.mistakes++;
    S.totalMistakes++;
    S.events.push({
      kind: 'miss',
      index: idx,
      ch,
      correct,
      left: nb.left,
      right: nb.right,
      heartsLeft: S.mode === 'endless' ? Math.max(0, S.hearts - 1) : 0,
    });
    if (S.mode === 'endless') {
      S.hearts--;
      if (S.hearts <= 0) {
        S.hearts = 0;
        S.dead = true;
        S.phase = 'lost';
        S.result = buildResult(S, 'lost');
        S.events.push({ kind: 'lose', result: S.result });
      }
    }
  }

  function tagsFor(S, action) {
    if (!S || !action) return [];
    if (action.type !== 'place' || !S.active) return [];
    const ruleId = ruleIdFor(S.active);
    const idx = typeof action.index === 'number' ? action.index : typeof action.id === 'string' && action.id.indexOf('place:') === 0 ? Number(action.id.slice(6)) : -1;
    const correct = correctIndexOf(S);
    const ok = idx === correct && S.sockets[idx] && S.sockets[idx].state === 'empty';
    return [ruleId + (ok ? ':follow' : ':violate')];
  }

  // ---------------------------------------------------------------------------
  // Game-Anything kernel interface + headless env hooks
  // ---------------------------------------------------------------------------
  const init = function (seed, t) {
    void seed;
    const S = this;
    const rng = toolsToRng(t);
    const spec = storySpec(1, 0, rng);
    resetAll(S, spec);
  };

  const env = {
    version: 1,
    observe(S) {
      return {
        mode: S.mode,
        setId: S.setId,
        sockets: S.sockets.map((s) => (s.state === 'empty' ? null : s.ch)),
        active: S.active,
        remaining: S.queue.length,
        score: S.score,
        combo: S.combo,
        hearts: S.hearts,
        hintsLeft: S.hintsLeft,
        hintsUsed: S.hints,
        hintLevel: hintLevelOf(S),
        hintsMaxLevel: HINT_TIERS,
        mistakes: S.mistakes,
        placed: S.placed,
        total: S.total,
        verseIndex: S.verseIndex,
        verseTotal: S.verseTotal,
        phase: S.phase,
      };
    },
    toText(obs, seat) {
      void seat;
      const glyph = (x) => (x == null ? '·' : x);
      const row = obs.sockets.map(glyph).join(' ');
      return [
        'Hangul constellation (' + obs.mode + ' / ' + obs.setId + '), verse ' + (obs.verseIndex + 1) + '.',
        'Slots left to right: ' + row,
        'Fallen star to place now: ' + glyph(obs.active) + ' (' + obs.remaining + ' tiles remain).',
        'Empty slots are open; place the active letter where it belongs in the canonical order.',
        'Score ' + obs.score + ', combo ' + obs.combo + ', hearts ' + obs.hearts + ', hints left ' + obs.hintsLeft + '.',
      ].join('\n');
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
    task(desc, random) {
      const d = desc || {};
      const spec = specForDescriptor(d, random);
      return {
        descriptor: {
          seed: d.seed == null ? 1 : d.seed,
          split: d.split || 'train',
          difficulty: d.difficulty == null ? 1 : d.difficulty,
          scenario: typeof d.scenario === 'string' ? d.scenario : d.scenario && typeof d.scenario === 'object' ? d.scenario.mode || 'mixed' : 'mixed',
        },
        spec,
      };
    },
    setup(S, taskObj) {
      const t = taskObj && taskObj.spec ? taskObj.spec : taskObj;
      resetAll(S, t);
    },
    verify(S, seat, taskObj) {
      void seat;
      void taskObj;
      const outcome = statusOf(S);
      return {
        success: outcome === 'won',
        outcome,
        score: S.score,
        metrics: {
          mistakes: S.totalMistakes,
          hints: S.totalHints,
          maxCombo: S.maxCombo,
          versesCleared: S.versesCleared,
          stars: S.verseStars.reduce((a, b) => a + b, 0),
        },
      };
    },
    counterfactual(S) {
      const a = clone(S);
      a._rng = (a._rng ^ 0x51ed270b) >>> 0;
      if (a.queue.length > 2) {
        const tail = a.queue.slice(1).reverse();
        a.queue = [a.queue[0]].concat(tail);
      }
      const b = clone(S);
      b._rng = (b._rng + 0x9e3779b9) >>> 0;
      if (b.queue.length > 2) {
        const tail = b.queue.slice(1);
        b.queue = [b.queue[0]].concat(tail.slice(1), tail.slice(0, 1));
      }
      return [a, b];
    },
    reward(S, seat) {
      void seat;
      const st = statusOf(S);
      return st === 'won' ? 1 : st === 'lost' ? -1 : 0;
    },
  };

  const GAME_RULES = {
    id: 'ganada-melody-of-stars',
    init,
    actions,
    apply,
    status: statusOf,
    progress: progressOf,
    tags: tagsFor,
    env,
    // constants + helpers for the view / tests
    constants: {
      HINT_LIMIT,
      HINT_TIERS,
      HINT_CHUNK_SMALL,
      HINT_CHUNK_WIDE,
      HINT_COST,
      BASE_POINTS,
      COMBO_STEP,
      COMBO_CAP,
      PERFECT_BONUS,
      SILENT_BONUS,
    },
    helpers: {
      stars: starRating,
      activeNeighbors,
      neighborsOf,
      correctIndexOf,
      hintsAllowed,
      hintsRemaining,
      hintLevelOf,
      hintFor,
      chunkAround,
      seatOf,
      ruleIdFor,
      anchorIndices,
    },
    build: {
      storySpec,
      practiceSpec,
      dailySpec,
      endlessSpec,
      mixedSpec,
      specForDescriptor,
    },
  };

  root.GAME_RULES = GAME_RULES;
  root.GAME_ENV = env;
})(typeof window !== 'undefined' ? window : globalThis);
