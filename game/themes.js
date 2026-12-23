// 가나다: 별의 가락 — shared visual themes, save schema normalization, and per-run seed generator.
(function (root) {
  'use strict';
  const Garak = (root.Garak = root.Garak || {});
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  // Sky palette + FX palette; keys match Garak.AudioDirector music theme IDs.
  const THEMES = {
    dawn: {
      skyTop: '#070a24', skyMid: '#2b2158', skyBottom: '#8a3f56', glow: '#ffb36b', glowY: 0.72,
      nebulaA: '#6d4bff', nebulaB: '#ff6f91', mountainFar: '#2a1f52', mountainMid: '#1a1438', mountainNear: '#0b0820',
      star: '#fff6e0', ring: '#ffd9a0', auroraA: '#5cf2c8', auroraB: '#9a7bff', mote: '#ffd9a0', aurora: 0.22,
      fx: { colors: ['#ffd98a', '#ffb36b', '#fff3d0', '#ff9d7a'], ring: '#ffd98a' },
    },
    jade: {
      skyTop: '#031c26', skyMid: '#0c4149', skyBottom: '#1f6b63', glow: '#8fe6c4', glowY: 0.7,
      nebulaA: '#18c2a0', nebulaB: '#3f7bff', mountainFar: '#0c3a3f', mountainMid: '#082b31', mountainNear: '#03161d',
      star: '#f2fff8', ring: '#c9ffe8', auroraA: '#6cf7c8', auroraB: '#58a6ff', mote: '#b9ffe6', aurora: 0.34,
      fx: { colors: ['#a8f2d4', '#ffe29a', '#ffffff', '#6fd8ff'], ring: '#a8f2d4' },
    },
    violet: {
      skyTop: '#0c0424', skyMid: '#31125f', skyBottom: '#6b2b8f', glow: '#c86bff', glowY: 0.7,
      nebulaA: '#8b3dff', nebulaB: '#ff4fd8', mountainFar: '#241048', mountainMid: '#180a33', mountainNear: '#0a0420',
      star: '#fbf0ff', ring: '#e6c2ff', auroraA: '#c58bff', auroraB: '#66e6ff', mote: '#e7c6ff', aurora: 0.3,
      fx: { colors: ['#e0bcff', '#8bf3ff', '#ffffff', '#ff9bea'], ring: '#e0bcff' },
    },
    sunset: {
      skyTop: '#140720', skyMid: '#58163e', skyBottom: '#a63d3e', glow: '#ffb35c', glowY: 0.72,
      nebulaA: '#ff5e62', nebulaB: '#a23dff', mountainFar: '#3a1230', mountainMid: '#260c24', mountainNear: '#120616',
      star: '#fff1e0', ring: '#ffd5a6', auroraA: '#ff9a76', auroraB: '#c58bff', mote: '#ffc89a', aurora: 0.24,
      fx: { colors: ['#ffd08a', '#ff8fa8', '#fff3d6', '#ffb36b'], ring: '#ffd08a' },
    },
    aurora: {
      skyTop: '#020818', skyMid: '#0a1b45', skyBottom: '#13406b', glow: '#8fdcff', glowY: 0.68,
      nebulaA: '#2fe6c8', nebulaB: '#7a5cff', mountainFar: '#0a1838', mountainMid: '#07112a', mountainNear: '#03081a',
      star: '#f0fbff', ring: '#a9e8ff', auroraA: '#57f0c4', auroraB: '#a07cff', mote: '#b8f4ff', aurora: 0.62,
      fx: { colors: ['#9af3da', '#c9b0ff', '#ffffff', '#7fe3ff'], ring: '#9af3da' },
    },
    gold: {
      skyTop: '#050822', skyMid: '#182457', skyBottom: '#3c3c78', glow: '#ffcf7a', glowY: 0.72,
      nebulaA: '#ffd36e', nebulaB: '#7a8cff', mountainFar: '#1b1f4a', mountainMid: '#11143a', mountainNear: '#070920',
      star: '#fffbea', ring: '#ffe6b0', auroraA: '#7ef0d0', auroraB: '#ffd98a', mote: '#ffe6b0', aurora: 0.42,
      fx: { colors: ['#ffe49a', '#a9e8ff', '#ffffff', '#ffd08a'], ring: '#ffe49a' },
    },
  };

  const THEME_FOR_SET = {
    'cons-plain': 'dawn',
    'vowels-plain': 'jade',
    'cons-all': 'violet',
    'vowels-all': 'sunset',
    'jamo-40': 'aurora',
    syllables: 'gold',
  };
  const themeForSet = (setId) => THEME_FOR_SET[setId] || 'dawn';

  const SAVE_KEY = 'garak.save.v1';
  const DEFAULT_SAVE = {
    version: 1,
    settings: {
      locale: null,
      music: true,
      sfx: true,
      muted: false,
      guide: false,
      tts: true,
      autoRead: true,
      ttsRate: 0.9,
      ttsVoice: null,
      textSize: 'normal',
      contrast: 'normal',
      calm: false,
      traceGuide: true,
      // teacher options (persisted on this device)
      traceRepeat: false,
      traceRepeatCount: 5,
      traceStrokeWidth: 'normal',
      allowDemo: true,
      allowWhisper: true,
      hintMaxLevel: 5,
      lockCourses: false,
    },
    story: {},
    bestEndless: 0,
    bestEndlessVerses: 0,
    daily: {},
    trace: { glyphs: {}, plays: 0, bestStreak: 0 },
    sort: { cleared: 0, stars: 0, bestStreak: 0, bestPoints: 0 },
    seenHowto: false,
    stats: { plays: 0, mistakes: 0, hints: 0 },
  };

  function normalizeSave(raw) {
    const out = JSON.parse(JSON.stringify(DEFAULT_SAVE));
    if (!raw || typeof raw !== 'object') return out;
    out.settings = Object.assign(out.settings, raw.settings || {});
    // sanitise teacher options loaded from older saves / manual edits
    const repCount = Number(out.settings.traceRepeatCount);
    out.settings.traceRepeatCount = repCount === 0 || repCount === 3 || repCount === 5 || repCount === 10 ? repCount : 5;
    out.settings.traceRepeat = out.settings.traceRepeat === true;
    out.settings.traceStrokeWidth = ['normal', 'bold', 'xbold'].indexOf(out.settings.traceStrokeWidth) >= 0 ? out.settings.traceStrokeWidth : 'normal';
    out.settings.allowDemo = out.settings.allowDemo !== false;
    out.settings.allowWhisper = out.settings.allowWhisper !== false;
    const hm = Math.round(Number(out.settings.hintMaxLevel));
    out.settings.hintMaxLevel = Number.isFinite(hm) ? clamp(hm, 1, 5) : 5;
    out.settings.lockCourses = out.settings.lockCourses === true;
    out.story = raw.story && typeof raw.story === 'object' ? raw.story : {};
    out.daily = raw.daily && typeof raw.daily === 'object' ? raw.daily : {};
    out.bestEndless = Number(raw.bestEndless) || 0;
    out.bestEndlessVerses = Number(raw.bestEndlessVerses) || 0;
    if (raw.trace && typeof raw.trace === 'object') {
      out.trace.plays = Number(raw.trace.plays) || 0;
      out.trace.bestStreak = Number(raw.trace.bestStreak) || 0;
      const glyphsIn = raw.trace.glyphs && typeof raw.trace.glyphs === 'object' ? raw.trace.glyphs : {};
      const J = root.JAMO_STROKES;
      for (const ch of Object.keys(glyphsIn)) {
        if (J && !J.glyph(ch)) continue;
        const g = glyphsIn[ch] || {};
        out.trace.glyphs[ch] = {
          stars: clamp(Math.round(Number(g.stars) || 0), 0, 3),
          best: Math.max(0, Math.round(Number(g.best) || 0)),
          bestAcc: clamp(Number(g.bestAcc) || 0, 0, 1),
          plays: Math.max(0, Math.round(Number(g.plays) || 0)),
        };
      }
    }
    if (raw.sort && typeof raw.sort === 'object') {
      out.sort.cleared = Math.max(0, Math.round(Number(raw.sort.cleared) || 0));
      out.sort.stars = Math.max(0, Math.round(Number(raw.sort.stars) || 0));
      out.sort.bestStreak = Math.max(0, Math.round(Number(raw.sort.bestStreak) || 0));
      out.sort.bestPoints = Math.max(0, Math.round(Number(raw.sort.bestPoints) || 0));
    }
    out.seenHowto = !!raw.seenHowto;
    out.stats = Object.assign(out.stats, raw.stats || {});
    return out;
  }

  let seedNonce = 0;
  function freshSeed() {
    seedNonce = (seedNonce + 1) >>> 0;
    let rand = 0;
    try {
      if (root.crypto && typeof root.crypto.getRandomValues === 'function') {
        const buf = new Uint32Array(1);
        root.crypto.getRandomValues(buf);
        rand = buf[0] >>> 0;
      }
    } catch (err) {
      rand = 0;
    }
    const mixed = (rand ^ (Date.now() >>> 0) ^ Math.floor(Math.random() * 0xffffffff) ^ Math.imul(seedNonce, 0x9e3779b1)) >>> 0;
    return mixed || 1;
  }

  Garak.config = {
    THEMES,
    THEME_FOR_SET,
    themeForSet,
    SAVE_KEY,
    DEFAULT_SAVE,
    normalizeSave,
    freshSeed,
  };
})(typeof window !== 'undefined' ? window : globalThis);
