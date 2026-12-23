// 글쇠 줄세우기 — pure rules, randomness variety, sorting/swap/hint/check/save bridge tests.
import { describe, test, expect } from 'bun:test';
import '../engine/garak-core.js';
import '../game/data/hangul.js';
import '../game/sort-rules.js';

const { SORT_RULES: R, createSortBridge, HANGUL: H } = globalThis;

function newBridge(desc) {
  const b = createSortBridge(R);
  b.reset(Object.assign({ seed: 7 }, desc || {}));
  return b;
}

describe('scatter sort rules (글쇠 줄세우기)', () => {
  test('different seeds produce varied subsets and scatter orders; same seed is deterministic', () => {
    const a1 = newBridge({ seed: 101, setId: 'cons-plain', count: 5 }).state();
    const a2 = newBridge({ seed: 101, setId: 'cons-plain', count: 5 }).state();
    expect(a1).toEqual(a2);

    const seen = new Set();
    for (let s = 1; s <= 15; s++) {
      const S = newBridge({ seed: s * 37, setId: 'mixed', count: 5 }).state();
      seen.add(S.setId + ':' + S.answer.join('') + ':' + S.trayOrder.join(','));
      // Never start already sorted in canonical order.
      const tileMap = Object.fromEntries(S.tiles.map((t) => [t.id, t]));
      expect(R.helpers.isSortedIds(S.trayOrder, tileMap)).toBe(false);
    }
    expect(seen.size).toBeGreaterThan(8);
  });

  test('picks tiles in order and awards 3 stars on a clean check', () => {
    const b = newBridge({ seed: 42, setId: 'cons-plain', count: 5 });
    const S0 = b.state();
    expect(S0.answer.length).toBe(5);
    expect(b.step('check').ok).toBe(false); // cannot check before filling all slots
    for (const tile of S0.tiles) {
      const res = b.step({ type: 'pick', tileId: tile.id });
      expect(res.ok).toBe(true);
    }
    const chk = b.step('check');
    expect(chk.ok).toBe(true);
    expect(b.status()).toBe('won');
    const fin = b.state();
    expect(fin.stars).toBe(3);
    expect(fin.wrongChecks).toBe(0);
    expect(fin.hints).toBe(0);
    expect(fin.result.perfect).toBe(true);
    expect(b.progress()).toBe(1);
    expect(R.env.verify(fin).success).toBe(true);
  });

  test('wrong check locks correct tiles and flags misplaced tiles for fixing via swap/place', () => {
    const b = newBridge({ seed: 19, setId: 'vowels-plain', count: 5 });
    const S0 = b.state();
    // Intentionally swap tiles 0 and 1, keep 2, 3, 4 correct.
    const order = [S0.tiles[1].id, S0.tiles[0].id, S0.tiles[2].id, S0.tiles[3].id, S0.tiles[4].id];
    for (const id of order) b.step({ type: 'pick', tileId: id });
    const first = b.step('check');
    expect(first.ok).toBe(true);
    expect(b.status()).toBe('playing');
    const ev = first.events.find((e) => e.kind === 'checked');
    expect(ev.correctCount).toBe(3);
    expect(ev.wrongSlots).toEqual([0, 1]);
    expect(b.state().slots[2].locked).toBe(true);
    expect(b.step({ type: 'unplace', slot: 2 }).ok).toBe(false); // locked slot cannot be removed
    // Fix by swapping slots 0 and 1.
    expect(b.step({ type: 'swap', a: 0, b: 1 }).ok).toBe(true);
    expect(b.step('check').status).toBe('won');
    expect(b.state().stars).toBe(2); // 1 wrong check -> 2 stars
  });

  test('2-step hint highlights first, then seats & locks the tile; snapshot round-trips', () => {
    const b = newBridge({ seed: 88, setId: 'syllables', count: 6 });
    const h1 = b.step('hint');
    expect(h1.ok).toBe(true);
    expect(h1.events[0]).toMatchObject({ kind: 'hint', step: 1, slot: 0 });
    expect(b.state().hintTileId).toBe(b.state().tiles[0].id);

    const snap = JSON.parse(JSON.stringify(b.snapshot()));
    const cloneB = newBridge({ seed: 1, setId: 'cons-plain', count: 5 });
    expect(cloneB.restore(snap)).toBe(true);
    expect(cloneB.state()).toEqual(b.state());

    const h2 = cloneB.step('hint');
    expect(h2.ok).toBe(true);
    expect(h2.events[0]).toMatchObject({ kind: 'hint', step: 2, slot: 0 });
    expect(cloneB.state().slots[0].locked).toBe(true);
    expect(cloneB.state().slots[0].tileId).toBe(cloneB.state().tiles[0].id);
  });

  test('shuffle and reset preserve non-locked tile set and scatter order', () => {
    const b = newBridge({ seed: 5, setId: 'jamo-40', count: 7 });
    const S0 = b.state();
    expect(S0.answer.length).toBe(7);
    const prevTray = S0.trayOrder.slice();
    const sh = b.step('shuffle');
    expect(sh.ok).toBe(true);
    expect(b.state().trayOrder.slice().sort()).toEqual(prevTray.slice().sort());
    expect(b.state().trayOrder).not.toEqual(prevTray);

    b.step({ type: 'pick', tileId: S0.tiles[0].id });
    b.step({ type: 'pick', tileId: S0.tiles[1].id });
    expect(b.state().trayOrder.length).toBe(5);
    expect(b.step('reset').ok).toBe(true);
    expect(b.state().trayOrder.length).toBe(7);
    expect(b.state().slots.every((s) => s.tileId === null)).toBe(true);
    // All chosen chars exist in canonical jamo-40 order.
    const idx = S0.answer.map((ch) => H.charsOf('jamo-40').indexOf(ch));
    for (let i = 1; i < idx.length; i++) expect(idx[i]).toBeGreaterThan(idx[i - 1]);
  });

  test('place supports dragging from tray into occupied slot and between slots', () => {
    const b = newBridge({ seed: 13, setId: 'cons-all', count: 5 });
    const t = b.state().tiles;
    b.step({ type: 'place', tileId: t[0].id, slot: 3 });
    expect(b.state().slots[3].tileId).toBe(t[0].id);
    // Dropping t[1] onto slot 3 bumps t[0] back to tray.
    b.step({ type: 'place', tileId: t[1].id, slot: 3 });
    expect(b.state().slots[3].tileId).toBe(t[1].id);
    expect(b.state().trayOrder.includes(t[0].id)).toBe(true);
    // Moving t[1] from slot 3 to empty slot 0 clears slot 3.
    b.step({ type: 'place', tileId: t[1].id, slot: 0 });
    expect(b.state().slots[0].tileId).toBe(t[1].id);
    expect(b.state().slots[3].tileId).toBeNull();
  });

  test('syllable compare modes (초성/중성/종성/종합) follow exact Korean dictionary order', () => {
    const choS = newBridge({ seed: 21, setId: 'syl-cho', count: 6 }).state();
    const choParts = choS.answer.map((ch) => H.decomposeSyllable(ch));
    expect(new Set(choParts.map((p) => p.jung)).size).toBe(1);
    expect(new Set(choParts.map((p) => p.jong)).size).toBe(1);
    for (let i = 1; i < choParts.length; i++) expect(choParts[i].cho).toBeGreaterThan(choParts[i - 1].cho);

    const jungS = newBridge({ seed: 22, setId: 'syl-jung', count: 6 }).state();
    const jungParts = jungS.answer.map((ch) => H.decomposeSyllable(ch));
    expect(new Set(jungParts.map((p) => p.cho)).size).toBe(1);
    expect(new Set(jungParts.map((p) => p.jong)).size).toBe(1);
    for (let i = 1; i < jungParts.length; i++) expect(jungParts[i].jung).toBeGreaterThan(jungParts[i - 1].jung);

    const jongS = newBridge({ seed: 23, setId: 'syl-jong', count: 6 }).state();
    const jongParts = jongS.answer.map((ch) => H.decomposeSyllable(ch));
    expect(new Set(jongParts.map((p) => p.cho)).size).toBe(1);
    expect(new Set(jongParts.map((p) => p.jung)).size).toBe(1);
    for (let i = 1; i < jongParts.length; i++) expect(jongParts[i].jong).toBeGreaterThan(jongParts[i - 1].jong);

    const mixS = newBridge({ seed: 24, setId: 'syl-mix', count: 7 }).state();
    expect(mixS.answer.length).toBe(7);
    for (let i = 1; i < mixS.answer.length; i++) {
      expect(mixS.answer[i].charCodeAt(0)).toBeGreaterThan(mixS.answer[i - 1].charCodeAt(0));
    }
    expect(mixS.axis).toBe('mix');
  });

  test('sort hints include ordered neighbor slice and similar sibling glyphs', () => {
    for (const setId of ['cons-plain', 'syllables', 'syl-cho', 'syl-jung', 'syl-jong', 'syl-mix']) {
      const b = newBridge({ seed: 33, setId, count: 5 });
      const res = b.step('hint');
      expect(res.ok).toBe(true);
      const ev = res.events[0];
      expect(ev.chunk.length).toBeGreaterThanOrEqual(3);
      expect(ev.chunk.some((x) => x.target)).toBe(true);
      expect(Array.isArray(ev.similar)).toBe(true);
      expect(ev.similar.length).toBeGreaterThanOrEqual(1);
    }
  });
});
