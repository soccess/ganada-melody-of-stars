import { describe, test, expect } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import '../engine/garak-core.js';
import '../engine/garak-i18n.js';
import '../engine/garak-save.js';
import '../game/i18n/bundle.js';

const root = join(import.meta.dir, '..');
const locales = globalThis.GARAK_LOCALES;
const ko = JSON.parse(readFileSync(join(root, 'game/i18n/ko.json'), 'utf8'));
const en = JSON.parse(readFileSync(join(root, 'game/i18n/en.json'), 'utf8'));

function flatten(obj, prefix = '', out = {}) {
  for (const k of Object.keys(obj)) {
    const v = obj[k];
    const key = prefix ? prefix + '.' + k : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) flatten(v, key, out);
    else out[key] = v;
  }
  return out;
}
const koFlat = flatten(ko);
const enFlat = flatten(en);

describe('i18n tables', () => {
  test('bundle.js matches canonical JSON tables (run: bun scripts/build-i18n.mjs)', () => {
    expect(locales.ko).toEqual(koFlat);
    expect(locales.en).toEqual(enFlat);
  });
  test('ko and en have identical key sets and placeholder sets', () => {
    expect(Object.keys(koFlat).sort()).toEqual(Object.keys(enFlat).sort());
    for (const k of Object.keys(koFlat)) {
      const vars = (s) => (String(s).match(/\{(\w+)\}/g) || []).sort().join(',');
      expect(vars(koFlat[k])).toBe(vars(enFlat[k]));
      expect(String(koFlat[k]).trim().length).toBeGreaterThan(0);
      expect(String(enFlat[k]).trim().length).toBeGreaterThan(0);
    }
  });
  test('every literal t() key and data-i18n key exists in both locales', () => {
    const main = readFileSync(join(root, 'game/main.js'), 'utf8');
    const html = readFileSync(join(root, 'game/index.html'), 'utf8');
    const keys = new Set();
    const prefixes = new Set();
    // keys built by concatenation: t('howto.li' + i), t('sets.' + id + '.name') …
    for (const m of main.matchAll(/\bt\(\s*'([a-zA-Z0-9_.-]+)'\s*\+/g)) prefixes.add(m[1]);
    for (const m of main.matchAll(/\bt\(\s*'([a-zA-Z0-9_.-]+)'/g)) keys.add(m[1]);
    for (const m of html.matchAll(/data-i18n(?:-aria|-title|-html)?="([^"]+)"/g)) keys.add(m[1]);
    const missing = [];
    for (const key of keys) {
      const isPrefix = prefixes.has(key) || key.endsWith('.');
      if (isPrefix) {
        const any = Object.keys(koFlat).some((k) => k.startsWith(key));
        if (!any) missing.push(key + '*');
      } else if (!(key in koFlat) || !(key in enFlat)) {
        missing.push(key);
      }
    }
    expect(missing).toEqual([]);
    expect(keys.size).toBeGreaterThan(80);
  });
  test('dynamic key families are complete', () => {
    for (const k of Object.keys(koFlat)) {
      if (!k.startsWith('acts.')) continue;
      const n = k.split('.')[1];
      for (const suffix of ['title', 'sub', 'flavor']) expect(koFlat[`acts.${n}.${suffix}`]).toBeTruthy();
    }
    for (const id of ['cons-plain', 'vowels-plain', 'cons-all', 'vowels-all', 'jamo-40', 'syllables']) {
      for (const suffix of ['name', 'desc', 'tag']) expect(koFlat[`sets.${id}.${suffix}`]).toBeTruthy();
    }
    for (const w of ['1', '2', '3']) expect(koFlat[`wave.${w}`]).toBeTruthy();
    for (const d of ['easy', 'normal', 'hard']) {
      expect(koFlat[`practice.diff.${d}.name`]).toBeTruthy();
      expect(koFlat[`practice.diff.${d}.desc`]).toBeTruthy();
    }
  });
});

describe('Garak engine utilities', () => {
  test('Rng is deterministic and bounded', () => {
    const { Rng } = globalThis.Garak.core;
    const a = new Rng(123);
    const b = new Rng(123);
    const seqA = Array.from({ length: 20 }, () => a.next());
    const seqB = Array.from({ length: 20 }, () => b.next());
    expect(seqA).toEqual(seqB);
    expect(seqA.every((x) => x >= 0 && x < 1)).toBe(true);
    expect(new Rng(1).int(3, 7)).toBeGreaterThanOrEqual(3);
    const sh = new Rng(9).shuffle([1, 2, 3, 4, 5, 6]);
    expect(sh.slice().sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });
  test('Ease curves hit endpoints', () => {
    const { Ease } = globalThis.Garak.core;
    for (const name of Object.keys(Ease)) {
      expect(Ease[name](0)).toBeCloseTo(0, 5);
      expect(Ease[name](1)).toBeCloseTo(1, 5);
    }
  });
  test('I18n interpolation, fallback and locale switch events', () => {
    const { I18n } = globalThis.Garak;
    const { Emitter } = globalThis.Garak.core;
    const i18n = new I18n({ locales: { ko: { a: { b: '안녕 {name}' } }, en: { a: { b: 'Hello {name}' }, only: 'English only' } }, fallback: 'en', default: 'ko', locale: 'ko' });
    expect(i18n.t('a.b', { name: '별' })).toBe('안녕 별');
    expect(i18n.t('only')).toBe('English only');
    expect(i18n.t('missing.key')).toBe('missing.key');
    const events = [];
    i18n.on('change', (l) => events.push(l));
    expect(i18n.setLocale('en')).toBe(true);
    expect(i18n.t('a.b', { name: 'star' })).toBe('Hello star');
    expect(events).toEqual(['en']);
    expect(i18n.setLocale('fr')).toBe(false);
    expect(new Emitter()).toBeTruthy();
  });
  test('Store keeps an in-memory fallback', () => {
    const { Store } = globalThis.Garak;
    const s = new Store('nonexistent-key-for-test');
    expect(s.load()).toBeNull();
    s.save({ x: 1 });
    expect(s.memory).toEqual({ x: 1 });
  });
});
