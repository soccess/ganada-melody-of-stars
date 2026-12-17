// 별길 따라쓰기 — view text coverage (ko/en keys used by trace.js, HTML and dynamic families).
import { describe, test, expect } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import '../engine/garak-core.js';
import '../game/data/hangul.js';
import '../game/data/jamo-strokes.js';
import '../game/trace-rules.js';
import '../game/i18n/bundle.js';

const root = join(import.meta.dir, '..');
const locales = globalThis.GARAK_LOCALES;
const ko = JSON.parse(readFileSync(join(root, 'game/i18n/ko.json'), 'utf8'));
const en = JSON.parse(readFileSync(join(root, 'game/i18n/en.json'), 'utf8'));
const J = globalThis.JAMO_STROKES;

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

describe('tracing view i18n coverage', () => {
  test('bundle matches canonical tables for the trace keys', () => {
    expect(locales.ko).toEqual(koFlat);
    expect(locales.en).toEqual(enFlat);
    expect(Object.keys(koFlat).sort()).toEqual(Object.keys(enFlat).sort());
  });

  test('every literal and dynamic trace key exists in ko and en', () => {
    const js = readFileSync(join(root, 'game/trace.js'), 'utf8');
    const html = readFileSync(join(root, 'game/index.html'), 'utf8');
    const also = readFileSync(join(root, 'game/main.js'), 'utf8');
    const keys = new Set();
    // literals t('key' …) in trace.js + main.js (skip concatenations such as t('trace.tip.' + id))
    for (const src of [js, also]) {
      for (const m of src.matchAll(/\bt\(\s*'([a-zA-Z0-9_.-]+)'\s*([,+)])/g)) {
        if (m[2] === ',') keys.add(m[1]);
      }
    }
    // data-i18n* attributes inside the trace screen and the home card
    const traceHtml = html.slice(html.indexOf('id="screen-trace"'), html.indexOf('id="screen-play"'));
    for (const m of (traceHtml + html.slice(html.indexOf('data-go="trace"') - 200, html.indexOf('data-go="trace"') + 900)).matchAll(/data-i18n(?:-aria|-title|-html)?="([^"]+)"/g)) {
      keys.add(m[1]);
    }
    // dynamic families
    for (const c of J.COURSES) {
      keys.add('trace.course.' + c.id + '.name');
      keys.add('trace.course.' + c.id + '.short');
    }
    for (const ch of J.allChars()) {
      keys.add('trace.tip.' + J.glyph(ch).id);
      for (const st of J.glyph(ch).strokes) keys.add('trace.strokeKind.' + st.kind);
    }
    for (let i = 1; i <= 3; i++) {
      keys.add('trace.done.msg' + i);
      keys.add('trace.tts.done' + i);
      keys.add('trace.coach.done'); // {stars}
    }
    const missing = [];
    for (const key of keys) {
      if (!(key in koFlat)) missing.push('ko:' + key);
      if (!(key in enFlat)) missing.push('en:' + key);
    }
    expect(missing).toEqual([]);
    expect(keys.size).toBeGreaterThan(80);
    // dynamic prefixes used with string concatenation must resolve
    for (const prefix of ['trace.course.', 'trace.tip.', 'trace.strokeKind.', 'trace.done.msg', 'trace.tts.done', 'trace.celebrate.']) {
      expect(Object.keys(koFlat).some((k) => k.startsWith(prefix))).toBe(true);
    }
  });

  test('all 40 tips are distinct, non-empty and name the right building blocks', () => {
    const tipsKo = Object.keys(koFlat).filter((k) => k.startsWith('trace.tip.'));
    const tipsEn = Object.keys(enFlat).filter((k) => k.startsWith('trace.tip.'));
    expect(tipsKo.length).toBe(40);
    expect(tipsEn.length).toBe(40);
    for (const ch of J.allChars()) {
      const id = J.glyph(ch).id;
      expect(koFlat['trace.tip.' + id].length).toBeGreaterThan(12);
      expect(enFlat['trace.tip.' + id].length).toBeGreaterThan(12);
      expect(koFlat['trace.tip.' + id]).not.toBe(enFlat['trace.tip.' + id]);
    }
    // Spot checks: ㅇ starts at the top counterclockwise; ㄲ is written twice.
    expect(koFlat['trace.tip.ieung']).toContain('시계 반대 방향');
    expect(koFlat['trace.tip.ssanggiyeok']).toContain('오른쪽에 한 번 더');
    expect(enFlat['trace.tip.ieung']).toContain('counterclockwise');
    expect(enFlat['trace.tip.ssanggiyeok']).toContain('once more on the right');
  });

  test('menu card copy is present in both locales', () => {
    for (const k of ['menu.trace.title', 'menu.trace.desc', 'menu.trace.cta', 'menu.trace.continue', 'menu.trace.flag', 'menu.trace.allDone']) {
      expect(koFlat[k]).toBeTruthy();
      expect(enFlat[k]).toBeTruthy();
    }
  });
});
