// 가나다: 별의 가락 — view / app controller.
// Draws from state, plays through Garak bridge, and never decides rules here.
(function () {
  'use strict';
  const root = window;
  root.__GA_READY__ = false;

  const Garak = root.Garak;
  const H = root.HANGUL;
  const RULES = root.GAME_RULES;
  const { $, $$, h, esc, on, formatNumber, floatAt, ripple, restartAnim, ICONS } = Garak.dom;
  const { clamp } = Garak.core;

  const params = new URLSearchParams(location.search);
  const FAST = params.has('fast');
  // Optional deep-link override for repeat practice: ?repeat=3 | 5 | 10 | 0 (endless)
  const REPEAT_OVERRIDE = (() => {
    if (!params.has('repeat')) return null;
    const raw = String(params.get('repeat') || '').trim().toLowerCase();
    if (raw === '' || raw === 'inf' || raw === 'endless' || raw === '∞' || raw === '0') return 0;
    const n = Math.round(Number(raw));
    return Number.isFinite(n) && n >= 1 ? clamp(n, 1, 99) : null;
  })();
  const motionQuery = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : null;
  let CALM = FAST || !!(motionQuery && motionQuery.matches);

  // ---------------------------------------------------------------------------
  // Visual themes (sky palette + fx palette + music theme id matches the key)
  // ---------------------------------------------------------------------------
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
  const THEME_FOR_SET = { 'cons-plain': 'dawn', 'vowels-plain': 'jade', 'cons-all': 'violet', 'vowels-all': 'sunset', 'jamo-40': 'aurora', syllables: 'gold' };
  const themeForSet = (setId) => THEME_FOR_SET[setId] || 'dawn';

  // ---------------------------------------------------------------------------
  // Persistent save
  // ---------------------------------------------------------------------------
  const SAVE_KEY = 'garak.save.v1';
  const store = new Garak.Store(SAVE_KEY);
  const DEFAULT_SAVE = {
    version: 1,
    settings: {
      locale: null,
      music: true,
      sfx: true,
      muted: false,
      guide: false,
      // special-education support (persisted on this device)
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
      hintMaxLevel: 4,
      lockCourses: false,
    },
    story: {},
    bestEndless: 0,
    bestEndlessVerses: 0,
    daily: {},
    // 별길 따라쓰기 — per-jamo best stars/points (40 jamo)
    trace: { glyphs: {}, plays: 0, bestStreak: 0 },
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
    out.settings.hintMaxLevel = Number.isFinite(hm) ? clamp(hm, 1, 4) : 4;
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
    out.seenHowto = !!raw.seenHowto;
    out.stats = Object.assign(out.stats, raw.stats || {});
    return out;
  }
  let save = normalizeSave(store.load());
  function persist() {
    save.settings.guide = view.practice.guide;
    store.save(save);
  }

  // ---------------------------------------------------------------------------
  // Locale
  // ---------------------------------------------------------------------------
  const locales = root.GARAK_LOCALES || {};
  function initialLocale() {
    const q = (params.get('lang') || '').toLowerCase();
    if (q.startsWith('ko')) return 'ko';
    if (q.startsWith('en')) return 'en';
    if (save.settings.locale && locales[save.settings.locale]) return save.settings.locale;
    const nav = (navigator.language || 'en').toLowerCase();
    return nav.startsWith('ko') ? 'ko' : 'en';
  }
  const i18n = new Garak.I18n({ locales, fallback: 'en', default: 'ko', locale: initialLocale() });
  const t = (key, vars) => i18n.t(key, vars);
  const currentLang = () => (i18n.locale === 'ko' ? 'ko-KR' : 'en-US');
  Garak._locale = i18n.locale;
  document.documentElement.lang = i18n.locale;
  document.title = t('meta.title');

  // ---------------------------------------------------------------------------
  // DOM refs
  // ---------------------------------------------------------------------------
  const app = $('#app');
  const fxLayer = $('#fx-layer');
  const modalRoot = $('#modal-root');
  const dragGhost = $('#drag-ghost');
  const activeTileEl = $('#active-tile');
  const flashEl = $('#flash');
  const toastEl = $('#toast');
  const coachEl = $('#coach');

  // ---------------------------------------------------------------------------
  // Chrome TTS narrator + special-education display settings
  // ---------------------------------------------------------------------------
  const tts = new Garak.TTS({
    enabled: save.settings.tts !== false,
    rate: Number(save.settings.ttsRate) || 0.9,
    lang: currentLang(),
    voiceURI: save.settings.ttsVoice || null,
  });
  root.__garakTTS = tts;
  root.__GARAK_TTS__ = tts;

  function effectiveCalm() {
    return FAST || !!(motionQuery && motionQuery.matches) || save.settings.calm === true;
  }
  function rateOf(v) {
    const n = Number(v);
    return n === 0.7 || n === 1.1 ? n : 0.9;
  }
  function teacherHintMax() {
    const n = Math.round(Number(save.settings.hintMaxLevel));
    return Number.isFinite(n) ? clamp(n, 1, 4) : 4;
  }
  function repeatTargetSetting() {
    if (REPEAT_OVERRIDE != null) return REPEAT_OVERRIDE;
    if (save.settings.traceRepeat !== true) return 1;
    const n = Number(save.settings.traceRepeatCount);
    if (n === 0) return 0;
    return n === 3 || n === 5 || n === 10 ? n : 5;
  }
  function teacherStrokeScale() {
    const w = save.settings.traceStrokeWidth;
    return w === 'bold' ? 1.18 : w === 'xbold' ? 1.36 : 1;
  }
  function applyTeacherSettings() {
    const s = save.settings;
    app.dataset.strokeWidth = s.traceStrokeWidth || 'normal';
    app.dataset.traceRepeat = s.traceRepeat === true ? 'on' : 'off';
    app.dataset.teacherLock = s.lockCourses === true ? 'on' : 'off';
  }
  function applyA11ySettings() {
    const s = save.settings;
    const size = s.textSize === 'large' || s.textSize === 'xlarge' ? s.textSize : 'normal';
    document.documentElement.dataset.textSize = size;
    const contrast = s.contrast === 'high' ? 'high' : 'normal';
    app.dataset.contrast = contrast;
    document.documentElement.dataset.contrast = contrast;
    CALM = effectiveCalm();
    const calmClass = effectiveCalm();
    document.documentElement.classList.toggle('calm', calmClass);
    app.dataset.calm = s.calm === true ? 'true' : 'false';
    tts.setEnabled(s.tts !== false);
    tts.setRate(rateOf(s.ttsRate));
    tts.setLang(currentLang());
    tts.setVoice(s.ttsVoice || null);
    document.documentElement.dataset.tts = s.tts !== false ? 'on' : 'off';
    applyTeacherSettings();
  }
  applyA11ySettings();
  if (motionQuery && typeof motionQuery.addEventListener === 'function') {
    motionQuery.addEventListener('change', () => applyA11ySettings());
  }

  // ---------------------------------------------------------------------------
  // Audio / sky / fx / engine
  // ---------------------------------------------------------------------------
  const audio = new Garak.AudioDirector({ muted: !!save.settings.muted, musicOn: save.settings.music !== false, sfxOn: save.settings.sfx !== false });
  audio.themeId = 'dawn';

  const sky = new Garak.SkyPainter($('#sky'), { themes: THEMES, theme: 'dawn', maxDpr: 1.5 });
  const fxStage = new Garak.Stage($('#fx'), { maxDpr: 2 });
  const particles = new Garak.ParticleField(620);

  const engine = new Garak.core.Engine({ maxDt: 0.05 });
  engine.add({
    update(dt) {
      sky.render(dt);
      particles.update(dt);
    },
    render() {
      const ctx = fxStage.begin();
      particles.render(ctx);
    },
  });
  engine.onPause = () => {
    audio.pauseMusic();
  };
  engine.onResume = () => {
    audio.resumeMusic();
  };

  // ---------------------------------------------------------------------------
  // Bridge (rules + __GA__ API)
  // ---------------------------------------------------------------------------
  const bridge = Garak.createBridge(RULES);
  const t0 = Date.now();
  bridge.reset({ seed: (t0 % 1000000) + 1, scenario: { mode: 'story', act: 1, wave: 0 } });

  // ---------------------------------------------------------------------------
  // View state
  // ---------------------------------------------------------------------------
  const view = {
    screen: 'home',
    mode: 'home',
    playing: false,
    paused: false,
    introOpen: false,
    currentDescriptor: null,
    modal: null,
    modalState: null,
    resultTimer: null,
    practice: { setId: 'cons-plain', diff: 'normal', guide: !!save.settings.guide },
    layoutKey: '',
    socketEls: [],
    cursor: -1,
    keyboardMode: false,
    pendingRect: null,
    dropEl: null,
    hint: null,
  };
  let currentTheme = 'dawn';
  let audioUnlocked = false;
  const MAX_STARS = H.ACTS.reduce((sum, a) => sum + a.waves.length * 3, 0);

  // ---------------------------------------------------------------------------
  // Small utilities
  // ---------------------------------------------------------------------------
  function todayKey() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function fmtDate(key) {
    if (!key) return '';
    const parts = String(key).split('-');
    if (parts.length !== 3) return key;
    return parts[0] + '. ' + parts[1] + '. ' + parts[2] + '.';
  }
  function fmtMult(m) {
    return Number.isInteger(m) ? m.toFixed(1) : m.toFixed(2).replace(/0+$/, '');
  }
  function multiplierOf(combo) {
    return 1 + 0.25 * Math.min(combo, 12);
  }
  function plainCountFor(setId) {
    return H.charsOf(setId).filter((ch) => {
      const info = H.lookup(ch);
      return info && info.kind === 'plain';
    }).length;
  }
  function actStars(actId) {
    const act = H.ACTS.find((a) => a.id === Number(actId));
    if (!act) return [];
    const rec = save.story[actId] || save.story[String(actId)];
    return act.waves.map((_, i) => (rec && rec.waves && rec.waves[i] && rec.waves[i].stars) || 0);
  }
  function actCleared(actId) {
    const s = actStars(actId);
    return s.length > 0 && s.every((x) => x >= 1);
  }
  function isActUnlocked(actId) {
    return actId === 1 || actCleared(actId - 1);
  }
  function totalStoryStars() {
    return H.ACTS.reduce((sum, a) => sum + actStars(a.id).reduce((x, y) => x + y, 0), 0);
  }
  function accuracyOf(result) {
    const placed = result.placed || 0;
    const total = placed + (result.mistakes || 0);
    return total > 0 ? Math.round((placed / total) * 100) : 100;
  }
  function seatOrdinal(setId, index) {
    const set = H.SETS[setId];
    if (set && set.groups) {
      for (const g of set.groups) if (index >= g.start && index < g.end) return index - g.start + 1;
    }
    return index + 1;
  }

  // ---------------------------------------------------------------------------
  // Toast & coach
  // ---------------------------------------------------------------------------
  let toastTimer = null;
  function toast(msg, ms) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms || 2300);
  }
  let coachTimer = null;
  function coach(msg, kind, ms) {
    coachEl.textContent = msg;
    coachEl.classList.remove('miss', 'info');
    coachEl.classList.add('show');
    if (kind) coachEl.classList.add(kind);
    // A transient coach line takes the slot; the active hint card returns after it fades.
    const panel = $('#hint-panel');
    if (panel) panel.classList.remove('show');
    if (coachTimer) clearTimeout(coachTimer);
    coachTimer = setTimeout(() => {
      coachTimer = null;
      coachEl.classList.remove('show');
      if (view.hint && view.screen === 'play') {
        const p = $('#hint-panel');
        if (p) p.classList.add('show');
      }
    }, ms || 2600);
  }
  function hideCoach() {
    if (coachTimer) {
      clearTimeout(coachTimer);
      coachTimer = null;
    }
    coachEl.classList.remove('show');
  }
  function flashScreen() {
    if (CALM) return;
    flashEl.classList.remove('go');
    void flashEl.offsetWidth;
    flashEl.classList.add('go');
  }

  // ---------------------------------------------------------------------------
  // Chrome TTS + graded hints (least-to-most prompting)
  // ---------------------------------------------------------------------------
  function speakText(text, opts) {
    if (!tts) return false;
    return tts.speak(text, Object.assign({ lang: currentLang() }, opts || {}));
  }
  function replayLast() {
    if (!tts || save.settings.tts === false) {
      toast(t('tts.off'));
      return;
    }
    if (!tts.supported) {
      toast(t('tts.off'));
      return;
    }
    if (!tts.last) {
      toast(t('tts.nothing'));
      return;
    }
    speakText(tts.last.text, { interrupt: true, lang: tts.last.lang || currentLang() });
  }
  // Text-to-speech friendly forms: Korean reads letter names / vowel sounds;
  // English reads the romanisation so an en-US voice can pronounce it.
  function speechOf(ch) {
    const info = H.lookup(ch);
    if (!info) return ch || '';
    if (i18n.locale === 'ko') return info.spoken || info.name || ch;
    return info.roman || info.spoken || ch;
  }
  function displayNameOf(ch) {
    const info = H.lookup(ch);
    if (!info) return ch || '';
    if (info.group === 'syllable') return ch;
    if (info.group === 'consonant') return ch + '(' + (info.name || info.spoken || info.roman) + ')';
    return ch + '(' + (info.spoken || info.roman) + ')';
  }
  function buildHint(S, level) {
    if (!S || !RULES.helpers.hintFor) return null;
    const d = RULES.helpers.hintFor(S, level);
    if (!d) return null;
    const lvl = d.level;
    const tier = t('hint.tier.' + lvl);
    const edgeL = t('hint.firstStar');
    const edgeR = t('hint.lastStar');
    const joinFrom = (arr, fn) => (arr || []).map(fn).join(t('hint.and'));
    const display = {
      chName: displayNameOf(d.ch),
      total: String(d.total),
      ordinal: String(d.ordinal),
      seat: String(d.seat),
      zoneSize: String(d.zoneSize),
      prev: d.prev ? d.prev : edgeL,
      next: d.next ? d.next : edgeR,
      left: d.left ? d.left : edgeL,
      right: d.right ? d.right : edgeR,
      base: d.from && d.from[0] ? d.from[0] : '',
      root: d.from && d.from[0] ? d.from[0] : '',
      from: joinFrom(d.from, (c) => c),
    };
    const speech = {
      chName: speechOf(d.ch),
      total: String(d.total),
      ordinal: String(d.ordinal),
      seat: String(d.seat),
      zoneSize: String(d.zoneSize),
      prev: d.prev ? speechOf(d.prev) : edgeL,
      next: d.next ? speechOf(d.next) : edgeR,
      left: d.left ? speechOf(d.left) : edgeL,
      right: d.right ? speechOf(d.right) : edgeR,
      base: d.from && d.from[0] ? speechOf(d.from[0]) : '',
      root: d.from && d.from[0] ? speechOf(d.from[0]) : '',
      from: joinFrom(d.from, speechOf),
    };
    let key;
    if (lvl === 1) {
      if (d.group === 'syllable') key = 'hint.l1.syllable';
      else if (d.group === 'consonant') key = d.kind === 'double' ? 'hint.l1.consDouble' : 'hint.l1.consPlain';
      else key = d.kind === 'compound' ? 'hint.l1.vowelCompound' : 'hint.l1.vowelPlain';
    } else if (lvl === 2) {
      if (d.group === 'syllable') key = 'hint.l2.syllable';
      else if (d.group === 'consonant') key = d.kind === 'double' ? 'hint.l2.double' : 'hint.l2.plain';
      else key = d.kind === 'compound' ? 'hint.l2.compound' : 'hint.l2.plain';
    } else if (lvl === 3) {
      key = 'hint.l3.text';
    } else {
      key = 'hint.l4.text';
    }
    const text = t(key, display);
    const ttsText = t('hint.ttsLabel', { level: lvl, tier }) + ' ' + t(key, speech);
    const maxLevel = Math.min(d.maxLevel || RULES.constants.HINT_TIERS, teacherHintMax());
    return Object.assign({}, d, { tier, key, text, ttsText, maxLevel });
  }
  function updateHintDots(level) {
    $$('#hint-dots i').forEach((dot, i) => dot.classList.toggle('on', i < level));
  }
  function presentHint(h, opts) {
    const o = opts || {};
    view.hint = h;
    const panel = $('#hint-panel');
    if (!panel) return;
    hideCoach();
    const badge = $('#hint-badge');
    const tierEl = $('#hint-tier');
    const msg = $('#hint-msg');
    if (badge) badge.textContent = t('hint.badge', { level: h.level, max: h.maxLevel });
    if (tierEl) tierEl.textContent = h.tier;
    if (msg) msg.textContent = h.text;
    panel.dataset.level = String(h.level);
    updateHintDots(h.level);
    panel.classList.add('show');
    activeTileEl.classList.toggle('hinting', h.level >= 2);
    if (o.speak) speakText(h.ttsText, { interrupt: true });
  }
  function clearHint() {
    view.hint = null;
    const panel = $('#hint-panel');
    if (panel) {
      panel.classList.remove('show');
      delete panel.dataset.level;
    }
    activeTileEl.classList.remove('hinting');
  }
  function readActive(S) {
    if (!tts || tts.enabled === false || !tts.supported || save.settings.autoRead === false) return;
    if (view.screen !== 'play' || !S || !S.active || view.paused || view.modal || view.hint) return;
    speakText(t('tts.active', { spoken: speechOf(S.active) }), { interrupt: true });
  }
  function announceModal(text) {
    if (!tts || tts.enabled === false || !tts.supported || save.settings.autoRead === false) return;
    if (!text) return;
    speakText(text, { interrupt: true });
  }

  // ---------------------------------------------------------------------------
  // Audio sync
  // ---------------------------------------------------------------------------
  function levelForState(S) {
    if (!S || bridge.status() !== 'playing') return 1;
    const c = S.combo || 0;
    return clamp(1 + (c >= 4 ? 1 : 0) + (c >= 10 ? 1 : 0), 1, 3);
  }
  function applyTheme(themeId, opts) {
    const o = opts || {};
    if (!THEMES[themeId]) themeId = 'dawn';
    currentTheme = themeId;
    app.dataset.theme = themeId;
    document.documentElement.dataset.theme = themeId;
    sky.setTheme(themeId, { instant: !!o.instant || !audioUnlocked, duration: 1.5 });
    if (audioUnlocked) audio.setTheme(themeId);
  }
  function currentAudioTarget() {
    if (view.screen === 'play') {
      const S = bridge.state();
      if (S) return { theme: themeForSet(S.setId), level: levelForState(S) };
      return { theme: currentTheme, level: 1 };
    }
    if (view.screen === 'trace') return { theme: traceView.theme(), level: 1 };
    if (view.screen === 'story') return { theme: 'aurora', level: 1 };
    if (view.screen === 'practice') return { theme: themeForSet(view.practice.setId), level: 1 };
    return { theme: 'dawn', level: 1 };
  }
  function syncAudio() {
    if (!audioUnlocked) return;
    audio.ensure();
    const target = currentAudioTarget();
    applyTheme(target.theme);
    if (!audio.playing) audio.startMusic(target.theme);
    audio.setIntensity(target.level);
  }
  function unlockAudio() {
    if (audioUnlocked) {
      audio.ensure();
      return;
    }
    audioUnlocked = true;
    audio.ensure();
    audio.setMuted(!!save.settings.muted);
    audio.setMusicOn(save.settings.music !== false);
    audio.setSfxOn(save.settings.sfx !== false);
    syncAudio();
  }
  root.addEventListener('pointerdown', unlockAudio, { capture: true });
  root.addEventListener('keydown', unlockAudio, { capture: true });

  function updateSoundButtons() {
    const btn = $('#btn-sound-home');
    if (!btn) return;
    btn.innerHTML = save.settings.muted ? ICONS.soundOff : ICONS.soundOn;
    btn.setAttribute('aria-label', t('aria.sound'));
    btn.setAttribute('title', t('aria.sound'));
  }
  function toggleMute() {
    save.settings.muted = !save.settings.muted;
    audio.setMuted(save.settings.muted);
    persist();
    updateSoundButtons();
    toast(save.settings.muted ? t('aria.soundOff') : t('aria.soundOn'), 1200);
    if (!save.settings.muted && audioUnlocked) audio.click();
  }

  // ---------------------------------------------------------------------------
  // Modal system
  // ---------------------------------------------------------------------------
  function openModal(html, opts) {
    const o = opts || {};
    if (view.modal) closeModal(true, true);
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    const modal = document.createElement('div');
    modal.className = 'modal ' + (o.className || '');
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.tabIndex = -1;
    if (typeof html === 'string') modal.innerHTML = html;
    else modal.appendChild(html);
    backdrop.appendChild(modal);
    modalRoot.appendChild(backdrop);
    if (o.dismissible !== false) {
      backdrop.addEventListener('pointerdown', (ev) => {
        if (ev.target === backdrop) closeModal(false);
      });
    }
    // entrance
    void backdrop.offsetWidth;
    backdrop.classList.add('open');
    view.modal = { backdrop, modal, opts: o };
    setTimeout(() => {
      if (!view.modal || view.modal.modal !== modal) return;
      const f = modal.querySelector('[data-autofocus]') || modal.querySelector('button:not([disabled]), [href]');
      if (f) {
        try {
          f.focus({ preventScroll: true });
        } catch (err) {
          /* ignore */
        }
      } else {
        try {
          modal.focus({ preventScroll: true });
        } catch (err) {
          /* ignore */
        }
      }
    }, CALM ? 10 : 80);
    return modal;
  }
  function closeModal(immediate, silent) {
    const m = view.modal;
    if (!m) return;
    view.modal = null;
    if (!silent) view.modalState = null;
    const backdrop = m.backdrop;
    const finish = () => {
      if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
      if (!silent && m.opts && m.opts.onClose) m.opts.onClose();
    };
    if (immediate || CALM) {
      finish();
      return;
    }
    backdrop.classList.remove('open');
    setTimeout(finish, 300);
  }
  function closeTopModal() {
    const m = view.modal;
    if (!m) return;
    if (m.opts && m.opts.onEscape) m.opts.onEscape();
    else closeModal(false);
  }
  function bindClose(modal) {
    modal.querySelectorAll('[data-close]').forEach((b) => {
      b.addEventListener('click', (ev) => {
        ev.preventDefault();
        audio.back();
        closeModal(false);
      });
    });
  }

  // ---------------------------------------------------------------------------
  // Home screen
  // ---------------------------------------------------------------------------
  function renderHome() {
    const earned = totalStoryStars();
    const storyCta = $('#home-story-cta');
    if (storyCta) storyCta.textContent = t(earned > 0 ? 'menu.story.continue' : 'menu.story.cta');
    const sb = $('#home-story-badge');
    if (sb) sb.innerHTML = earned > 0 ? `${ICONS.star} ${earned}/${MAX_STARS}` : '';
    const best = save.bestEndless || 0;
    const eb = $('#home-endless-badge');
    if (eb) eb.innerHTML = best > 0 ? esc(t('result.endlessBest', { score: formatNumber(best) })) : '';
    const ec = $('#home-endless-cta');
    if (ec) ec.textContent = t('menu.endless.cta');
    const dk = todayKey();
    const dailyDone = !!(save.daily && save.daily[dk] && save.daily[dk].cleared);
    const dc = $('#home-daily-cta');
    if (dc) dc.textContent = t('menu.daily.cta');
    const db = $('#home-daily-badge');
    if (db) db.innerHTML = dailyDone ? `${ICONS.check} ${esc(t('menu.daily.done'))}` : '';
    const pc = $('#home-practice-cta');
    if (pc) pc.textContent = t('menu.practice.cta');
    const cc = $('#home-chart-cta');
    if (cc) cc.textContent = t('menu.chart.cta');
    const ts = traceView.summary();
    const tc = $('#home-trace-cta');
    if (tc) tc.textContent = t(ts.done > 0 ? 'menu.trace.continue' : 'menu.trace.cta');
    const tb = $('#home-trace-badge');
    if (tb) {
      if (ts.done >= ts.total) tb.innerHTML = `${ICONS.check} ${esc(t('menu.trace.allDone'))}`;
      else if (ts.done > 0) tb.innerHTML = `${ICONS.star} ${ts.stars}/${ts.max}`;
      else tb.innerHTML = '';
    }
    const tbadge = $('#home-teacher-badge');
    if (tbadge) {
      if (save.settings.traceRepeat === true) {
        const target = repeatTargetSetting();
        tbadge.textContent = target === 0 ? t('home.teacherRepeatEndless') : t('home.teacherRepeat', { n: target });
      } else if (save.settings.lockCourses === true || teacherHintMax() < 4) {
        tbadge.textContent = t('home.teacherActive');
      } else {
        tbadge.textContent = '';
      }
    }
    const ll = $('#btn-locale-label');
    if (ll) ll.textContent = i18n.locale === 'ko' ? '한국어' : 'English';
    const fv = $('#foot-engine-version');
    if (fv) fv.textContent = t('footer.engine', { v: Garak.core.VERSION });
    updateSoundButtons();
  }

  function handleGo(go) {
    if (go === 'story') {
      audio.click();
      showScreen('story');
    } else if (go === 'endless') {
      audio.click();
      startRound({ mode: 'endless' });
    } else if (go === 'daily') {
      audio.click();
      startRound({ mode: 'daily', date: todayKey() });
    } else if (go === 'practice') {
      audio.click();
      showScreen('practice');
    } else if (go === 'trace') {
      audio.click();
      showScreen('trace');
    } else if (go === 'chart') {
      audio.click();
      showChartModal();
    } else if (go === 'a11y') {
      audio.click();
      showA11yModal(false);
    } else if (go === 'teacher') {
      audio.click();
      showTeacherModal(false);
    }
  }

  // ---------------------------------------------------------------------------
  // Screen switching
  // ---------------------------------------------------------------------------
  function showScreen(name, arg) {
    if (view.screen === 'play' && name !== 'play') {
      tts.cancel();
      clearHint();
    }
    if (view.screen === 'trace' && name !== 'trace') traceView.leave();
    if (name !== 'play') {
      if (view.resultTimer) {
        clearTimeout(view.resultTimer);
        view.resultTimer = null;
      }
      view.playing = false;
      view.introOpen = false;
      if (view.modal) closeModal(true, true);
      view.modalState = null;
      if (view.paused) {
        view.paused = false;
        app.dataset.paused = 'false';
        engine.resume();
      }
      hideCoach();
      particles.clear();
      dragGhost.hidden = true;
      activeTileEl.classList.remove('dragging');
    }
    view.screen = name;
    app.dataset.screen = name;
    $$('.screen').forEach((sec) => {
      const active = sec.dataset.screen === name;
      sec.classList.toggle('active', active);
      sec.setAttribute('aria-hidden', active ? 'false' : 'true');
    });
    if (name === 'home') {
      view.mode = 'home';
      app.dataset.mode = 'home';
      renderHome();
    } else if (name === 'story') {
      view.mode = 'story';
      app.dataset.mode = 'story';
      renderStory();
    } else if (name === 'practice') {
      view.mode = 'practice';
      app.dataset.mode = 'practice';
      renderPractice();
    } else if (name === 'trace') {
      view.mode = 'trace';
      app.dataset.mode = 'trace';
      traceView.enter(arg);
    }
    syncAudio();
  }

  // ---------------------------------------------------------------------------
  // Story screen & act modal
  // ---------------------------------------------------------------------------
  function storyGlyphs(act) {
    const presets = {
      'cons-plain': ['ㄱ', 'ㄴ', 'ㄷ', 'ㅁ', 'ㅅ', 'ㅇ', 'ㅊ', 'ㅎ'],
      'vowels-plain': ['ㅏ', 'ㅑ', 'ㅓ', 'ㅗ', 'ㅛ', 'ㅜ', 'ㅡ', 'ㅣ'],
      'cons-all': ['ㄱ', 'ㄲ', 'ㄴ', 'ㄸ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅉ', 'ㅎ'],
      'vowels-all': ['ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅘ', 'ㅙ', 'ㅝ', 'ㅞ', 'ㅢ', 'ㅣ'],
      'jamo-40': ['ㄱ', 'ㄲ', 'ㄹ', 'ㅂ', 'ㅅ', 'ㅇ', 'ㅎ', 'ㅏ', 'ㅘ', 'ㅝ', 'ㅢ', 'ㅣ'],
      syllables: ['가', '나', '다', '사', '아', '자', '카', '타', '파', '하'],
    };
    const list = presets[act.set] || H.charsOf(act.set).slice(0, 8);
    return list
      .map((ch) => {
        const info = H.lookup(ch);
        const hot = info && (info.kind === 'double' || info.kind === 'compound');
        return `<span class="act-glyph${hot ? ' hot' : ''}">${esc(ch)}</span>`;
      })
      .join('');
  }

  function renderStory() {
    const path = $('#story-path');
    if (!path) return;
    path.innerHTML = '';
    const totalEl = $('#story-total-stars');
    const maxEl = $('#story-max-stars');
    if (totalEl) totalEl.textContent = totalStoryStars();
    if (maxEl) maxEl.textContent = MAX_STARS;
    const romans = ['I', 'II', 'III', 'IV', 'V', 'VI'];
    H.ACTS.forEach((act, idx) => {
      const unlocked = isActUnlocked(act.id);
      const cleared = actCleared(act.id);
      const stars = actStars(act.id);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'act-card' + (unlocked ? '' : ' locked') + (cleared ? ' cleared' : '');
      card.dataset.act = String(act.id);
      card.dataset.num = String(act.id).padStart(2, '0');
      card.setAttribute('aria-label', t('acts.' + act.id + '.title') + ' — ' + t('acts.' + act.id + '.sub'));
      if (!unlocked) card.title = t('story.locked');
      let starsHtml = '';
      for (let w = 0; w < act.waves.length; w++) {
        starsHtml +=
          '<span class="act-star-group">' +
          [0, 1, 2].map((k) => `<span class="star ${k < stars[w] ? 'on' : 'off'}">${ICONS.star}</span>`).join('') +
          '</span>';
      }
      let badge = '';
      if (!unlocked) badge = `<span class="act-badge lock" title="${esc(t('story.locked'))}">${ICONS.lock}</span>`;
      else if (cleared) badge = `<span class="act-badge">${ICONS.check} ${esc(t('story.cleared'))}</span>`;
      card.innerHTML = `
        <span class="act-top"><span class="act-roman">${romans[idx] || act.id}</span><span class="act-no">${esc(t('story.actLabel', { n: act.id }))}</span>${badge}</span>
        <span class="act-title">${esc(t('acts.' + act.id + '.title'))}</span>
        <span class="act-sub">${esc(t('acts.' + act.id + '.sub'))}</span>
        <span class="act-glyphs">${storyGlyphs(act)}</span>
        <span class="act-foot"><span class="act-stars">${starsHtml}</span><span class="act-go">${unlocked ? ICONS.arrow : ICONS.lock}</span></span>`;
      card.addEventListener('click', (ev) => {
        ripple(card, ev);
        if (!isActUnlocked(act.id)) {
          audio.sfx('deny');
          toast(t('coach.locked'));
          return;
        }
        audio.click();
        showActModal(act.id);
      });
      path.appendChild(card);
    });
  }

  function showActModal(actId) {
    const act = H.ACTS.find((a) => a.id === Number(actId));
    if (!act) return;
    const n = H.SETS[act.set].chars.length;
    const stars = actStars(actId);
    const rows = act.waves
      .map((w, i) => {
        const anchors = w.rule === 'plain' ? plainCountFor(act.set) : w.anchors;
        const place = n - anchors;
        const wStars = [0, 1, 2].map((k) => `<span class="star ${k < stars[i] ? 'on' : 'off'}">${ICONS.star}</span>`).join('');
        return `<div class="wave-row">
          <div class="wave-main"><span class="wave-name">${esc(t('wave.' + (i + 1)))}</span><span class="wave-info">${esc(t('story.waveInfo', { anchors, place }))}${w.rule === 'plain' ? ' · ' + esc(t('story.seedNote')) : ''}</span></div>
          <span class="wave-stars">${wStars}</span>
          <button class="btn primary small" type="button" data-wave="${i}"${i === 0 ? ' data-autofocus' : ''}>${esc(t('story.start'))}</button>
        </div>`;
      })
      .join('');
    const html = `<button class="m-close" type="button" data-close="1" aria-label="${esc(t('actions.close'))}">${ICONS.close}</button>
      <div class="m-kicker">${esc(t('story.actLabel', { n: act.id }))} · ${esc(t('acts.' + act.id + '.sub'))}</div>
      <h2 class="m-title">${esc(t('acts.' + act.id + '.title'))}</h2>
      <p class="m-desc">${esc(t('acts.' + act.id + '.flavor'))}</p>
      <div class="wave-list">${rows}</div>`;
    view.modalState = { type: 'act', payload: { actId: act.id } };
    applyTheme(act.theme);
    if (audioUnlocked) audio.setTheme(act.theme);
    const modal = openModal(html, {
      className: 'mid act-modal',
      dismissible: true,
      onEscape: () => closeModal(false),
      onClose: () => {
        if (view.screen === 'story') {
          applyTheme('aurora');
          if (audioUnlocked) audio.setTheme('aurora');
        }
      },
    });
    bindClose(modal);
    modal.querySelectorAll('[data-wave]').forEach((btn) => {
      btn.addEventListener('click', (ev) => {
        ripple(btn, ev);
        audio.click();
        const wave = Number(btn.dataset.wave);
        startRound({ mode: 'story', act: act.id, wave });
      });
    });
  }

  // ---------------------------------------------------------------------------
  // Practice screen
  // ---------------------------------------------------------------------------
  function practiceAnchorsCount(setId, diff) {
    const n = H.charsOf(setId).length;
    let k;
    if (diff === 'easy') k = Math.max(3, Math.round(n * 0.45));
    else if (diff === 'hard') k = 2;
    else k = Math.max(2, Math.round(n * 0.25));
    return clamp(k, 1, n - 1);
  }
  function practiceGlyphSample(setId) {
    if (setId === 'jamo-40') return 'ㄱㅏ';
    if (setId === 'syllables') return '가';
    return H.charsOf(setId)[0];
  }
  function renderPractice() {
    const setsEl = $('#practice-sets');
    if (!setsEl) return;
    setsEl.innerHTML = '';
    H.SET_ORDER.forEach((setId) => {
      const sel = view.practice.setId === setId;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'set-card' + (sel ? ' selected' : '');
      btn.dataset.set = setId;
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', sel ? 'true' : 'false');
      const sample = practiceGlyphSample(setId);
      btn.innerHTML = `<span class="set-glyph">${esc(sample)}</span>
        <span class="set-info"><span class="set-name">${esc(t('sets.' + setId + '.name'))}</span><span class="set-desc">${esc(t('sets.' + setId + '.desc'))}</span></span>
        <span class="set-tag">${esc(t('sets.' + setId + '.tag'))}</span>
        <span class="set-check" aria-hidden="true">${ICONS.check}</span>`;
      btn.addEventListener('click', (ev) => {
        ripple(btn, ev);
        if (view.practice.setId !== setId) {
          view.practice.setId = setId;
          audio.click();
          renderPractice();
          syncAudio();
        }
      });
      setsEl.appendChild(btn);
    });
    const diffsEl = $('#practice-diffs');
    diffsEl.innerHTML = '';
    ['easy', 'normal', 'hard'].forEach((diff) => {
      const sel = view.practice.diff === diff;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'diff-btn' + (sel ? ' selected' : '');
      btn.dataset.diff = diff;
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', sel ? 'true' : 'false');
      btn.innerHTML = `<strong>${esc(t('practice.diff.' + diff + '.name'))}</strong><small>${esc(t('practice.diff.' + diff + '.desc'))}</small>`;
      btn.addEventListener('click', (ev) => {
        ripple(btn, ev);
        if (view.practice.diff !== diff) {
          view.practice.diff = diff;
          audio.click();
          renderPractice();
        }
      });
      diffsEl.appendChild(btn);
    });
    const gt = $('#btn-guide-toggle');
    if (gt) gt.setAttribute('aria-checked', view.practice.guide ? 'true' : 'false');
    const setId = view.practice.setId;
    const set = H.SETS[setId];
    const nameEl = $('#practice-selected-name');
    if (nameEl) nameEl.textContent = t('sets.' + setId + '.name') + ' · ' + t('practice.diff.' + view.practice.diff + '.name');
    const glyphsEl = $('#practice-selected-glyphs');
    if (glyphsEl) {
      const chars = set.chars.slice(0, 14);
      glyphsEl.innerHTML = chars.map((ch) => `<span>${esc(ch)}</span>`).join('') + (set.chars.length > chars.length ? '<span>…</span>' : '');
    }
  }

  // ---------------------------------------------------------------------------
  // Play: layout & rendering (pure drawing from state)
  // ---------------------------------------------------------------------------
  function layoutSpec(setId, n, wide) {
    const set = H.SETS[setId];
    const groups = set.groups
      ? set.groups.map((g) => ({ start: g.start, end: g.end, count: g.count, labelKey: g.labelKey }))
      : [{ start: 0, end: n, count: n, labelKey: null }];
    groups.forEach((g) => {
      const c = g.count;
      if (set.groups) g.cols = wide ? (c === 19 ? 10 : 11) : 7;
      else if (wide) g.cols = c <= 8 ? c : c <= 14 ? c : Math.ceil(c / 2);
      else g.cols = c <= 6 ? c : c <= 10 ? 5 : 7;
      g.rows = Math.ceil(c / g.cols);
    });
    const totalRows = groups.reduce((a, g) => a + g.rows, 0);
    const maxCols = Math.max.apply(null, groups.map((g) => g.cols));
    return { groups, totalRows, maxCols };
  }
  function sizeForLayout(ls) {
    const wide = root.innerWidth >= 1000;
    const vw = root.innerWidth;
    const vh = root.innerHeight;
    const gap = wide ? clamp(vw * 0.007, 8, 12) : 6;
    const maxTile = wide ? clamp(vh * 0.095, 56, 80) : clamp(vw * 0.13, 38, 54);
    const availW = Math.min(vw - (wide ? 110 : 24), wide ? 1480 : 720);
    const tileW = (availW - gap * (ls.maxCols - 1)) / ls.maxCols;
    const multi = ls.groups.length > 1;
    const headH = multi ? (wide ? 26 : 20) : 0;
    const groupGap = multi ? (wide ? 22 : 12) : 0;
    const hudH = wide ? 120 : 150;
    const handH = 190;
    const boardH = vh - hudH - handH - 16;
    const rowsGaps = (ls.totalRows - ls.groups.length) * gap + (ls.groups.length - 1) * groupGap;
    const tileH = (boardH - rowsGaps - ls.groups.length * headH) / ls.totalRows;
    const tile = Math.floor(clamp(Math.min(tileW, tileH, maxTile), 28, wide ? 80 : 56));
    return { tile, gap: Math.round(gap) };
  }
  function modeKicker(S) {
    if (S.mode === 'story') return t('mode.story') + ' · ' + t('story.actLabel', { n: S.act });
    if (S.mode === 'endless') return t('mode.endless');
    if (S.mode === 'daily') return t('mode.daily') + ' · ' + fmtDate(S.date);
    if (S.mode === 'practice') return t('mode.practice');
    return t('mode.mixed');
  }
  function modeTitle(S) {
    if (S.mode === 'story') return t('acts.' + S.act + '.title');
    if (S.mode === 'endless') return t('intro.endlessTitle');
    if (S.mode === 'daily') return t('wave.' + Math.min(3, S.verseIndex + 1));
    if (S.mode === 'practice') return t('sets.' + S.setId + '.name');
    return t('mode.mixed');
  }
  function modeVerseLabel(S) {
    if (S.mode === 'story') {
      const act = H.ACTS.find((a) => a.id === S.act);
      return act && act.waves.length > 1 ? t('wave.' + (S.wave + 1)) : '';
    }
    if (S.mode === 'endless') return '#' + (S.verseIndex + 1);
    if (S.mode === 'daily') return S.verseIndex + 1 + ' / ' + S.verseTotal;
    return '';
  }

  function renderHud(S) {
    const al = $('#hud-act-label');
    if (al) al.textContent = modeKicker(S);
    const at = $('#hud-act-title');
    if (at) at.textContent = modeTitle(S);
    const vl = $('#hud-verse-label');
    if (vl) vl.textContent = modeVerseLabel(S);
    const scoreEl = $('#hud-score');
    const txt = formatNumber(S.score);
    if (scoreEl && scoreEl.textContent !== txt) {
      scoreEl.textContent = txt;
      if (txt !== '0') restartAnim(scoreEl, 'bump');
    }
    const comboEl = $('#hud-combo');
    if (comboEl) comboEl.textContent = '×' + fmtMult(multiplierOf(S.combo));
    const fill = $('#hud-combo-fill');
    if (fill) fill.style.width = clamp(S.combo / 13, 0, 1) * 100 + '%';
    const comboBox = $('#hud-combo-box');
    if (comboBox) comboBox.classList.toggle('hot', S.combo >= 3);
    const heartsEl = $('#hud-hearts');
    if (heartsEl) {
      if (S.mode === 'endless') {
        heartsEl.hidden = false;
        let html = '';
        for (let i = 0; i < S.maxHearts; i++) html += `<span class="star ${i < S.hearts ? 'on' : 'off'}" data-heart="${i}">${ICONS.star}</span>`;
        if (heartsEl.dataset.sig !== S.hearts + '/' + S.maxHearts) {
          heartsEl.dataset.sig = S.hearts + '/' + S.maxHearts;
          heartsEl.innerHTML = html;
        }
        heartsEl.setAttribute('aria-label', t('hud.hearts') + ' ' + S.hearts + '/' + S.maxHearts);
      } else {
        heartsEl.hidden = true;
        heartsEl.innerHTML = '';
        heartsEl.dataset.sig = '';
      }
    }
    const hintBtn = $('#btn-hint');
    const hintsLeft = S.hintsLeft;
    const maxLevel = Math.min(RULES.constants.HINT_TIERS, teacherHintMax());
    const level = S.hintLevel || 0;
    const nextLevel = Math.min(level + 1, maxLevel);
    const canHint = !!(S.active && hintsLeft !== 0 && level < maxLevel && bridge.status() === 'playing');
    if (hintBtn) {
      hintBtn.disabled = !canHint;
      hintBtn.dataset.hintLevel = String(level);
      if (canHint) {
        hintBtn.setAttribute('data-ga-action', 'hint');
        const label = t('aria.hintNext', { level: nextLevel, max: maxLevel, tier: t('hint.tier.' + nextLevel) });
        hintBtn.setAttribute('aria-label', label);
        hintBtn.setAttribute('title', label);
      } else {
        hintBtn.removeAttribute('data-ga-action');
        const label = level >= maxLevel ? t('aria.hintDone') : t('aria.hintOff');
        hintBtn.setAttribute('aria-label', label);
        hintBtn.setAttribute('title', label);
      }
    }
    const hintsEl = $('#hud-hints');
    if (hintsEl) hintsEl.textContent = hintsLeft < 0 ? '∞' : String(hintsLeft);
    const prog = $('#hud-progress-fill');
    if (prog) prog.style.width = Math.round(clamp(RULES.progress(S), 0, 1) * 1000) / 10 + '%';
  }

  function updateSocketStates(S) {
    const playing = bridge.status() === 'playing';
    const canUse = playing && !view.introOpen;
    const hint = S.hintLevel > 0 ? RULES.helpers.hintFor(S, S.hintLevel) : null;
    const rel = hint && hint.from ? new Set(hint.from) : null;
    const zone = hint && hint.level === 3 ? new Set(hint.zone) : null;
    activeTileEl.classList.toggle('hinting', !!hint && hint.level >= 2);
    for (let i = 0; i < S.sockets.length; i++) {
      const el = view.socketEls[i];
      if (!el) continue;
      const sock = S.sockets[i];
      if (el.dataset.state !== sock.state) el.dataset.state = sock.state;
      const glyphEl = el.querySelector('.s-glyph');
      const text = sock.state === 'empty' ? '✧' : sock.ch;
      if (glyphEl && glyphEl.textContent !== text) glyphEl.textContent = text;
      const num = seatOrdinal(S.setId, i);
      let aria;
      if (sock.state === 'empty') aria = t('aria.socketEmpty', { n: num });
      else if (sock.state === 'anchor') aria = t('aria.socketAnchor', { n: num, ch: sock.ch });
      else aria = t('aria.socketFilled', { n: num, ch: sock.ch });
      if (el.getAttribute('aria-label') !== aria) el.setAttribute('aria-label', aria);
      el.classList.toggle('hinted', sock.state === 'empty' && S.hintIndex === i);
      el.classList.toggle('hint-zone', sock.state === 'empty' && !!zone && zone.has(i));
      el.classList.toggle('hint-rel', !!rel && rel.has(sock.ch));
      el.classList.toggle('cursor', view.keyboardMode && view.cursor === i && sock.state === 'empty');
      if (canUse && sock.state === 'empty') el.setAttribute('data-ga-action', 'place:' + i);
      else el.removeAttribute('data-ga-action');
      el.tabIndex = -1;
    }
  }

  function updateCheatsheet(S) {
    const cs = $('#cheatsheet');
    if (!cs) return;
    if (!(S.mode === 'practice' && view.practice.guide)) {
      cs.hidden = true;
      cs.innerHTML = '';
      return;
    }
    cs.hidden = false;
    const set = H.SETS[S.setId];
    const targetIdx = S.active ? S.order.indexOf(S.active) : -1;
    const groups = set.groups ? set.groups : [{ start: 0, end: S.order.length }];
    let html = '';
    groups.forEach((g) => {
      let row = '<div class="cs-row">';
      for (let i = g.start; i < g.end; i++) {
        const sock = S.sockets[i];
        const done = sock && sock.state !== 'empty';
        const next = i === targetIdx && !done;
        const info = H.lookup(S.order[i]);
        const hot = i === targetIdx || (info && (info.kind === 'double' || info.kind === 'compound'));
        row += `<span class="cs-item${done ? ' is-done' : ''}${next ? ' is-next' : ''}${hot ? ' is-hot' : ''}">${esc(S.order[i])}</span>`;
      }
      row += '</div>';
      html += row;
    });
    cs.innerHTML = html;
  }

  function renderBoard(S) {
    const loom = $('#loom');
    if (!loom) return;
    const wide = root.innerWidth >= 1000;
    const ls = layoutSpec(S.setId, S.order.length, wide);
    const size = sizeForLayout(ls);
    loom.style.setProperty('--tile', size.tile + 'px');
    loom.style.setProperty('--gap', size.gap + 'px');
    const key = [S.setId, wide ? 'w' : 'n', S.order.join('')].join('|');
    if (key !== view.layoutKey) {
      view.layoutKey = key;
      loom.innerHTML = '';
      view.socketEls = new Array(S.order.length).fill(null);
      ls.groups.forEach((g) => {
        const groupEl = document.createElement('div');
        groupEl.className = 'loom-group';
        if (g.labelKey) {
          const head = document.createElement('div');
          head.className = 'group-head';
          head.textContent = t(g.labelKey);
          groupEl.appendChild(head);
        }
        const grid = document.createElement('div');
        grid.className = 'loom-grid';
        grid.style.setProperty('--cols', g.cols);
        grid.setAttribute('role', 'group');
        if (g.labelKey) grid.setAttribute('aria-label', t(g.labelKey));
        for (let i = g.start; i < g.end; i++) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'socket';
          btn.dataset.index = String(i);
          btn.dataset.state = 'empty';
          const num = seatOrdinal(S.setId, i);
          btn.innerHTML = `<span class="s-num">${num}</span><span class="s-glyph"></span>`;
          btn.addEventListener('click', () => {
            if (btn.dataset.state !== 'empty') return;
            if (!canInteract()) return;
            attemptPlace(Number(btn.dataset.index));
          });
          grid.appendChild(btn);
          view.socketEls[i] = btn;
        }
        groupEl.appendChild(grid);
        loom.appendChild(groupEl);
      });
    } else {
      Array.prototype.forEach.call(loom.querySelectorAll('.loom-grid'), (grid, gi) => {
        if (ls.groups[gi]) grid.style.setProperty('--cols', ls.groups[gi].cols);
      });
    }
    updateSocketStates(S);
  }

  function renderHand(S) {
    const glyphEl = $('#active-glyph');
    const ch = S.active;
    if (glyphEl) glyphEl.textContent = ch || '✦';
    const tile = activeTileEl;
    const playing = bridge.status() === 'playing';
    tile.disabled = !ch || !playing;
    tile.style.visibility = ch ? 'visible' : 'hidden';
    tile.setAttribute('aria-label', ch ? t('aria.activeTile', { ch }) : '');
    const q = S.queue.slice(1, 4);
    const nq = $('#next-queue');
    if (nq) nq.innerHTML = q.length ? q.map((c) => `<span class="next-chip">${esc(c)}</span>`).join('') : '<span class="next-empty">✦</span>';
  }

  function renderEcho(S) {
    const line = $('#echo-line');
    if (!line) return;
    if (!S.active) {
      line.innerHTML = `<span class="echo-chip edge">${esc(t('echo.end'))}</span><span class="echo-dots">···</span><span class="echo-q">✦</span><span class="echo-dots">···</span><span class="echo-chip edge">${esc(t('echo.end'))}</span>`;
      return;
    }
    const nb = RULES.helpers.activeNeighbors(S);
    const l = nb.left ? `<span class="echo-chip">${esc(nb.left.ch)}</span>` : `<span class="echo-chip edge">${esc(t('echo.start'))}</span>`;
    const r = nb.right ? `<span class="echo-chip">${esc(nb.right.ch)}</span>` : `<span class="echo-chip edge">${esc(t('echo.end'))}</span>`;
    line.innerHTML = `${l}<span class="echo-dots">···</span><span class="echo-q">?</span><span class="echo-dots">···</span>${r}`;
  }

  function fixCursor(S) {
    if (!view.keyboardMode) return;
    const ok = view.cursor >= 0 && S.sockets[view.cursor] && S.sockets[view.cursor].state === 'empty';
    if (ok) return;
    const empties = [];
    for (let i = 0; i < S.sockets.length; i++) if (S.sockets[i].state === 'empty') empties.push(i);
    if (!empties.length) {
      view.cursor = -1;
      return;
    }
    const after = empties.find((i) => i > view.cursor);
    view.cursor = after !== undefined ? after : empties[0];
  }

  function renderGame(S, opts) {
    if (!S) return;
    fixCursor(S);
    renderHud(S);
    renderBoard(S);
    renderHand(S);
    renderEcho(S);
    updateCheatsheet(S);
    const o = opts || {};
    if (o.events) {
      const lastPlace = o.events.slice().reverse().find((e) => e.kind === 'place');
      if (lastPlace && view.socketEls[lastPlace.index] && S.sockets[lastPlace.index] && S.sockets[lastPlace.index].state === 'filled') {
        restartAnim(view.socketEls[lastPlace.index], 'filled-now');
      }
      const hasAdvance = o.events.some((e) => e.kind === 'advance');
      if (o.events.some((e) => e.kind === 'verse') && !hasAdvance) {
        view.socketEls.forEach((el) => {
          if (el) restartAnim(el, 'cleared-glow');
        });
      }
      if (hasAdvance) {
        view.socketEls.forEach((el) => {
          if (el) el.classList.remove('wrong', 'filled-now');
        });
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Interaction
  // ---------------------------------------------------------------------------
  function canInteract() {
    return view.screen === 'play' && view.playing && !view.paused && !view.introOpen && !view.modal && bridge.status() === 'playing';
  }
  function canPause() {
    return view.screen === 'play' && view.playing && !view.introOpen && !view.modal && bridge.status() === 'playing';
  }
  function socketRect(i) {
    const el = view.socketEls[i];
    return el ? el.getBoundingClientRect() : null;
  }
  function attemptPlace(index) {
    if (!canInteract()) return;
    const el = view.socketEls[index];
    if (!el || el.dataset.state !== 'empty') return;
    const S = bridge.state();
    if (!S || !S.active) return;
    const r = el.getBoundingClientRect();
    view.pendingRect = { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
    const res = bridge.step('place:' + index);
    view.pendingRect = null;
    if (!res || !res.ok) return;
  }
  function requestHint() {
    if (!canInteract()) return;
    const Sh = bridge.state();
    const cap = teacherHintMax();
    if (Sh && (Sh.hintLevel || 0) >= cap) {
      audio.sfx('deny');
      toast(t('hint.capReached', { max: cap }));
      return;
    }
    const res = bridge.step('hint');
    if (!res || !res.ok) {
      audio.sfx('deny');
      toast(t('coach.hintNone'));
    }
  }
  function socketAtPoint(x, y) {
    const el = document.elementFromPoint(x, y);
    const s = el && el.closest ? el.closest('.socket') : null;
    return s && s.dataset.state === 'empty' ? s : null;
  }
  function highlightDrop(x, y) {
    const s = socketAtPoint(x, y);
    if (s === view.dropEl) return;
    if (view.dropEl) view.dropEl.classList.remove('drop-hover');
    view.dropEl = s;
    if (s) s.classList.add('drop-hover');
  }
  function clearDropHighlight() {
    if (view.dropEl) view.dropEl.classList.remove('drop-hover');
    view.dropEl = null;
  }
  function moveCursor(key) {
    const S = bridge.state();
    if (!S) return;
    // Keyboard placement must not accidentally activate whichever button was clicked last.
    const ae = document.activeElement;
    if (ae && ae !== document.body && typeof ae.blur === 'function') ae.blur();
    const empties = [];
    for (let i = 0; i < S.sockets.length; i++) if (S.sockets[i].state === 'empty') empties.push(i);
    if (!empties.length) return;
    const back = key === 'ArrowLeft' || key === 'ArrowUp';
    let pos = view.keyboardMode ? empties.indexOf(view.cursor) : -1;
    if (pos === -1) {
      view.cursor = back ? empties[empties.length - 1] : empties[0];
      view.keyboardMode = true;
    } else {
      pos = (pos + (back ? -1 : 1) + empties.length) % empties.length;
      view.cursor = empties[pos];
    }
    updateSocketStates(S);
  }

  // drag helper on the active tile
  const drag = new Garak.DragHelper({
    threshold: 7,
    onStart(ev) {
      if (!canInteract()) {
        dragGhost.hidden = true;
        return;
      }
      const S = bridge.state();
      dragGhost.textContent = (S && S.active) || '';
      dragGhost.hidden = false;
      dragGhost.style.left = ev.clientX + 'px';
      dragGhost.style.top = ev.clientY + 'px';
      activeTileEl.classList.add('dragging');
      view.keyboardMode = false;
    },
    onMove(ev) {
      if (dragGhost.hidden) return;
      dragGhost.style.left = ev.clientX + 'px';
      dragGhost.style.top = ev.clientY + 'px';
      highlightDrop(ev.clientX, ev.clientY);
    },
    onEnd(ev, pt, info) {
      const wasDragging = !dragGhost.hidden;
      dragGhost.hidden = true;
      activeTileEl.classList.remove('dragging');
      clearDropHighlight();
      if (!wasDragging || info.cancelled) return;
      const sock = socketAtPoint(pt.x, pt.y);
      if (sock) attemptPlace(Number(sock.dataset.index));
    },
    onTap() {
      if (!canInteract()) return;
      const S = bridge.state();
      if (!S || !S.active) return;
      const first = S.sockets.findIndex((x) => x.state === 'empty');
      if (first >= 0) {
        view.keyboardMode = true;
        view.cursor = first;
        updateSocketStates(S);
      }
    },
  });
  drag.attach(activeTileEl);

  // ---------------------------------------------------------------------------
  // Step feedback (events from the bridge)
  // ---------------------------------------------------------------------------
  function starRain(n) {
    const W = root.innerWidth;
    const Hh = root.innerHeight;
    const fx = THEMES[currentTheme].fx;
    for (let i = 0; i < n; i++) {
      particles.spawn({
        shape: 'dot',
        x: Math.random() * W,
        y: -20 - Math.random() * Hh * 0.15,
        vx: (Math.random() - 0.5) * 30,
        vy: 140 + Math.random() * 220,
        life: 1.6 + Math.random() * 1.2,
        size: 14 + Math.random() * 22,
        color: fx.colors[i % fx.colors.length],
        grav: 60,
        drag: 0.995,
        sway: 20,
        rot: Math.random() * 6.28,
        alpha: 0.85,
      });
    }
  }

  function onPlaceFeedback(e) {
    audio.place(e.index, e.combo);
    const r = view.pendingRect || socketRect(e.index) || { left: root.innerWidth / 2, top: root.innerHeight / 2, width: 0, height: 0 };
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const fx = THEMES[currentTheme].fx;
    if (!CALM) {
      particles.burst(cx, cy, {
        colors: fx.colors,
        count: 16 + Math.min(12, e.combo * 2),
        speed: [120, 380],
        life: [0.45, 0.95],
        size: [2, 4],
        grav: 240,
        spread: Math.PI * 2,
        drag: 0.985,
      });
      particles.ring(cx, cy, { color: fx.ring, size: Math.max(70, r.width * 1.6), life: 0.55, width: 3 });
      if (e.combo > 0 && e.combo % 5 === 0) {
        particles.ring(cx, cy, { color: '#ffffff', size: Math.max(120, r.width * 2.4), life: 0.8, width: 2 });
      }
    }
    floatAt(fxLayer, cx, cy - r.height * 0.35, '+' + e.points, e.combo >= 8 ? 'big' : '');
    if (e.equation) floatAt(fxLayer, cx, cy + r.height * 0.42, e.equation, 'equation');
    if (e.combo >= 3) {
      const hb = $('#hud-combo-box').getBoundingClientRect();
      floatAt(fxLayer, hb.left + hb.width / 2, hb.bottom + 14, t('float.combo', { m: fmtMult(e.mult) }), 'combo');
    }
    if (e.combo === 5 || e.combo === 10) sky.shoot(1);
  }

  function onHintFeedback(e, S) {
    audio.hint();
    const h = buildHint(S, e.level);
    if (!h) return;
    if (e.reveal) {
      // Strongest tier: mark the exact seat, as the old single whisper did.
      const r = socketRect(e.index);
      if (r) {
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        if (!CALM) {
          particles.ring(cx, cy, { color: '#ffe6a8', size: Math.max(84, r.width * 1.9), life: 0.9, width: 2.5 });
          particles.burst(cx, cy, { colors: ['#ffe6a8', '#ffffff'], count: 12, speed: [60, 180], life: [0.5, 1], size: [1.5, 3], grav: -40, drag: 0.97 });
        }
        floatAt(fxLayer, cx, cy - r.height * 0.4, '−' + e.penalty, 'hint');
      }
    } else {
      // Gentle tiers must not give away the seat: show the cost near the board centre.
      floatAt(fxLayer, root.innerWidth / 2, root.innerHeight * 0.36, '−' + e.penalty, 'hint');
    }
    presentHint(h, { speak: true });
  }

  function onMissFeedback(e, S) {
    audio.miss();
    const r = view.pendingRect || socketRect(e.index);
    if (r) {
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      if (!CALM) {
        particles.burst(cx, cy, { colors: ['#ff8f8f', '#ffb4a0', '#ffffff'], count: 12, speed: [90, 280], life: [0.35, 0.7], size: [3, 6], grav: 420, shape: 'shard' });
        particles.ring(cx, cy, { color: '#ff8f8f', size: Math.max(70, r.width * 1.5), life: 0.45, width: 2.5 });
      }
      floatAt(fxLayer, cx, cy - r.height * 0.35, t('float.miss'), 'miss');
    }
    const el = view.socketEls[e.index];
    if (el) restartAnim(el, 'wrong');
    const echoLine = $('#echo-line');
    if (echoLine) restartAnim(echoLine, 'alert');
    restartAnim($('#hud-combo-box'), 'shake');
    if (root.navigator && typeof root.navigator.vibrate === 'function' && !CALM) {
      try {
        root.navigator.vibrate(12);
      } catch (err) {
        /* ignore */
      }
    }
    coach(
      t(S.mode === 'endless' ? 'coach.missEndless' : 'coach.miss', {
        ch: e.ch,
        left: e.left ? e.left.ch : t('echo.start'),
        right: e.right ? e.right.ch : t('echo.end'),
      }),
      'miss',
      3200
    );
    if (tts.enabled !== false && tts.supported && save.settings.autoRead !== false) {
      speakText(
        t('tts.miss', {
          spoken: speechOf(e.ch),
          left: e.left ? speechOf(e.left.ch) : t('echo.start'),
          right: e.right ? speechOf(e.right.ch) : t('echo.end'),
        }),
        { interrupt: true }
      );
    }
  }

  function onVerseFeedback(e, S, rest) {
    const hasWin = rest.some((x) => x.kind === 'win');
    const adv = rest.find((x) => x.kind === 'advance');
    const cx = root.innerWidth / 2;
    const cy = root.innerHeight * 0.42;
    if (!hasWin) audio.clear(S.mode === 'story' || S.mode === 'endless');
    const starsTxt = '★'.repeat(e.stars) + '☆'.repeat(3 - e.stars);
    if (!CALM) {
      const minDim = Math.min(root.innerWidth, root.innerHeight);
      particles.ring(cx, cy, { color: THEMES[currentTheme].fx.ring, size: minDim * 0.55, life: 1.0, width: 3 });
      particles.ring(cx, cy, { color: '#ffffff', size: minDim * 0.38, life: 0.8, width: 2 });
      starRain(22);
      sky.shoot(e.stars >= 3 ? 3 : 2);
    }
    flashScreen();
    floatAt(fxLayer, cx, cy - 36, t('float.verse') + ' ' + starsTxt, 'verse big', 1650);
    if (!hasWin) {
      if (e.perfect) floatAt(fxLayer, cx, cy + 30, t('float.perfect'), '', 1550);
      else if (e.silent) floatAt(fxLayer, cx, cy + 30, t('float.silent'), 'heart', 1550);
    }
    if (adv && adv.healed) floatAt(fxLayer, cx, cy + 72, t('float.heart'), 'heart', 1650);
  }

  function onBridgeStep(evt) {
    if (evt.type !== 'step') return;
    if (view.screen !== 'play') return;
    const S = evt.state;
    const events = evt.events || [];
    // A fresh step clears transient state from the previous one.
    view.socketEls.forEach((el) => {
      if (el) el.classList.remove('wrong', 'drop-hover');
    });
    const echoReset = $('#echo-line');
    if (echoReset) echoReset.classList.remove('alert');
    for (let i = 0; i < events.length; i++) {
      const e = events[i];
      if (e.kind === 'place') onPlaceFeedback(e);
      else if (e.kind === 'hint') onHintFeedback(e, S);
      else if (e.kind === 'miss') onMissFeedback(e, S);
      else if (e.kind === 'verse') onVerseFeedback(e, S, events.slice(i + 1));
    }
    const placedEvt = events.some((e) => e.kind === 'place');
    const advanceEvt = events.some((e) => e.kind === 'advance');
    if (placedEvt) clearHint();
    const newTheme = themeForSet(S.setId);
    if (newTheme !== currentTheme) applyTheme(newTheme);
    audio.setIntensity(levelForState(S));
    renderGame(S, { events: events });

    const winEvt = events.find((e) => e.kind === 'win');
    const loseEvt = events.find((e) => e.kind === 'lose');
    if (!winEvt && !loseEvt && (placedEvt || advanceEvt) && S.active && bridge.status() === 'playing') {
      // Read the next fallen star after a short beat so the placement sound lands first.
      setTimeout(() => {
        if (view.screen === 'play' && bridge.status() === 'playing') readActive(bridge.state());
      }, CALM ? 80 : 420);
    }
    if (winEvt) {
      const result = winEvt.result;
      const meta = recordResult(result);
      if (result.mode === 'practice') {
        audio.clear(true);
        toast(t('result.practiceTitle') + ' ' + '★'.repeat(result.stars[0] || 3), 1500);
        const delay = CALM ? 350 : 1650;
        view.resultTimer = setTimeout(() => {
          view.resultTimer = null;
          if (view.screen === 'play' && view.playing && !view.paused && !view.modal) {
            startRound(view.currentDescriptor, { intro: false, silentStart: true });
          }
        }, delay);
      } else {
        audio.win();
        if (result.mode === 'story' && result.act === 6) {
          if (!CALM) {
            starRain(46);
            sky.shoot(5);
          }
          flashScreen();
        }
        const delay = CALM ? 120 : 950;
        view.resultTimer = setTimeout(() => {
          view.resultTimer = null;
          if (view.screen !== 'play') return;
          if (result.mode === 'story') showStoryResultModal(result, meta);
          else if (result.mode === 'daily') showDailyResultModal(result, meta);
        }, delay);
      }
    }
    if (loseEvt) {
      const result = loseEvt.result;
      const meta = recordResult(result);
      audio.lose();
      const delay = CALM ? 120 : 850;
      view.resultTimer = setTimeout(() => {
        view.resultTimer = null;
        if (view.screen === 'play') showEndlessResultModal(result, meta);
      }, delay);
    }
  }
  bridge.on(onBridgeStep);

  // ---------------------------------------------------------------------------
  // Results & progress persistence
  // ---------------------------------------------------------------------------
  function recordResult(result) {
    const meta = { unlockedAct: null, newRecord: false, best: save.bestEndless || 0 };
    if (result.mode === 'story' && result.outcome === 'won') {
      const act = H.ACTS.find((a) => a.id === result.act);
      if (act) {
        const wasCleared = actCleared(act.id);
        const rec = save.story[act.id] || (save.story[act.id] = { waves: [] });
        while (rec.waves.length < act.waves.length) rec.waves.push({ stars: 0, score: 0 });
        const slot = rec.waves[result.wave] || (rec.waves[result.wave] = { stars: 0, score: 0 });
        const stars = result.stars && result.stars[0] ? result.stars[0] : 1;
        slot.stars = Math.max(slot.stars || 0, stars);
        slot.score = Math.max(slot.score || 0, result.score);
        slot.cleared = true;
        if (!wasCleared && actCleared(act.id) && act.id < 6) meta.unlockedAct = act.id + 1;
      }
    } else if (result.mode === 'daily' && result.outcome === 'won') {
      const prev = save.daily[result.date];
      meta.newRecord = !prev || result.score > (prev.score || 0);
      const bestScore = Math.max((prev && prev.score) || 0, result.score);
      meta.best = bestScore;
      const stars = result.stars.slice();
      save.daily[result.date] = {
        score: bestScore,
        stars: prev && prev.stars ? prev.stars.map((s, i) => Math.max(s || 0, stars[i] || 0)) : stars,
        maxStars: 9,
        cleared: true,
      };
    } else if (result.mode === 'endless' && result.outcome === 'lost') {
      const prevBest = save.bestEndless || 0;
      meta.newRecord = result.score > prevBest;
      save.bestEndless = Math.max(prevBest, result.score);
      save.bestEndlessVerses = Math.max(save.bestEndlessVerses || 0, result.versesCleared || 0);
      meta.best = save.bestEndless;
    }
    if (result.mode === 'story' || result.mode === 'daily' || result.mode === 'endless') {
      save.stats.plays = (save.stats.plays || 0) + 1;
      save.stats.mistakes = (save.stats.mistakes || 0) + (result.mistakes || 0);
      save.stats.hints = (save.stats.hints || 0) + (result.hints || 0);
    }
    persist();
    return meta;
  }

  function starIcons(n, total) {
    const count = total || 3;
    let out = '';
    for (let k = 0; k < count; k++) {
      out += `<span class="star ${k < n ? 'on' : 'off'}" style="--i:${k}">${ICONS.star}</span>`;
    }
    return out;
  }
  function statCell(label, value) {
    return `<div class="stat-cell"><span>${esc(label)}</span><strong>${esc(value)}</strong></div>`;
  }
  function bonusChips(result) {
    const chips = [];
    if (result.mistakes === 0) chips.push(`<span class="bonus-chip">✦ ${esc(t('result.perfectBonus', { n: 300 }))}</span>`);
    if (result.hints === 0) chips.push(`<span class="bonus-chip">✦ ${esc(t('result.silent', { n: 100 }))}</span>`);
    return chips.join('');
  }
  function resultStatsHtml(result) {
    return `<div class="result-stats">
      ${statCell(t('result.accuracy'), t('result.accuracyValue', { n: accuracyOf(result) }))}
      ${statCell(t('result.maxCombo'), '×' + (result.maxCombo || 0))}
      ${statCell(t('result.mistakes'), String(result.mistakes || 0))}
      ${statCell(t('result.hints'), String(result.hints || 0))}
    </div>`;
  }

  function showStoryResultModal(result, meta) {
    const act = H.ACTS.find((a) => a.id === result.act) || H.ACTS[0];
    const isFinale = result.act === 6;
    const starsEarned = (result.stars && result.stars[0]) || 0;
    let html;
    let cls = 'mid';
    if (isFinale) {
      cls = 'mid finale-modal';
      html = `<div class="m-kicker">${esc(t('mode.story'))} · ${esc(t('result.finaleStats'))}</div>
        <h2 class="m-title finale">${esc(t('result.finaleTitle'))}</h2>
        <p class="m-desc">${esc(t('result.finaleDesc'))}</p>
        <div class="stars-row hero">${starIcons(starsEarned, 3)}</div>
        <div class="result-score"><span>${esc(t('result.score'))}</span><strong>${formatNumber(result.score)}</strong></div>
        <div class="bonus-row">${bonusChips(result)}</div>
        ${resultStatsHtml(result)}
        <div class="m-actions">
          <button class="btn ghost" type="button" data-ra="map">${esc(t('result.toMap'))}</button>
          <button class="btn ghost" type="button" data-ra="replay">${esc(t('result.again'))}</button>
          <button class="btn primary" type="button" data-ra="home" data-autofocus>${esc(t('actions.home'))}</button>
        </div>`;
    } else {
      const nextWaveExists = result.wave + 1 < act.waves.length;
      const nextActUnlocked = result.act < 6 && isActUnlocked(result.act + 1);
      let nextLabel = '';
      let nextAct = false;
      if (nextWaveExists) nextLabel = t('result.next');
      else if (nextActUnlocked) {
        nextLabel = t('result.nextAct');
        nextAct = true;
      }
      const unlockNote = meta.unlockedAct
        ? `<div class="unlock-note">${ICONS.spark}<span>${esc(t('result.unlocked', { act: t('acts.' + meta.unlockedAct + '.title') }))}</span></div>`
        : '';
      html = `<div class="m-kicker">${esc(t('mode.story'))} · ${esc(t('story.actLabel', { n: act.id }))} · ${esc(t('wave.' + (result.wave + 1)))}</div>
        <div class="stars-row hero">${starIcons(starsEarned, 3)}</div>
        <h2 class="m-title">${esc(t('result.winTitle'))}</h2>
        <div class="result-score"><span>${esc(t('result.score'))}</span><strong>${formatNumber(result.score)}</strong></div>
        <div class="bonus-row">${bonusChips(result)}</div>
        ${resultStatsHtml(result)}
        ${unlockNote}
        <div class="m-actions">
          <button class="btn ghost" type="button" data-ra="map">${esc(t('result.toMap'))}</button>
          <button class="btn ghost" type="button" data-ra="replay">${esc(t('result.again'))}</button>
          ${nextLabel ? `<button class="btn primary" type="button" data-ra="next" data-next-act="${nextAct ? '1' : '0'}" data-autofocus>${esc(nextLabel)} ${ICONS.arrow}</button>` : ''}
        </div>`;
    }
    view.modalState = { type: 'storyResult', payload: { result, meta } };
    const modal = openModal(html, {
      className: cls,
      dismissible: false,
      onEscape: () => {
        showScreen('story');
      },
    });
    announceModal(t('tts.result', { title: isFinale ? t('result.finaleTitle') : t('result.winTitle'), score: formatNumber(result.score) }));
    modal.querySelectorAll('[data-ra]').forEach((btn) => {
      btn.addEventListener('click', (ev) => {
        ripple(btn, ev);
        audio.click();
        const a = btn.dataset.ra;
        if (a === 'map') {
          showScreen('story');
        } else if (a === 'replay') {
          startRound({ mode: 'story', act: result.act, wave: result.wave });
        } else if (a === 'next') {
          if (btn.dataset.nextAct === '1') startRound({ mode: 'story', act: result.act + 1, wave: 0 });
          else startRound({ mode: 'story', act: result.act, wave: result.wave + 1 });
        } else if (a === 'home') {
          showScreen('home');
        }
      });
    });
  }

  function showEndlessResultModal(result, meta) {
    const html = `<div class="m-kicker">${esc(t('mode.endless'))}</div>
      <h2 class="m-title">${esc(t('result.endlessTitle'))}</h2>
      <p class="m-desc">${esc(t('result.endlessDesc'))}</p>
      <div class="result-score"><span>${esc(t('result.score'))}</span><strong>${formatNumber(result.score)}</strong>${meta.newRecord ? `<em class="record">${esc(t('result.newRecord'))}</em>` : ''}</div>
      <div class="result-stats">
        ${statCell(t('result.verses'), String(result.versesCleared || 0))}
        ${statCell(t('result.maxCombo'), '×' + (result.maxCombo || 0))}
        ${statCell(t('result.hints'), String(result.hints || 0))}
        ${statCell(t('result.mistakes'), String(result.mistakes || 0))}
      </div>
      <div class="best-line">${esc(t('result.endlessBest', { score: formatNumber(meta.best) }))}</div>
      <div class="m-actions">
        <button class="btn ghost" type="button" data-ra="home">${esc(t('actions.home'))}</button>
        <button class="btn primary" type="button" data-ra="retry" data-autofocus>${esc(t('actions.retry'))}</button>
      </div>`;
    view.modalState = { type: 'endlessResult', payload: { result, meta } };
    const modal = openModal(html, {
      className: 'small',
      dismissible: false,
      onEscape: () => {
        showScreen('home');
      },
    });
    announceModal(t('tts.result', { title: t('result.endlessTitle'), score: formatNumber(result.score) }));
    modal.querySelectorAll('[data-ra]').forEach((btn) => {
      btn.addEventListener('click', (ev) => {
        ripple(btn, ev);
        audio.click();
        const a = btn.dataset.ra;
        if (a === 'retry') startRound({ mode: 'endless' });
        else if (a === 'home') showScreen('home');
      });
    });
  }

  function copyText(text) {
    const fallback = () => {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        return true;
      } catch (err) {
        return false;
      }
    };
    if (root.navigator && root.navigator.clipboard && root.navigator.clipboard.writeText) {
      return root.navigator.clipboard.writeText(text).then(() => true).catch(() => fallback());
    }
    return Promise.resolve(fallback());
  }

  function showDailyResultModal(result, meta) {
    const totalStars = (result.stars || []).reduce((a, b) => a + b, 0);
    const cols = (result.stars || [])
      .map(
        (s, i) =>
          `<div class="verse-stars-col"><span class="vs-label">${esc(t('wave.' + (i + 1)))}</span><span class="stars-row small">${starIcons(s, 3)}</span></div>`
      )
      .join('');
    const html = `<div class="m-kicker">${esc(t('mode.daily'))}</div>
      <div class="daily-date">${esc(fmtDate(result.date))}</div>
      <h2 class="m-title">${esc(t('result.dailyTitle'))}</h2>
      <p class="m-desc">${esc(t('result.dailyDesc'))}</p>
      <div class="verse-stars">${cols}</div>
      <div class="result-score"><span>${esc(t('result.score'))}</span><strong>${formatNumber(result.score)}</strong>${meta.newRecord ? `<em class="record">${esc(t('result.newRecord'))}</em>` : ''}</div>
      <div class="bonus-row">${bonusChips(result)}</div>
      ${resultStatsHtml(result)}
      <div class="m-actions">
        <button class="btn ghost" type="button" data-ra="replay">${esc(t('result.again'))}</button>
        <button class="btn ghost" type="button" data-ra="share">${esc(t('result.share'))}</button>
        <button class="btn primary" type="button" data-ra="home" data-autofocus>${esc(t('actions.home'))}</button>
      </div>`;
    view.modalState = { type: 'dailyResult', payload: { result, meta } };
    const modal = openModal(html, {
      className: 'mid',
      dismissible: false,
      onEscape: () => {
        showScreen('home');
      },
    });
    announceModal(t('tts.result', { title: t('result.dailyTitle'), score: formatNumber(result.score) }));
    modal.querySelectorAll('[data-ra]').forEach((btn) => {
      btn.addEventListener('click', (ev) => {
        ripple(btn, ev);
        const a = btn.dataset.ra;
        if (a === 'home') {
          audio.click();
          showScreen('home');
        } else if (a === 'replay') {
          audio.click();
          startRound({ mode: 'daily', date: result.date });
        } else if (a === 'share') {
          const text = t('result.shareText', { date: fmtDate(result.date), stars: totalStars, maxStars: 9, score: formatNumber(result.score) });
          Promise.resolve(copyText(text)).then((ok) => {
            toast(ok ? t('result.shareCopied') : t('result.shareCopied'));
            if (ok) audio.click();
          });
        }
      });
    });
  }

  // ---------------------------------------------------------------------------
  // Intro / start round
  // ---------------------------------------------------------------------------
  function startRound(descriptor, opts) {
    const o = opts || {};
    if (view.resultTimer) {
      clearTimeout(view.resultTimer);
      view.resultTimer = null;
    }
    tts.cancel();
    clearHint();
    closeModal(true, true);
    view.modalState = null;
    view.paused = false;
    app.dataset.paused = 'false';
    engine.resume();
    const seed = o.seed != null ? o.seed >>> 0 : ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0) || 1;
    view.currentDescriptor = JSON.parse(JSON.stringify(descriptor));
    view.introOpen = o.intro !== false;
    view.playing = true;
    view.cursor = -1;
    view.keyboardMode = false;
    view.layoutKey = '';
    const S = bridge.reset({ seed, scenario: descriptor });
    view.mode = S.mode;
    app.dataset.mode = S.mode;
    app.dataset.screen = 'play';
    view.screen = 'play';
    $$('.screen').forEach((sec) => {
      const active = sec.dataset.screen === 'play';
      sec.classList.toggle('active', active);
      sec.setAttribute('aria-hidden', active ? 'false' : 'true');
    });
    particles.clear();
    hideCoach();
    dragGhost.hidden = true;
    activeTileEl.classList.remove('dragging');
    if (audioUnlocked) {
      audio.ensure();
      syncAudio();
    } else {
      applyTheme(themeForSet(S.setId), { instant: true });
    }
    renderGame(S);
    if (o.intro !== false) {
      showIntroModal();
    } else {
      view.introOpen = false;
      if (audioUnlocked) {
        audio.ensure();
        syncAudio();
        if (!o.silentStart) audio.start();
      }
      renderGame(S);
      readActive(S);
    }
  }

  function showIntroModal() {
    const S = bridge.state();
    if (!S) return;
    const anchorsTotal = S.sockets.filter((s) => s.state === 'anchor').length;
    const place = S.order.length - anchorsTotal;
    let kicker;
    let title;
    let desc;
    const facts = [];
    let tip;
    if (S.mode === 'story') {
      const act = H.ACTS.find((a) => a.id === S.act) || H.ACTS[0];
      kicker = t('mode.story') + ' · ' + t('story.actLabel', { n: act.id });
      title = t('acts.' + act.id + '.title');
      desc = t('acts.' + act.id + '.flavor');
      if (act.waves.length > 1) facts.push(t('wave.' + (S.wave + 1)));
      facts.push(t('intro.info', { anchors: anchorsTotal, place }));
      facts.push(t('intro.hintsInfo', { n: RULES.constants.HINT_LIMIT }));
      tip = t('intro.storyTip');
    } else if (S.mode === 'endless') {
      kicker = t('mode.endless');
      title = t('intro.endlessTitle');
      desc = t('intro.endlessDesc');
      facts.push(t('intro.heartsInfo', { n: 3 }));
      facts.push(t('intro.hintsUnlimited'));
      facts.push(t('intro.info', { anchors: anchorsTotal, place }));
      tip = t('intro.endlessTip');
    } else if (S.mode === 'daily') {
      kicker = t('mode.daily');
      title = t('intro.dailyTitle');
      desc = fmtDate(S.date) + ' · ' + t('daily.note');
      facts.push(t('intro.versesInfo', { n: S.verseTotal || 3 }));
      facts.push(t('intro.hintsInfo', { n: RULES.constants.HINT_LIMIT }));
      tip = t('intro.dailyTip');
    } else {
      kicker = t('mode.practice');
      title = t('sets.' + S.setId + '.name');
      desc = t('practice.diff.' + (view.practice.diff || 'normal') + '.desc');
      facts.push(t('intro.hintsUnlimited'));
      facts.push(t('intro.info', { anchors: anchorsTotal, place }));
      tip = t('intro.practiceTip') + (view.practice.guide ? ' ' + t('intro.practiceGuide') : '');
    }
    const html = `<div class="intro-card">
      <div class="m-kicker">${esc(kicker)}</div>
      <h2 class="m-title">${esc(title)}</h2>
      <p class="m-desc">${esc(desc)}</p>
      <div class="intro-facts">${facts.map((f) => `<span class="fact">${esc(f)}</span>`).join('')}</div>
      <p class="intro-tip">${ICONS.spark}<span>${esc(tip)}</span></p>
      <div class="m-actions">
        <button class="btn ghost" type="button" data-ia="back">${esc(t('nav.back'))}</button>
        <button class="btn primary" type="button" data-ia="start" data-autofocus>${esc(t('intro.start'))} ${ICONS.arrow}</button>
      </div>
    </div>`;
    view.modalState = { type: 'intro', payload: {} };
    const modal = openModal(html, {
      className: 'mid intro',
      dismissible: false,
      onEscape: () => backFromIntro(),
    });
    announceModal(t('tts.intro', { title, desc }) + ' ' + tip);
    modal.querySelectorAll('[data-ia]').forEach((btn) => {
      btn.addEventListener('click', (ev) => {
        ripple(btn, ev);
        if (btn.dataset.ia === 'start') beginPlay();
        else backFromIntro();
      });
    });
  }

  function beginPlay() {
    closeModal(true, true);
    view.modalState = null;
    view.introOpen = false;
    audioUnlocked = true;
    audio.ensure();
    syncAudio();
    audio.resumeMusic();
    audio.sfx('start');
    sky.shoot(2);
    renderGame(bridge.state());
    readActive(bridge.state());
  }

  function backFromIntro() {
    const desc = view.currentDescriptor || { mode: 'story' };
    tts.cancel();
    closeModal(true, true);
    view.modalState = null;
    view.introOpen = false;
    view.playing = false;
    if (desc.mode === 'story') showScreen('story');
    else if (desc.mode === 'practice') showScreen('practice');
    else showScreen('home');
  }

  // ---------------------------------------------------------------------------
  // Pause & how-to & chart modals
  // ---------------------------------------------------------------------------
  function showPauseModal() {
    if (view.screen !== 'play' || !view.playing) return;
    const S = bridge.state();
    if (!S) return;
    if (!view.paused) {
      view.paused = true;
      app.dataset.paused = 'true';
      engine.pause();
      audio.pauseMusic();
      tts.pause();
    }
    const music = save.settings.music !== false;
    const sfx = save.settings.sfx !== false;
    const ttsOn = save.settings.tts !== false;
    const cur = i18n.locale === 'ko' ? '한국어' : 'English';
    const other = i18n.locale === 'ko' ? 'English' : '한국어';
    const html = `<div class="m-kicker">${esc(modeKicker(S))}</div>
      <h2 class="m-title">${esc(t('pause.title'))}</h2>
      <p class="m-desc">${esc(t('pause.desc'))}</p>
      <div class="toggle-list">
        <div class="toggle-row"><span>${esc(t('pause.music'))}</span><button class="switch" type="button" data-toggle="music" aria-checked="${music}" aria-label="${esc(t('pause.music'))}"><i></i></button></div>
        <div class="toggle-row"><span>${esc(t('pause.sfx'))}</span><button class="switch" type="button" data-toggle="sfx" aria-checked="${sfx}" aria-label="${esc(t('pause.sfx'))}"><i></i></button></div>
        <div class="toggle-row"><span>${esc(t('pause.tts'))}</span><button class="switch" type="button" data-toggle="tts" aria-checked="${ttsOn}" aria-label="${esc(t('pause.tts'))}"><i></i></button></div>
        <div class="toggle-row"><span>${esc(t('pause.a11y'))}</span><button class="pill-toggle" type="button" data-toggle="a11y">${esc(t('pause.a11y'))}</button></div>
        <div class="toggle-row"><span>${esc(t('pause.teacher'))}</span><button class="pill-toggle" type="button" data-toggle="teacher">${esc(t('pause.teacher'))}</button></div>
        <div class="toggle-row"><span>${esc(t('pause.language'))}</span><button class="pill-toggle" type="button" data-toggle="locale">${cur} ⇄ ${other}</button></div>
        <div class="toggle-row"><span>${esc(t('pause.howto'))}</span><button class="pill-toggle" type="button" data-toggle="howto">${esc(t('pause.howto'))}</button></div>
      </div>
      <div class="m-actions">
        <button class="btn ghost" type="button" data-pa="restart">${esc(t('pause.restart'))}</button>
        <button class="btn primary" type="button" data-pa="resume" data-autofocus>${esc(t('pause.resume'))}</button>
      </div>
      <div class="pause-foot"><button class="btn danger ghost pause-giveup" type="button" data-pa="giveup">${esc(t('actions.giveUp'))}</button></div>`;
    view.modalState = { type: 'pause', payload: {} };
    const modal = openModal(html, { className: 'small pause-modal', dismissible: false, onEscape: () => resumeGame() });
    modal.querySelectorAll('[data-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const kind = btn.dataset.toggle;
        if (kind === 'music') {
          save.settings.music = !save.settings.music;
          audio.setMusicOn(save.settings.music);
          btn.setAttribute('aria-checked', String(save.settings.music));
          persist();
        } else if (kind === 'sfx') {
          save.settings.sfx = !save.settings.sfx;
          audio.setSfxOn(save.settings.sfx);
          btn.setAttribute('aria-checked', String(save.settings.sfx));
          if (save.settings.sfx) audio.click();
          persist();
        } else if (kind === 'tts') {
          save.settings.tts = !save.settings.tts;
          btn.setAttribute('aria-checked', String(save.settings.tts));
          applyA11ySettings();
          persist();
          if (save.settings.tts) speakText(t('tts.preview'), { interrupt: true });
        } else if (kind === 'a11y') {
          audio.click();
          showA11yModal(true);
        } else if (kind === 'teacher') {
          audio.click();
          showTeacherModal(true);
        } else if (kind === 'locale') {
          setLocale(i18n.locale === 'ko' ? 'en' : 'ko');
        } else if (kind === 'howto') {
          audio.click();
          showHowtoModal(true);
        }
      });
    });
    modal.querySelectorAll('[data-pa]').forEach((btn) => {
      btn.addEventListener('click', (ev) => {
        ripple(btn, ev);
        const a = btn.dataset.pa;
        if (a === 'resume') resumeGame();
        else if (a === 'restart') {
          audio.click();
          closeModal(true, true);
          view.modalState = null;
          view.paused = false;
          app.dataset.paused = 'false';
          engine.resume();
          startRound(view.currentDescriptor);
        } else if (a === 'giveup') {
          audio.back();
          const mode = view.currentDescriptor ? view.currentDescriptor.mode : 'story';
          closeModal(true, true);
          view.modalState = null;
          view.paused = false;
          app.dataset.paused = 'false';
          engine.resume();
          view.playing = false;
          if (mode === 'story') showScreen('story');
          else if (mode === 'practice') showScreen('practice');
          else showScreen('home');
        }
      });
    });
  }

  function resumeGame() {
    closeModal(true, true);
    view.modalState = null;
    if (view.paused) {
      view.paused = false;
      app.dataset.paused = 'false';
      engine.resume();
      audio.resumeMusic();
      tts.resume();
    }
  }

  function showHowtoModal(fromPause) {
    const items = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => `<li>${esc(t('howto.li' + i))}</li>`).join('');
    const html = `<button class="m-close" type="button" data-close="1" aria-label="${esc(t('actions.close'))}">${ICONS.close}</button>
      <div class="m-kicker">${esc(t('brand.engine'))}</div>
      <h2 class="m-title">${esc(t('howto.title'))}</h2>
      <ol class="howto-list">${items}</ol>
      <div class="m-actions"><button class="btn primary" type="button" data-close="1" data-autofocus>${esc(t('actions.close'))}</button></div>`;
    view.modalState = { type: 'howto', payload: { fromPause: !!fromPause } };
    const modal = openModal(html, {
      className: 'mid left howto-modal',
      dismissible: true,
      onEscape: () => closeModal(false),
      onClose: () => {
        if (fromPause && view.paused && view.screen === 'play') showPauseModal();
      },
    });
    bindClose(modal);
  }

  function chartTileHtml(item) {
    const info = H.lookup(item.ch) || {};
    const hot = info.kind === 'double' || info.kind === 'compound';
    const label = info.group === 'consonant' ? info.name || info.roman : info.roman;
    const eq = info.from ? info.from.join('+') : '';
    return `<div class="chart-tile${hot ? ' hot' : ''}"><span class="ct-glyph">${esc(item.ch)}</span><span class="ct-label">${esc(label)}</span>${eq ? `<span class="ct-eq">${esc(eq)}</span>` : ''}</div>`;
  }
  function chartRow(items) {
    return '<div class="chart-row">' + items.map(chartTileHtml).join('') + '</div>';
  }
  function showChartModal() {
    const html = `<button class="m-close" type="button" data-close="1" aria-label="${esc(t('actions.close'))}">${ICONS.close}</button>
      <div class="m-kicker">${esc(t('chart.kicker'))}</div>
      <h2 class="m-title">${esc(t('chart.title'))}</h2>
      <p class="m-desc">${esc(t('chart.desc'))}</p>
      <div class="chart-section">
        <div class="chart-section-head"><h3>${esc(t('chart.consTitle'))}</h3><span>${esc(t('mode.story'))} I–III</span></div>
        <div class="chart-sub">${esc(t('chart.consPlain'))}</div>
        ${chartRow(H.PLAIN_CONSONANTS)}
        <div class="chart-sub">${esc(t('chart.consDouble'))}</div>
        ${chartRow(H.DOUBLE_CONSONANTS)}
      </div>
      <div class="chart-section">
        <div class="chart-section-head"><h3>${esc(t('chart.vowelsTitle'))}</h3><span>${esc(t('mode.story'))} II–IV</span></div>
        <div class="chart-sub">${esc(t('chart.vowelsPlain'))}</div>
        ${chartRow(H.PLAIN_VOWELS)}
        <div class="chart-sub">${esc(t('chart.vowelsCompound'))}</div>
        ${chartRow(H.COMPOUND_VOWELS)}
      </div>
      <div class="chart-rules">
        <p>${esc(t('chart.ruleDouble'))}</p>
        <p>${esc(t('chart.ruleCompound'))}</p>
      </div>
      <div class="chart-section">
        <div class="chart-section-head"><h3>${esc(t('chart.syllTitle'))}</h3></div>
        ${chartRow(H.SYLLABLES)}
      </div>
      <div class="mnemonic-box">
        <h4>${esc(t('chart.mnemonicTitle'))}</h4>
        <div class="mn-line"><span>${esc(t('chart.mnemonicConsLabel'))}</span><strong>${esc(t('chart.mnemonicCons'))}</strong></div>
        <div class="mn-line"><span>${esc(t('chart.mnemonicVowelsLabel'))}</span><strong>${esc(t('chart.mnemonicVowels'))}</strong></div>
        <div class="mn-line"><span>${esc(t('chart.mnemonicSyllLabel'))}</span><strong>${esc(t('chart.mnemonicSyll'))}</strong></div>
        <p class="mn-hint">${esc(t('chart.mnemonicHint'))}</p>
      </div>
      <div class="chart-actions"><button class="btn primary" type="button" data-close="1">${esc(t('actions.close'))}</button></div>`;
    view.modalState = { type: 'chart', payload: {} };
    const modal = openModal(html, {
      className: 'wide chart-modal',
      dismissible: true,
      onEscape: () => closeModal(false),
    });
    bindClose(modal);
  }

  // ---------------------------------------------------------------------------
  // Special-education support settings (Chrome TTS, text size, contrast, calm)
  // ---------------------------------------------------------------------------
  function a11yVoiceOptions() {
    const list = tts.voicesFor(currentLang());
    let html = `<option value="">${esc(t('a11y.voiceAuto'))}</option>`;
    list.forEach((v) => {
      const uri = v.voiceURI || v.name;
      const suffix = v.localService === false ? ' · Chrome' : '';
      html += `<option value="${esc(uri)}"${save.settings.ttsVoice === uri ? ' selected' : ''}>${esc(String(v.name || uri) + ' · ' + String(v.lang || '') + suffix)}</option>`;
    });
    return { html, count: list.length };
  }
  function refreshA11yVoiceSelect(modal) {
    if (!modal || !modal.isConnected) return;
    const sel = modal.querySelector('#a11y-voice');
    const note = modal.querySelector('#a11y-support');
    if (!sel) return;
    const vo = a11yVoiceOptions();
    const prev = save.settings.ttsVoice || '';
    sel.innerHTML = vo.html;
    sel.disabled = vo.count === 0;
    const hasPrev = vo.count > 0 && Array.prototype.some.call(sel.options, (o) => o.value === prev);
    sel.value = hasPrev ? prev : '';
    if (note && tts.supported) note.textContent = vo.count ? t('a11y.voicesReady', { n: vo.count }) : t('tts.noVoice');
  }
  function showA11yModal(fromPause) {
    const s = save.settings;
    const rate = rateOf(s.ttsRate);
    const size = s.textSize === 'large' || s.textSize === 'xlarge' ? s.textSize : 'normal';
    const vo = a11yVoiceOptions();
    const seg = (kind, value, label, items) =>
      `<div class="seg" role="radiogroup" aria-label="${esc(label)}">` +
      items
        .map(
          (it) =>
            `<button class="seg-btn${it.value === value ? ' selected' : ''}" type="button" role="radio" aria-checked="${it.value === value}" data-seg="${kind}" data-value="${esc(it.value)}">${esc(it.label)}</button>`
        )
        .join('') +
      `</div>`;
    const html = `<button class="m-close" type="button" data-close="1" aria-label="${esc(t('actions.close'))}">${ICONS.close}</button>
      <div class="m-kicker">${esc(t('a11y.kicker'))}</div>
      <h2 class="m-title">${esc(t('a11y.title'))}</h2>
      <p class="m-desc">${esc(t('a11y.desc'))}</p>
      <div class="a11y-panel">
        <div class="a11y-block">
          <div class="a11y-row">
            <div class="a11y-text"><strong>${esc(t('a11y.tts'))}</strong><small>${esc(t('a11y.ttsDesc'))}</small></div>
            <button class="switch a11y-switch" type="button" role="switch" data-a11y-toggle="tts" aria-checked="${s.tts !== false}" aria-label="${esc(t('a11y.tts'))}"><i></i></button>
          </div>
          <p class="a11y-note${tts.supported ? '' : ' warn'}" id="a11y-support">${esc(tts.supported ? (vo.count ? t('a11y.voicesReady', { n: vo.count }) : t('tts.noVoice')) : t('a11y.unsupported'))}</p>
          <div class="a11y-sub">
            <div class="a11y-row compact">
              <div class="a11y-text"><strong>${esc(t('a11y.autoRead'))}</strong><small>${esc(t('a11y.autoReadDesc'))}</small></div>
              <button class="switch a11y-switch" type="button" role="switch" data-a11y-toggle="autoRead" aria-checked="${s.autoRead !== false}" aria-label="${esc(t('a11y.autoRead'))}"><i></i></button>
            </div>
            <div class="a11y-field">
              <span class="a11y-label">${esc(t('a11y.rate'))}</span>
              ${seg('rate', String(rate), t('a11y.rate'), [
                { value: '0.7', label: t('a11y.rateSlow') },
                { value: '0.9', label: t('a11y.rateNormal') },
                { value: '1.1', label: t('a11y.rateFast') },
              ])}
            </div>
            <div class="a11y-field">
              <label class="a11y-label" for="a11y-voice">${esc(t('a11y.voice'))}</label>
              <div class="a11y-voice-row">
                <select id="a11y-voice" class="a11y-select" aria-label="${esc(t('a11y.voice'))}"${vo.count ? '' : ' disabled'}>${vo.html}</select>
                <button class="btn small" type="button" data-a11y="preview"><span class="btn-ic">${ICONS.replay}</span>${esc(t('a11y.preview'))}</button>
              </div>
            </div>
          </div>
        </div>
        <div class="a11y-block">
          <div class="a11y-field">
            <span class="a11y-label">${esc(t('a11y.textSize'))}</span>
            ${seg('size', size, t('a11y.textSize'), [
              { value: 'normal', label: t('a11y.sizeNormal') },
              { value: 'large', label: t('a11y.sizeLarge') },
              { value: 'xlarge', label: t('a11y.sizeXL') },
            ])}
          </div>
          <div class="a11y-row">
            <div class="a11y-text"><strong>${esc(t('a11y.contrast'))}</strong><small>${esc(t('a11y.contrastDesc'))}</small></div>
            <button class="switch a11y-switch" type="button" role="switch" data-a11y-toggle="contrast" aria-checked="${s.contrast === 'high'}" aria-label="${esc(t('a11y.contrast'))}"><i></i></button>
          </div>
          <div class="a11y-row">
            <div class="a11y-text"><strong>${esc(t('a11y.calm'))}</strong><small>${esc(t('a11y.calmDesc'))}</small></div>
            <button class="switch a11y-switch" type="button" role="switch" data-a11y-toggle="calm" aria-checked="${s.calm === true}" aria-label="${esc(t('a11y.calm'))}"><i></i></button>
          </div>
        </div>
        <div class="a11y-hintbox">
          <strong>${esc(t('a11y.hintsTitle'))}</strong>
          <p>${esc(t('a11y.hintsDesc'))}</p>
          <ul class="a11y-steps">
            <li>${esc(t('a11y.step1'))}</li>
            <li>${esc(t('a11y.step2'))}</li>
            <li>${esc(t('a11y.step3'))}</li>
            <li>${esc(t('a11y.step4'))}</li>
          </ul>
        </div>
      </div>
      <div class="m-actions"><button class="btn primary" type="button" data-close="1" data-autofocus>${esc(t('actions.close'))}</button></div>`;
    view.modalState = { type: 'a11y', payload: { fromPause: !!fromPause } };
    const modal = openModal(html, {
      className: 'mid left a11y-modal',
      dismissible: true,
      onEscape: () => closeModal(false),
      onClose: () => {
        tts.cancel();
        if (fromPause && view.paused && view.screen === 'play') showPauseModal();
      },
    });
    bindClose(modal);
    modal.querySelectorAll('[data-a11y-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.a11yToggle;
        const on = btn.getAttribute('aria-checked') !== 'true';
        btn.setAttribute('aria-checked', String(on));
        if (key === 'tts') save.settings.tts = on;
        else if (key === 'autoRead') save.settings.autoRead = on;
        else if (key === 'contrast') save.settings.contrast = on ? 'high' : 'normal';
        else if (key === 'calm') save.settings.calm = on;
        applyA11ySettings();
        persist();
        if (key === 'tts' && on) speakText(t('tts.preview'), { interrupt: true });
      });
    });
    modal.querySelectorAll('[data-seg]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const kind = btn.dataset.seg;
        const value = btn.dataset.value;
        modal.querySelectorAll('[data-seg="' + kind + '"]').forEach((b) => {
          const sel = b === btn;
          b.classList.toggle('selected', sel);
          b.setAttribute('aria-checked', String(sel));
        });
        if (kind === 'rate') save.settings.ttsRate = Number(value);
        else if (kind === 'size') save.settings.textSize = value;
        applyA11ySettings();
        persist();
      });
    });
    const voiceSel = modal.querySelector('#a11y-voice');
    if (voiceSel) {
      voiceSel.addEventListener('change', () => {
        save.settings.ttsVoice = voiceSel.value || null;
        applyA11ySettings();
        persist();
        if (save.settings.tts !== false) speakText(t('tts.preview'), { interrupt: true });
      });
    }
    const previewBtn = modal.querySelector('[data-a11y="preview"]');
    if (previewBtn) {
      previewBtn.addEventListener('click', () => {
        if (!tts.supported) {
          toast(t('a11y.unsupported'));
          return;
        }
        if (save.settings.tts === false) {
          save.settings.tts = true;
          applyA11ySettings();
          persist();
          const sw = modal.querySelector('[data-a11y-toggle="tts"]');
          if (sw) sw.setAttribute('aria-checked', 'true');
        }
        const spoken = speakText(t('tts.preview'), { interrupt: true });
        if (!spoken) toast(t('tts.noVoice'));
      });
    }
    // Chrome loads its voice list asynchronously; refresh the picker while open.
    [150, 500, 1200].forEach((ms) => {
      setTimeout(() => {
        if (view.modal && view.modalState && view.modalState.type === 'a11y') refreshA11yVoiceSelect(modal);
      }, ms);
    });
  }

  // ---------------------------------------------------------------------------
  // Teacher options: repeat tracing, stroke width, scaffolding gates,
  // hint ceiling, course lock and progress management (persisted per device).
  // ---------------------------------------------------------------------------
  function teacherTraceSummary() {
    const ts = traceView ? traceView.summary() : { done: 0, total: 40, stars: 0, max: 120 };
    const plays = Number(save.trace && save.trace.plays) || 0;
    return t('teacher.progressSummary', {
      done: ts.done,
      total: ts.total,
      stars: ts.stars,
      max: ts.max,
      plays,
      story: totalStoryStars(),
      storyMax: MAX_STARS,
    });
  }
  function showTeacherModal(fromPause) {
    const s = save.settings;
    const seg = (kind, value, label, items) =>
      `<div class="seg" role="radiogroup" aria-label="${esc(label)}">` +
      items
        .map(
          (it) =>
            `<button class="seg-btn${String(it.value) === String(value) ? ' selected' : ''}" type="button" role="radio" aria-checked="${String(it.value) === String(value)}" data-teacher-seg="${kind}" data-value="${esc(it.value)}">${esc(it.label)}</button>`
        )
        .join('') +
      `</div>`;
    const repVal = s.traceRepeat === true ? s.traceRepeatCount : 5;
    const widthVal = s.traceStrokeWidth || 'normal';
    const hintVal = teacherHintMax();
    const html = `<button class="m-close" type="button" data-close="1" aria-label="${esc(t('actions.close'))}">${ICONS.close}</button>
      <div class="m-kicker">${esc(t('teacher.kicker'))}</div>
      <h2 class="m-title">${esc(t('teacher.title'))}</h2>
      <p class="m-desc">${esc(t('teacher.desc'))}</p>
      <div class="a11y-panel teacher-panel">
        <div class="a11y-block">
          <div class="a11y-row">
            <div class="a11y-text"><strong>${esc(t('teacher.repeatTitle'))}</strong><small>${esc(t('teacher.repeatDesc'))}</small></div>
            <button class="switch a11y-switch" type="button" role="switch" data-teacher-toggle="traceRepeat" aria-checked="${s.traceRepeat === true}" aria-label="${esc(t('teacher.repeatTitle'))}"><i></i></button>
          </div>
          <div class="a11y-field">
            <span class="a11y-label">${esc(t('teacher.repeatCount'))}</span>
            ${seg('traceRepeatCount', repVal, t('teacher.repeatCount'), [
              { value: 3, label: t('trace.repeatTimes', { n: 3 }) },
              { value: 5, label: t('trace.repeatTimes', { n: 5 }) },
              { value: 10, label: t('trace.repeatTimes', { n: 10 }) },
              { value: 0, label: t('trace.repeatEndless') },
            ])}
          </div>
          <p class="a11y-note">${esc(t('teacher.repeatNote'))}</p>
        </div>
        <div class="a11y-block">
          <div class="a11y-row">
            <div class="a11y-text"><strong>${esc(t('teacher.guideTitle'))}</strong><small>${esc(t('teacher.guideDesc'))}</small></div>
            <button class="switch a11y-switch" type="button" role="switch" data-teacher-toggle="traceGuide" aria-checked="${s.traceGuide !== false}" aria-label="${esc(t('teacher.guideTitle'))}"><i></i></button>
          </div>
          <div class="a11y-field">
            <span class="a11y-label">${esc(t('teacher.strokeWidth'))}</span>
            ${seg('traceStrokeWidth', widthVal, t('teacher.strokeWidth'), [
              { value: 'normal', label: t('teacher.widthNormal') },
              { value: 'bold', label: t('teacher.widthBold') },
              { value: 'xbold', label: t('teacher.widthXBold') },
            ])}
          </div>
          <div class="a11y-row">
            <div class="a11y-text"><strong>${esc(t('teacher.allowDemo'))}</strong><small>${esc(t('teacher.allowDemoDesc'))}</small></div>
            <button class="switch a11y-switch" type="button" role="switch" data-teacher-toggle="allowDemo" aria-checked="${s.allowDemo !== false}" aria-label="${esc(t('teacher.allowDemo'))}"><i></i></button>
          </div>
          <div class="a11y-row">
            <div class="a11y-text"><strong>${esc(t('teacher.allowWhisper'))}</strong><small>${esc(t('teacher.allowWhisperDesc'))}</small></div>
            <button class="switch a11y-switch" type="button" role="switch" data-teacher-toggle="allowWhisper" aria-checked="${s.allowWhisper !== false}" aria-label="${esc(t('teacher.allowWhisper'))}"><i></i></button>
          </div>
          <div class="a11y-row">
            <div class="a11y-text"><strong>${esc(t('teacher.lockCourses'))}</strong><small>${esc(t('teacher.lockCoursesDesc'))}</small></div>
            <button class="switch a11y-switch" type="button" role="switch" data-teacher-toggle="lockCourses" aria-checked="${s.lockCourses === true}" aria-label="${esc(t('teacher.lockCourses'))}"><i></i></button>
          </div>
        </div>
        <div class="a11y-block">
          <div class="a11y-field">
            <span class="a11y-label">${esc(t('teacher.hintTitle'))}</span>
            ${seg('hintMaxLevel', hintVal, t('teacher.hintTitle'), [
              { value: 1, label: t('teacher.levelLabel', { n: 1 }) },
              { value: 2, label: t('teacher.levelLabel', { n: 2 }) },
              { value: 3, label: t('teacher.levelLabel', { n: 3 }) },
              { value: 4, label: t('teacher.levelLabel', { n: 4 }) },
            ])}
          </div>
          <p class="a11y-note">${esc(t('teacher.hintDesc'))}</p>
        </div>
        <div class="a11y-block">
          <div class="a11y-text"><strong>${esc(t('teacher.progressTitle'))}</strong><small id="teacher-progress-summary">${esc(teacherTraceSummary())}</small></div>
          <div class="teacher-actions">
            <button class="btn small danger ghost" type="button" data-teacher-action="resetTrace">${esc(t('teacher.resetTrace'))}</button>
            <button class="btn small ghost" type="button" data-teacher-action="resetTeacher">${esc(t('teacher.resetTeacher'))}</button>
          </div>
        </div>
      </div>
      <div class="m-actions"><button class="btn primary" type="button" data-close="1" data-autofocus>${esc(t('actions.close'))}</button></div>`;
    view.modalState = { type: 'teacher', payload: { fromPause: !!fromPause } };
    const modal = openModal(html, {
      className: 'mid left a11y-modal teacher-modal',
      dismissible: true,
      onEscape: () => closeModal(false),
      onClose: () => {
        applyTeacherSettings();
        persist();
        if (traceView && traceView.isActive()) traceView.onSettingsChange();
        renderHome();
        if (fromPause && view.paused && view.screen === 'play') showPauseModal();
      },
    });
    bindClose(modal);
    const updateSummary = () => {
      const el = modal.querySelector('#teacher-progress-summary');
      if (el) el.textContent = teacherTraceSummary();
    };
    const syncControls = () => {
      ['traceRepeat', 'traceGuide', 'allowDemo', 'allowWhisper', 'lockCourses'].forEach((k) => {
        const sw = modal.querySelector('[data-teacher-toggle="' + k + '"]');
        if (sw) sw.setAttribute('aria-checked', String(save.settings[k] !== false && (k === 'traceRepeat' || k === 'lockCourses' ? save.settings[k] === true : true)));
      });
      const setSeg = (kind, val) => {
        modal.querySelectorAll('[data-teacher-seg="' + kind + '"]').forEach((b) => {
          const sel = String(b.dataset.value) === String(val);
          b.classList.toggle('selected', sel);
          b.setAttribute('aria-checked', String(sel));
        });
      };
      setSeg('traceRepeatCount', save.settings.traceRepeatCount);
      setSeg('traceStrokeWidth', save.settings.traceStrokeWidth || 'normal');
      setSeg('hintMaxLevel', teacherHintMax());
      updateSummary();
    };
    modal.querySelectorAll('[data-teacher-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.teacherToggle;
        const on = btn.getAttribute('aria-checked') !== 'true';
        save.settings[key] = on;
        btn.setAttribute('aria-checked', String(on));
        applyTeacherSettings();
        persist();
        audio.click();
      });
    });
    modal.querySelectorAll('[data-teacher-seg]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const kind = btn.dataset.teacherSeg;
        const raw = btn.dataset.value;
        if (kind === 'traceRepeatCount') {
          save.settings.traceRepeatCount = Number(raw);
          save.settings.traceRepeat = true;
          const sw = modal.querySelector('[data-teacher-toggle="traceRepeat"]');
          if (sw) sw.setAttribute('aria-checked', 'true');
        } else if (kind === 'traceStrokeWidth') {
          save.settings.traceStrokeWidth = raw;
        } else if (kind === 'hintMaxLevel') {
          save.settings.hintMaxLevel = Number(raw);
        }
        modal.querySelectorAll('[data-teacher-seg="' + kind + '"]').forEach((b) => {
          const sel = b === btn;
          b.classList.toggle('selected', sel);
          b.setAttribute('aria-checked', String(sel));
        });
        applyTeacherSettings();
        persist();
        audio.click();
      });
    });
    modal.querySelectorAll('[data-teacher-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.dataset.teacherAction;
        if (act === 'resetTrace') {
          if (btn.dataset.confirm !== '1') {
            btn.dataset.confirm = '1';
            btn.textContent = t('teacher.resetTraceConfirm');
            setTimeout(() => {
              if (btn.isConnected && btn.dataset.confirm === '1') {
                btn.dataset.confirm = '';
                btn.textContent = t('teacher.resetTrace');
              }
            }, 3500);
            return;
          }
          btn.dataset.confirm = '';
          btn.textContent = t('teacher.resetTrace');
          save.trace = { glyphs: {}, plays: 0, bestStreak: 0 };
          persist();
          if (traceView) traceView.resetProgress();
          updateSummary();
          renderHome();
          audio.back();
          toast(t('teacher.resetTraceDone'), 1900);
        } else if (act === 'resetTeacher') {
          Object.assign(save.settings, {
            traceRepeat: false,
            traceRepeatCount: 5,
            traceStrokeWidth: 'normal',
            allowDemo: true,
            allowWhisper: true,
            hintMaxLevel: 4,
            lockCourses: false,
            traceGuide: true,
          });
          applyTeacherSettings();
          applyA11ySettings();
          persist();
          syncControls();
          if (traceView && traceView.isActive()) traceView.onSettingsChange();
          renderHome();
          audio.click();
          toast(t('teacher.resetTeacherDone'), 1900);
        }
      });
    });
  }

  // ---------------------------------------------------------------------------
  // Locale switching
  // ---------------------------------------------------------------------------
  function setLocale(loc) {
    if (!i18n.locales[loc] || loc === i18n.locale) return;
    i18n.setLocale(loc);
    save.settings.locale = loc;
    persist();
    audio.click();
    i18n.apply(document);
    document.documentElement.lang = loc;
    document.title = t('meta.title');
    tts.setLang(currentLang());
    applyA11ySettings();
    renderHome();
    if (view.screen === 'story') renderStory();
    if (view.screen === 'practice') renderPractice();
    if (view.screen === 'play') {
      view.layoutKey = '';
      const S = bridge.state();
      if (S) {
        renderGame(S);
        if (view.hint && S.hintLevel > 0) {
          const h = buildHint(S, S.hintLevel);
          if (h) presentHint(h, { speak: false });
        }
      }
    }
    const ms = view.modalState;
    if (view.screen === 'trace' && traceView) traceView.onLocale();
    if (view.modal) {
      closeModal(true, true);
      if (ms) reopenModalState(ms);
    }
  }
  function reopenModalState(ms) {
    if (!ms) return;
    if (ms.type === 'act') showActModal(ms.payload.actId);
    else if (ms.type === 'chart') showChartModal();
    else if (ms.type === 'howto') showHowtoModal(ms.payload.fromPause);
    else if (ms.type === 'pause') showPauseModal();
    else if (ms.type === 'a11y') showA11yModal(ms.payload.fromPause);
    else if (ms.type === 'teacher') showTeacherModal(ms.payload.fromPause);
    else if (ms.type === 'intro') showIntroModal();
    else if (ms.type === 'storyResult') showStoryResultModal(ms.payload.result, ms.payload.meta);
    else if (ms.type === 'endlessResult') showEndlessResultModal(ms.payload.result, ms.payload.meta);
    else if (ms.type === 'dailyResult') showDailyResultModal(ms.payload.result, ms.payload.meta);
  }

  // ---------------------------------------------------------------------------
  // 별길 따라쓰기 — star-path tracing view (Game-Anything capability #2)
  // ---------------------------------------------------------------------------
  const traceView = (function () {
    const View = root.GarakTraceView;
    if (!View) return null;
    const v = View.create({
      t,
      locale: () => i18n.locale,
      fmt: (n) => formatNumber(n),
      audio,
      save,
      persist: () => persist(),
      unlockAudio,
      speakNow(text, opts) {
        if (!tts || tts.enabled === false || !tts.supported) return false;
        return speakText(text, Object.assign({ interrupt: true }, opts || {}));
      },
      announce: (text) => announceModal(text),
      replaySpeech: () => replayLast(),
      ttsOn: () => !!(tts && tts.enabled !== false && tts.supported),
      speechOf: (ch) => speechOf(ch),
      particles,
      fxColors: () => (THEMES[currentTheme] && THEMES[currentTheme].fx) || THEMES.dawn.fx,
      getCalm: () => CALM || effectiveCalm(),
      isHC: () => app.dataset.contrast === 'high',
      repeatTarget: () => repeatTargetSetting(),
      allowDemo: () => save.settings.allowDemo !== false,
      allowWhisper: () => save.settings.allowWhisper !== false,
      lockCourses: () => save.settings.lockCourses === true,
      strokeScale: () => teacherStrokeScale(),
      syncAudio: () => syncAudio(),
      goHome: () => showScreen('home'),
      openA11y: () => showA11yModal(false),
      cycleLocale: () => setLocale(i18n.locale === 'ko' ? 'en' : 'ko'),
      toggleSound: () => toggleMute(),
      toast: (msg, ms) => toast(msg, ms),
      modalOpen: () => !!view.modal,
      cancelSpeech: () => {
        if (tts) tts.cancel();
      },
    });
    if (v) {
      engine.add({
        update(dt) {
          v.frame(dt);
        },
        render() {},
      });
    }
    return v;
  })();

  // ---------------------------------------------------------------------------
  // Input wiring
  // ---------------------------------------------------------------------------
  function onKeyDown(ev) {
    if (ev.defaultPrevented) return;
    const key = ev.key;
    if (view.screen === 'trace' && traceView && traceView.onKey(ev)) return;
    if (key === 'Escape') {
      if (view.modal) {
        closeTopModal();
        return;
      }
      if (canPause()) showPauseModal();
      return;
    }
    if (view.modal) return;
    if (view.screen !== 'play' || !canInteract()) return;
    const S = bridge.state();
    if (!S || bridge.status() !== 'playing') return;
    if (key === 'ArrowLeft' || key === 'ArrowRight' || key === 'ArrowUp' || key === 'ArrowDown') {
      ev.preventDefault();
      moveCursor(key);
    } else if (key === 'Enter' || key === ' ') {
      if (ev.target instanceof HTMLElement && ev.target.closest('button') && !ev.target.closest('#active-tile')) return;
      ev.preventDefault();
      if (!view.keyboardMode) {
        moveCursor('ArrowRight');
      } else if (view.cursor >= 0 && S.sockets[view.cursor] && S.sockets[view.cursor].state === 'empty') {
        attemptPlace(view.cursor);
      }
    } else if (key === 'h' || key === 'H') {
      ev.preventDefault();
      requestHint();
    } else if (key === 'r' || key === 'R') {
      ev.preventDefault();
      replayLast();
    } else if (key === 'p' || key === 'P') {
      ev.preventDefault();
      if (canPause()) showPauseModal();
    } else if (key === 'm' || key === 'M') {
      ev.preventDefault();
      toggleMute();
    }
  }
  root.addEventListener('keydown', onKeyDown);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && canPause()) showPauseModal();
  });

  let resizeRaf = null;
  root.addEventListener('resize', () => {
    if (resizeRaf) return;
    resizeRaf = root.requestAnimationFrame(() => {
      resizeRaf = null;
      if (view.screen === 'play') {
        const S = bridge.state();
        if (S) {
          renderBoard(S);
          updateCheatsheet(S);
        }
      }
    });
  });

  function bindStatic() {
    $$('[data-icon]').forEach((el) => {
      el.innerHTML = ICONS[el.dataset.icon] || '';
    });
    const pauseBtn = $('#btn-pause');
    if (pauseBtn) pauseBtn.innerHTML = ICONS.pause;
    on($('#btn-locale'), 'click', (ev) => {
      ripple(ev.currentTarget, ev);
      unlockAudio();
      setLocale(i18n.locale === 'ko' ? 'en' : 'ko');
    });
    on($('#btn-sound-home'), 'click', (ev) => {
      ripple(ev.currentTarget, ev);
      unlockAudio();
      toggleMute();
    });
    on($('#home-menu'), 'click', (ev) => {
      const card = ev.target.closest ? ev.target.closest('[data-go]') : null;
      if (!card) return;
      ripple(card, ev);
      handleGo(card.dataset.go);
    });
    on($('#btn-story-back'), 'click', (ev) => {
      ripple(ev.currentTarget, ev);
      audio.back();
      showScreen('home');
    });
    on($('#btn-practice-back'), 'click', (ev) => {
      ripple(ev.currentTarget, ev);
      audio.back();
      showScreen('home');
    });
    on($('#btn-guide-toggle'), 'click', () => {
      view.practice.guide = !view.practice.guide;
      save.settings.guide = view.practice.guide;
      persist();
      audio.click();
      renderPractice();
      syncAudio();
    });
    on($('#btn-practice-start'), 'click', (ev) => {
      ripple(ev.currentTarget, ev);
      audio.click();
      startRound({ mode: 'practice', setId: view.practice.setId, level: view.practice.diff });
    });
    on($('#btn-practice-chart'), 'click', (ev) => {
      ripple(ev.currentTarget, ev);
      audio.click();
      showChartModal();
    });
    on($('#btn-pause'), 'click', () => {
      if (canPause()) showPauseModal();
    });
    on($('#btn-hint'), 'click', (ev) => {
      ripple(ev.currentTarget, ev);
      requestHint();
    });
    on($('#btn-replay'), 'click', (ev) => {
      ripple(ev.currentTarget, ev);
      replayLast();
    });
    on($('#btn-a11y-play'), 'click', (ev) => {
      ripple(ev.currentTarget, ev);
      if (view.paused) showA11yModal(true);
      else showA11yModal(false);
    });
  }

  // ---------------------------------------------------------------------------
  // Deep-link / test query support
  // ---------------------------------------------------------------------------
  function applyQuery() {
    const start = params.get('start');
    if (start) {
      const parts = start.split(':');
      let desc = null;
      if (parts[0] === 'story') desc = { mode: 'story', act: Number(parts[1] || 1), wave: Number(parts[2] || 0) };
      else if (parts[0] === 'practice') desc = { mode: 'practice', setId: parts[1] || 'cons-plain', level: parts[2] || 'normal' };
      else if (parts[0] === 'daily') desc = { mode: 'daily', date: parts[1] || todayKey() };
      else if (parts[0] === 'endless') desc = { mode: 'endless' };
      if (parts[0] === 'trace') {
        // ?start=trace | trace:<course>[:<index>] | trace:<jamo>
        const J = root.JAMO_STROKES;
        const a = parts[1] ? decodeURIComponent(parts[1]) : '';
        const descT = {};
        if (J && a && J.glyph(a)) descT.ch = a;
        else if (a) {
          descT.course = a;
          if (parts[2] != null && parts[2] !== '') descT.index = Number(parts[2]);
        }
        showScreen('trace', descT);
        return true;
      }
      if (desc) {
        startRound(desc, {
          intro: params.get('intro') !== '0' && !params.has('go'),
          seed: params.has('seed') ? Number(params.get('seed')) : undefined,
        });
        return true;
      }
    }
    const scr = params.get('screen');
    if (scr === 'trace') {
      const descT = {};
      const J = root.JAMO_STROKES;
      const qch = params.get('ch');
      const qcourse = params.get('course');
      if (qch && J && J.glyph(qch)) descT.ch = qch;
      else if (qcourse) {
        descT.course = qcourse;
        if (params.has('index')) descT.index = Number(params.get('index'));
      }
      showScreen('trace', descT);
      return true;
    }
    if (scr === 'story' || scr === 'practice') {
      showScreen(scr);
      return true;
    }
    return false;
  }

  // ---------------------------------------------------------------------------
  // Boot
  // ---------------------------------------------------------------------------
  function boot() {
    i18n.apply(document);
    document.title = t('meta.title');
    bindStatic();
    if (traceView) traceView.init();
    renderHome();
    renderPractice();
    if (!applyQuery()) {
      showScreen('home');
    } else if (!audioUnlocked) {
      // keep visuals consistent even before the first gesture
      const target = currentAudioTarget();
      applyTheme(target.theme, { instant: true });
    }
    engine.start();
    root.__GA__ = bridge;
    root.__GA_READY__ = true;
    root.dispatchEvent(new CustomEvent('ga-ready'));
  }

  boot();
})();
