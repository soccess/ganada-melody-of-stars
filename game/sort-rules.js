// 글쇠 줄세우기 — pure rules for arranging randomly scattered Hangul jamo or composed syllables in canonical order.
// Supports jamo sets, 가~하, and Hangul syllable comparison modes (초성 / 중성 / 종성 / 종합 한글).
// No DOM, no timers, no Math.random, no Date. State is plain JSON; seeded RNG lives in S._rng.
(function (root) {
  'use strict';
  const H = root.HANGUL;
  if (!H) throw new Error('HANGUL data must load before sort-rules.js');

  const VERSION = 1;
  const COUNTS = [5, 7, 10];
  const SET_IDS = ['mixed', 'cons-plain', 'vowels-plain', 'cons-all', 'vowels-all', 'jamo-40', 'syllables', 'syl-cho', 'syl-jung', 'syl-jong', 'syl-mix'];
  const MIXED_POOL = ['cons-plain', 'vowels-plain', 'cons-all', 'vowels-all', 'syllables', 'syl-cho', 'syl-jung', 'syl-jong', 'syl-mix'];
  const SYLLABLE_MODES = ['syl-cho', 'syl-jung', 'syl-jong', 'syl-mix'];

  const COMMON_JUNG = [0, 1, 2, 4, 5, 6, 8, 9, 12, 13, 14, 16, 17, 18, 19, 20];
  const OPTIONAL_JONG = [0, 0, 0, 0, 1, 4, 8, 16, 17, 21];

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const clone = (x) => JSON.parse(JSON.stringify(x));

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

  function makeRngFromFn(fn) {
    return {
      next: fn,
      int: (lo, hi) => lo + Math.floor(fn() * (hi - lo + 1)),
      pick: (arr) => arr[Math.floor(fn() * arr.length)],
    };
  }
  function asRng(random) {
    if (random && typeof random.next === 'function') {
      return {
        next: () => random.next(),
        int: typeof random.int === 'function' ? (lo, hi) => random.int(lo, hi) : (lo, hi) => lo + Math.floor(random.next() * (hi - lo + 1)),
      };
    }
    if (typeof random === 'function') return makeRngFromFn(random);
    return makeRngFromFn(mulberry(1));
  }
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

  function resolveSetId(raw, rng) {
    if (raw && raw !== 'mixed' && (H.SETS[raw] || SYLLABLE_MODES.includes(raw))) return raw;
    return MIXED_POOL[rng.int(0, MIXED_POOL.length - 1)];
  }

  function isSortedIds(ids, tileMap) {
    for (let i = 0; i < ids.length; i++) {
      const t = tileMap[ids[i]];
      if (!t || t.rank !== i) return false;
    }
    return true;
  }

  function scatterIds(ids, tileMap, rng, forbidSorted) {
    if (ids.length <= 1) return ids.slice();
    let out = shuffleWith(ids, rng);
    let tries = 0;
    while (forbidSorted && isSortedIds(out, tileMap) && tries < 8) {
      out = shuffleWith(ids, rng);
      tries++;
    }
    if (forbidSorted && isSortedIds(out, tileMap)) {
      const tmp = out[0];
      out[0] = out[1];
      out[1] = tmp;
    }
    return out;
  }

  function tileById(S, id) {
    if (!S || !id) return null;
    for (let i = 0; i < S.tiles.length; i++) if (S.tiles[i].id === id) return S.tiles[i];
    return null;
  }
  function tileMapOf(S) {
    const map = {};
    for (const t of S.tiles) map[t.id] = t;
    return map;
  }
  function slotOfTile(S, id) {
    for (let i = 0; i < S.slots.length; i++) if (S.slots[i].tileId === id) return i;
    return -1;
  }
  function allFilled(S) {
    return S.slots.length > 0 && S.slots.every((s) => s.tileId !== null);
  }
  function starRating(wrongChecks, hints) {
    if (wrongChecks === 0 && hints === 0) return 3;
    if (wrongChecks <= 1 && hints <= 1) return 2;
    return 1;
  }
  function ruleTagFor(ch) {
    const info = H.lookup(ch);
    if (!info) return 'K5';
    if (info.group === 'consonant') return info.kind === 'double' ? 'K3' : 'K1';
    if (info.group === 'vowel') return info.kind === 'compound' ? 'K4' : 'K2';
    return 'K5';
  }

  // ---------------------------------------------------------------------------
  // Syllable sequence builders (exact Korean dictionary order: cho -> jung -> jong)
  // ---------------------------------------------------------------------------
  function pickCommonJung(rng) {
    return rng.next() < 0.78 ? COMMON_JUNG[rng.int(0, COMMON_JUNG.length - 1)] : rng.int(0, 20);
  }
  function pickOptionalJong(rng) {
    return OPTIONAL_JONG[rng.int(0, OPTIONAL_JONG.length - 1)];
  }
  function buildSyllableSet(setId, count, rng) {
    if (setId === 'syl-cho') {
      const jung = pickCommonJung(rng);
      const jong = pickOptionalJong(rng);
      const chos = shuffleWith(Array.from({ length: 19 }, (_, i) => i), rng)
        .slice(0, clamp(count, 3, 14))
        .sort((a, b) => a - b);
      return {
        answer: chos.map((c) => H.composeSyllable(c, jung, jong)),
        origIndices: chos,
        axis: 'cho',
        group: 'syllable',
      };
    }
    if (setId === 'syl-jung') {
      const cho = rng.int(0, 18);
      const jong = pickOptionalJong(rng);
      const jungs = shuffleWith(Array.from({ length: 21 }, (_, i) => i), rng)
        .slice(0, clamp(count, 3, 14))
        .sort((a, b) => a - b);
      return {
        answer: jungs.map((j) => H.composeSyllable(cho, j, jong)),
        origIndices: jungs,
        axis: 'jung',
        group: 'syllable',
      };
    }
    if (setId === 'syl-jong') {
      const cho = rng.int(0, 18);
      const jung = pickCommonJung(rng);
      const pool = Array.from({ length: 28 }, (_, i) => i);
      const chosen = new Set();
      if (rng.next() < 0.7) chosen.add(0);
      const shuffled = shuffleWith(pool, rng);
      for (const f of shuffled) {
        if (chosen.size >= clamp(count, 3, 14)) break;
        chosen.add(f);
      }
      const jongs = Array.from(chosen).sort((a, b) => a - b);
      return {
        answer: jongs.map((f) => H.composeSyllable(cho, jung, f)),
        origIndices: jongs,
        axis: 'jong',
        group: 'syllable',
      };
    }
    // syl-mix: deliberately combine same-(cho,jung) pairs, same-cho pairs, and distinct-cho syllables.
    const n = clamp(count, 3, 14);
    const chosen = new Set();
    const choA = rng.int(0, 18);
    const jungA = pickCommonJung(rng);
    const jongList = shuffleWith([0].concat(H.COMMON_JONG), rng);
    chosen.add(H.composeSyllable(choA, jungA, jongList[0]));
    chosen.add(H.composeSyllable(choA, jungA, jongList[1]));
    const jungPool = shuffleWith(Array.from({ length: 21 }, (_, i) => i).filter((j) => j !== jungA), rng);
    if (n >= 4) chosen.add(H.composeSyllable(choA, jungPool[0], 0));
    if (n >= 6) {
      const choB = rng.int(0, 18);
      const jungB = pickCommonJung(rng);
      const j2 = shuffleWith(Array.from({ length: 21 }, (_, i) => i).filter((j) => j !== jungB), rng);
      chosen.add(H.composeSyllable(choB, jungB, 0));
      chosen.add(H.composeSyllable(choB, j2[0], 0));
    }
    if (n >= 8) {
      const choC = rng.int(0, 18);
      const jungC = pickCommonJung(rng);
      const f2 = shuffleWith([0].concat(H.COMMON_JONG), rng);
      chosen.add(H.composeSyllable(choC, jungC, f2[0]));
      chosen.add(H.composeSyllable(choC, jungC, f2[1]));
    }
    let guard = 0;
    while (chosen.size < n && guard++ < 200) {
      const c = rng.int(0, 18);
      const j = pickCommonJung(rng);
      const f = rng.next() < 0.45 ? H.COMMON_JONG[rng.int(0, H.COMMON_JONG.length - 1)] : 0;
      chosen.add(H.composeSyllable(c, j, f));
    }
    const answer = Array.from(chosen).sort((a, b) => a.charCodeAt(0) - b.charCodeAt(0));
    return {
      answer,
      origIndices: answer.map((ch) => ch.charCodeAt(0) - 0xac00),
      axis: 'mix',
      group: 'syllable',
    };
  }

  // ---------------------------------------------------------------------------
  // State lifecycle
  // ---------------------------------------------------------------------------
  function buildSpec(desc, random) {
    const d = desc || {};
    const rng = asRng(random);
    const requestedSet = SET_IDS.includes(d.setId) ? d.setId : 'mixed';
    const setId = resolveSetId(requestedSet, rng);
    const rawCount = d.count != null && Number.isFinite(Number(d.count)) ? Number(d.count) : 5;
    let answer;
    let origIndices;
    let axis = 'order';
    let group = 'syllable';

    if (SYLLABLE_MODES.includes(setId)) {
      const built = buildSyllableSet(setId, rawCount, rng);
      answer = built.answer;
      origIndices = built.origIndices;
      axis = built.axis;
      group = built.group;
    } else {
      const chars = H.charsOf(setId);
      const maxN = Math.min(chars.length, 14);
      const count = clamp(Math.round(rawCount), 3, maxN);
      origIndices = shuffleWith(Array.from({ length: chars.length }, (_, i) => i), rng)
        .slice(0, count)
        .sort((a, b) => a - b);
      answer = origIndices.map((i) => chars[i]);
      group = H.SETS[setId].group;
    }

    const tiles = answer.map((ch, i) => ({ id: 't' + i, ch, rank: i, origIndex: origIndices[i] }));
    const map = {};
    for (const t of tiles) map[t.id] = t;
    const trayOrder = scatterIds(tiles.map((t) => t.id), map, rng, true);
    return {
      requestedSet,
      setId,
      axis,
      count: answer.length,
      answer,
      tiles,
      trayOrder,
      group,
    };
  }

  function resetState(S, spec) {
    const sp = spec && Array.isArray(spec.tiles) ? spec : buildSpec({}, mulberry(1));
    S.requestedSet = sp.requestedSet || sp.setId;
    S.setId = sp.setId;
    S.axis = sp.axis || 'order';
    S.group = sp.group || (H.SETS[sp.setId] ? H.SETS[sp.setId].group : 'syllable');
    S.count = sp.tiles.length;
    S.answer = sp.answer.slice();
    S.tiles = clone(sp.tiles);
    S.trayOrder = sp.trayOrder.slice();
    S.slots = sp.tiles.map(() => ({ tileId: null, locked: false, wrong: false }));
    S.checks = 0;
    S.wrongChecks = 0;
    S.hints = 0;
    S.hintTileId = null;
    S.hintSlot = null;
    S.hintInfo = null;
    S.finished = false;
    S.phase = 'arrange';
    S.stars = 0;
    S.points = 0;
    S.result = null;
    S.events = [];
  }

  function init(seed, t) {
    const rng = t && typeof t.rand === 'function' ? makeRngFromFn(() => t.rand()) : mulberry(seed || 1);
    resetState(this, buildSpec({ setId: 'mixed', count: 5 }, rng));
  }

  function statusOf(S) {
    if (!S) return 'playing';
    return S.finished ? 'won' : 'playing';
  }

  function progressOf(S) {
    if (!S || !S.count) return 0;
    if (S.finished) return 1;
    let filled = 0;
    for (const sl of S.slots) if (sl.tileId !== null) filled++;
    return clamp(filled / S.count, 0, 1);
  }

  function phaseOf(S) {
    return S ? S.phase : 'arrange';
  }

  // ---------------------------------------------------------------------------
  // Hint descriptor (ordered neighbors + similar sibling glyphs side by side)
  // ---------------------------------------------------------------------------
  function sliceWindow(list, idx, size) {
    const take = Math.min(size, list.length);
    const half = Math.floor((take - 1) / 2);
    let start = idx - half;
    if (start < 0) start = 0;
    if (start + take > list.length) start = list.length - take;
    const out = [];
    for (let i = start; i < start + take; i++) {
      out.push({ ch: list[i], target: i === idx });
    }
    return out;
  }

  function decideAxis(S, targetIdx) {
    if (S.axis === 'cho' || S.axis === 'jung' || S.axis === 'jong') return S.axis;
    if (S.axis === 'mix') {
      const cur = H.decomposeSyllable(S.tiles[targetIdx].ch);
      const refIdx = targetIdx > 0 ? targetIdx - 1 : targetIdx + 1 < S.tiles.length ? targetIdx + 1 : -1;
      const ref = refIdx >= 0 ? H.decomposeSyllable(S.tiles[refIdx].ch) : null;
      if (cur && ref) {
        if (cur.cho !== ref.cho) return 'cho';
        if (cur.jung !== ref.jung) return 'jung';
        return 'jong';
      }
      return 'cho';
    }
    return 'order';
  }

  function buildHintInfo(S, targetIdx) {
    const tile = S.tiles[targetIdx];
    const ch = tile.ch;
    const axis = decideAxis(S, targetIdx);
    let chunk = [];
    let similar = [];

    if (axis === 'cho' || axis === 'jung' || axis === 'jong') {
      const parts = H.decomposeSyllable(ch);
      if (parts) {
        if (axis === 'cho') {
          const all = H.CHO_LIST.map((_, i) => H.composeSyllable(i, parts.jung, parts.jong));
          chunk = sliceWindow(all, parts.cho, 5);
        } else if (axis === 'jung') {
          const all = H.JUNG_LIST.map((_, i) => H.composeSyllable(parts.cho, i, parts.jong));
          chunk = sliceWindow(all, parts.jung, 5);
        } else {
          const all = H.JONG_LIST.map((_, i) => H.composeSyllable(parts.cho, parts.jung, i));
          chunk = sliceWindow(all, parts.jong, 5);
        }
        similar = H.similarOf(ch, { axis });
      }
    } else if (H.SETS[S.setId]) {
      const set = H.SETS[S.setId];
      const order = set.chars;
      const idx = order.indexOf(ch);
      if (set.groups) {
        const g = set.groups.find((gr) => idx >= gr.start && idx < gr.end);
        const sub = g ? order.slice(g.start, g.end) : order;
        chunk = sliceWindow(sub, g ? idx - g.start : idx, 5);
      } else {
        chunk = sliceWindow(order, idx, 5);
      }
      similar = H.similarOf(ch);
    }

    return {
      slot: targetIdx,
      tileId: tile.id,
      ch,
      axis,
      chunk,
      similar,
    };
  }

  // ---------------------------------------------------------------------------
  // Action normalisation + legal actions
  // ---------------------------------------------------------------------------
  function normalizeAction(action) {
    if (action == null) return null;
    let a;
    if (typeof action === 'string') {
      const parts = action.split(':');
      if (parts[0] === 'pick' && parts[1]) a = { type: 'pick', tileId: parts[1] };
      else if (parts[0] === 'unplace' && parts[1] !== undefined) a = { type: 'unplace', slot: Number(parts[1]) };
      else if (parts[0] === 'place' && parts[1] && parts[2] !== undefined) a = { type: 'place', tileId: parts[1], slot: Number(parts[2]) };
      else if (parts[0] === 'swap' && parts[1] !== undefined && parts[2] !== undefined) a = { type: 'swap', a: Number(parts[1]), b: Number(parts[2]) };
      else a = { type: parts[0] };
    } else if (typeof action === 'object') {
      a = Object.assign({}, action);
    } else return null;

    if (a.type === 'pick') {
      if (typeof a.tileId !== 'string') return null;
      a.id = 'pick:' + a.tileId;
    } else if (a.type === 'unplace') {
      a.slot = Number(a.slot);
      if (!Number.isInteger(a.slot)) return null;
      a.id = 'unplace:' + a.slot;
    } else if (a.type === 'place') {
      a.slot = Number(a.slot);
      if (typeof a.tileId !== 'string' || !Number.isInteger(a.slot)) return null;
      a.id = 'place:' + a.tileId + ':' + a.slot;
    } else if (a.type === 'swap') {
      a.a = Number(a.a);
      a.b = Number(a.b);
      if (!Number.isInteger(a.a) || !Number.isInteger(a.b)) return null;
      a.id = 'swap:' + a.a + ':' + a.b;
    } else if (['shuffle', 'check', 'hint', 'reset', 'wait'].includes(a.type)) {
      a.id = a.type;
    } else {
      return null;
    }
    return a;
  }

  function actions(S) {
    const list = [];
    if (!S) return list;
    if (!S.finished) {
      const firstEmpty = S.slots.findIndex((sl) => sl.tileId === null);
      if (firstEmpty >= 0) {
        for (const id of S.trayOrder) list.push({ id: 'pick:' + id, type: 'pick', tileId: id });
      }
      for (let i = 0; i < S.slots.length; i++) {
        if (S.slots[i].tileId !== null && !S.slots[i].locked) {
          list.push({ id: 'unplace:' + i, type: 'unplace', slot: i });
        }
      }
      if (S.trayOrder.length >= 2) list.push({ id: 'shuffle', type: 'shuffle' });
      if (allFilled(S)) list.push({ id: 'check', type: 'check' });
      if (S.slots.some((sl, i) => !sl.locked && (!sl.tileId || tileById(S, sl.tileId).rank !== i))) {
        list.push({ id: 'hint', type: 'hint' });
      }
      if (S.slots.some((sl) => sl.tileId !== null && !sl.locked)) list.push({ id: 'reset', type: 'reset' });
    }
    list.push({ id: 'wait', type: 'wait', idle: true });
    return list;
  }

  function isLegal(S, a) {
    if (!S || !a) return false;
    if (a.type === 'wait') return true;
    if (S.finished) return false;
    if (a.type === 'pick') return S.trayOrder.includes(a.tileId) && S.slots.some((sl) => sl.tileId === null);
    if (a.type === 'unplace') return a.slot >= 0 && a.slot < S.slots.length && S.slots[a.slot].tileId !== null && !S.slots[a.slot].locked;
    if (a.type === 'place') {
      if (a.slot < 0 || a.slot >= S.slots.length || S.slots[a.slot].locked) return false;
      if (!tileById(S, a.tileId)) return false;
      const fromSlot = slotOfTile(S, a.tileId);
      if (fromSlot >= 0 && S.slots[fromSlot].locked) return false;
      return fromSlot >= 0 || S.trayOrder.includes(a.tileId);
    }
    if (a.type === 'swap') {
      if (a.a < 0 || a.a >= S.slots.length || a.b < 0 || a.b >= S.slots.length || a.a === a.b) return false;
      return !S.slots[a.a].locked && !S.slots[a.b].locked;
    }
    if (a.type === 'shuffle') return S.trayOrder.length >= 2;
    if (a.type === 'check') return allFilled(S);
    if (a.type === 'hint') return S.slots.some((sl) => !sl.locked);
    if (a.type === 'reset') return S.slots.some((sl) => sl.tileId !== null && !sl.locked);
    return false;
  }

  // ---------------------------------------------------------------------------
  // apply
  // ---------------------------------------------------------------------------
  function clearWrong(S) {
    for (const sl of S.slots) sl.wrong = false;
  }
  function clearHintState(S) {
    S.hintTileId = null;
    S.hintSlot = null;
    S.hintInfo = null;
  }

  function apply(S, action, t) {
    const a = normalizeAction(action);
    S.events = [];
    if (!a || !isLegal(S, a)) return;
    const rng = t && typeof t.rand === 'function' ? makeRngFromFn(() => t.rand()) : makeRngFromFn(mulberry(S._rng || 1));

    if (a.type === 'wait') return;

    if (a.type === 'pick') {
      const slotIdx = S.slots.findIndex((sl) => sl.tileId === null);
      if (slotIdx < 0) return;
      S.trayOrder = S.trayOrder.filter((id) => id !== a.tileId);
      S.slots[slotIdx].tileId = a.tileId;
      S.slots[slotIdx].wrong = false;
      if (S.hintTileId === a.tileId) clearHintState(S);
      const tile = tileById(S, a.tileId);
      S.events.push({ kind: 'pick', tileId: a.tileId, ch: tile.ch, slot: slotIdx, rank: tile.rank });
      return;
    }

    if (a.type === 'unplace') {
      const sl = S.slots[a.slot];
      const tileId = sl.tileId;
      sl.tileId = null;
      sl.wrong = false;
      S.trayOrder.push(tileId);
      const tile = tileById(S, tileId);
      S.events.push({ kind: 'unplace', tileId, ch: tile.ch, slot: a.slot });
      return;
    }

    if (a.type === 'place') {
      const targetSlot = S.slots[a.slot];
      const fromSlot = slotOfTile(S, a.tileId);
      const displacedId = targetSlot.tileId;
      if (fromSlot === a.slot) return;
      if (fromSlot >= 0) {
        S.slots[fromSlot].tileId = displacedId;
        S.slots[fromSlot].wrong = false;
      } else {
        S.trayOrder = S.trayOrder.filter((id) => id !== a.tileId);
        if (displacedId) S.trayOrder.push(displacedId);
      }
      targetSlot.tileId = a.tileId;
      targetSlot.wrong = false;
      if (S.hintTileId === a.tileId) clearHintState(S);
      const tile = tileById(S, a.tileId);
      S.events.push({ kind: 'place', tileId: a.tileId, ch: tile.ch, slot: a.slot, fromSlot, displacedId, rank: tile.rank });
      return;
    }

    if (a.type === 'swap') {
      const tmp = S.slots[a.a].tileId;
      S.slots[a.a].tileId = S.slots[a.b].tileId;
      S.slots[a.b].tileId = tmp;
      S.slots[a.a].wrong = false;
      S.slots[a.b].wrong = false;
      S.events.push({ kind: 'swap', a: a.a, b: a.b });
      return;
    }

    if (a.type === 'shuffle') {
      const prev = S.trayOrder.slice();
      const map = tileMapOf(S);
      S.trayOrder = scatterIds(S.trayOrder, map, rng, false);
      if (S.trayOrder.length >= 2 && S.trayOrder.every((id, i) => id === prev[i])) {
        const tmp = S.trayOrder[0];
        S.trayOrder[0] = S.trayOrder[1];
        S.trayOrder[1] = tmp;
      }
      S.events.push({ kind: 'shuffle' });
      return;
    }

    if (a.type === 'reset') {
      clearWrong(S);
      clearHintState(S);
      for (const sl of S.slots) {
        if (!sl.locked && sl.tileId !== null) {
          S.trayOrder.push(sl.tileId);
          sl.tileId = null;
        }
      }
      const map = tileMapOf(S);
      S.trayOrder = scatterIds(S.trayOrder, map, rng, S.trayOrder.length === S.count);
      S.events.push({ kind: 'reset' });
      return;
    }

    if (a.type === 'hint') {
      const targetIdx = S.slots.findIndex((sl, i) => !sl.locked && (!sl.tileId || tileById(S, sl.tileId).rank !== i));
      if (targetIdx < 0) return;
      const correctTile = S.tiles[targetIdx];
      if (S.hintTileId !== correctTile.id || S.hintSlot !== targetIdx) {
        const info = buildHintInfo(S, targetIdx);
        S.hintTileId = correctTile.id;
        S.hintSlot = targetIdx;
        S.hintInfo = info;
        S.hints++;
        S.events.push(Object.assign({ kind: 'hint', step: 1 }, info));
      } else {
        const fromSlot = slotOfTile(S, correctTile.id);
        const displacedId = S.slots[targetIdx].tileId;
        if (fromSlot >= 0) {
          S.slots[fromSlot].tileId = displacedId;
          S.slots[fromSlot].wrong = false;
        } else {
          S.trayOrder = S.trayOrder.filter((id) => id !== correctTile.id);
          if (displacedId) S.trayOrder.push(displacedId);
        }
        S.slots[targetIdx].tileId = correctTile.id;
        S.slots[targetIdx].locked = true;
        S.slots[targetIdx].wrong = false;
        const info = buildHintInfo(S, targetIdx);
        clearHintState(S);
        S.events.push(Object.assign({ kind: 'hint', step: 2 }, info));
      }
      return;
    }

    if (a.type === 'check') {
      S.checks++;
      const wrongSlots = [];
      let correctCount = 0;
      for (let i = 0; i < S.slots.length; i++) {
        const sl = S.slots[i];
        const tile = tileById(S, sl.tileId);
        if (tile && tile.rank === i) {
          sl.locked = true;
          sl.wrong = false;
          correctCount++;
        } else {
          sl.wrong = true;
          wrongSlots.push(i);
        }
      }
      if (wrongSlots.length === 0) {
        S.finished = true;
        S.phase = 'won';
        clearHintState(S);
        S.stars = starRating(S.wrongChecks, S.hints);
        const penalty = S.wrongChecks * 80 + S.hints * 60;
        S.points = Math.max(100, S.count * 120 + S.stars * 100 - penalty);
        S.result = {
          setId: S.setId,
          axis: S.axis,
          requestedSet: S.requestedSet,
          count: S.count,
          answer: S.answer.slice(),
          stars: S.stars,
          points: S.points,
          checks: S.checks,
          wrongChecks: S.wrongChecks,
          hints: S.hints,
          perfect: S.wrongChecks === 0 && S.hints === 0,
        };
        S.events.push({ kind: 'win', result: S.result });
      } else {
        S.wrongChecks++;
        S.events.push({ kind: 'checked', correctCount, wrongSlots, total: S.count });
      }
    }
  }

  function tagsFor(S, action) {
    const a = normalizeAction(action);
    if (!S || !a || (a.type !== 'pick' && a.type !== 'place')) return [];
    const tile = tileById(S, a.tileId);
    if (!tile) return [];
    const slot = a.type === 'pick' ? S.slots.findIndex((sl) => sl.tileId === null) : a.slot;
    if (slot < 0) return [];
    return [ruleTagFor(tile.ch) + (tile.rank === slot ? ':follow' : ':violate')];
  }

  // ---------------------------------------------------------------------------
  // Headless env + bridge factory
  // ---------------------------------------------------------------------------
  const env = {
    version: 1,
    task(desc, rng) {
      const d = desc || {};
      const r = asRng(rng);
      const spec = buildSpec({ setId: d.setId || 'mixed', count: d.count || 5 }, r);
      return {
        descriptor: { seed: d.seed == null ? 1 : d.seed, split: d.split || 'train', setId: spec.setId, axis: spec.axis, count: spec.count },
        spec,
      };
    },
    setup(S, taskObj) {
      const sp = taskObj && taskObj.spec ? taskObj.spec : taskObj;
      resetState(S, sp);
    },
    observe(S) {
      return {
        setId: S.setId,
        axis: S.axis,
        count: S.count,
        slots: S.slots.map((sl) => (sl.tileId ? tileById(S, sl.tileId).ch : null)),
        locked: S.slots.map((sl) => !!sl.locked),
        tray: S.trayOrder.map((id) => tileById(S, id).ch),
        checks: S.checks,
        wrongChecks: S.wrongChecks,
        hints: S.hints,
        phase: S.phase,
        stars: S.stars,
      };
    },
    seats: () => ['player'],
    active: () => 'player',
    legal: (S) => actions(S),
    verify(S) {
      const outcome = statusOf(S);
      return { success: outcome === 'won', outcome, score: S.points, metrics: { stars: S.stars, wrongChecks: S.wrongChecks, hints: S.hints } };
    },
    reward: (S) => (statusOf(S) === 'won' ? 1 : 0),
  };

  function createSortBridge(def) {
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
          if (root.console) console.error('[Garak.sortBridge]', err);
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
      };
    }
    const state = () => (S ? clone(S) : null);
    const status = () => (S ? def.status(S) : 'playing');

    function reset(arg) {
      const desc = arg && typeof arg === 'object' ? clone(arg) : { seed: arg == null ? 1 : arg };
      seed = (Number(desc.seed) >>> 0) || 1;
      S = { _rng: seed, seed, turn: 0, events: [], _stepEvents: [] };
      const taskRng = makeRngFromFn(mulberry((seed ^ 0x9e3779b9) >>> 0));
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
      if (!a || !def.isLegal(S, a)) return { ok: false, error: 'illegal-action', events: [] };
      S.turn = (S.turn || 0) + 1;
      S.lastAction = a.id;
      S.events = [];
      def.apply(S, a, makeTools());
      const events = Array.isArray(S.events) ? clone(S.events) : [];
      S._stepEvents = events;
      actionLog.push(a.id);
      if (actionLog.length > 400) actionLog.shift();
      const st = status();
      const result = { ok: true, id: a.id, events, status: st };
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
      phase: () => (S ? def.phase(S) : 'arrange'),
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

  const SORT_RULES = {
    id: 'ganada-scatter-sort',
    version: VERSION,
    init,
    actions,
    apply,
    status: statusOf,
    progress: progressOf,
    tags: tagsFor,
    phase: phaseOf,
    normalizeAction,
    isLegal,
    env,
    constants: { COUNTS, SET_IDS, MIXED_POOL, SYLLABLE_MODES },
    helpers: { buildSpec, resetState, buildHintInfo, decideAxis, allFilled, starRating, tileById, isSortedIds },
  };

  root.SORT_RULES = SORT_RULES;
  root.SORT_ENV = env;
  root.createSortBridge = createSortBridge;
})(typeof window !== 'undefined' ? window : globalThis);
