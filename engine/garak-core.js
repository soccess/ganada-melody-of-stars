// 가락 엔진 (Garak Engine) — core: math, easing, events, deterministic RNG, loop engine.
// Dependency-free classic script: works from file://, GitHub Pages, and headless runtimes.
(function (root) {
  'use strict';
  const Garak = (root.Garak = root.Garak || {});
  const VERSION = '1.0.0';

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const invLerp = (a, b, v) => (b === a ? 0 : (v - a) / (b - a));
  const smoothstep = (a, b, v) => {
    const t = clamp(invLerp(a, b, v), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const damp = (cur, target, lambda, dt) => lerp(cur, target, 1 - Math.exp(-lambda * dt));
  const roundTo = (v, step) => Math.round(v / step) * step;

  const Ease = {
    linear: (t) => t,
    inQuad: (t) => t * t,
    outQuad: (t) => 1 - (1 - t) * (1 - t),
    inOutQuad: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
    inCubic: (t) => t * t * t,
    outCubic: (t) => 1 - Math.pow(1 - t, 3),
    inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    outQuart: (t) => 1 - Math.pow(1 - t, 4),
    outExpo: (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
    outBack: (t) => {
      const c1 = 1.70158;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    },
    outElastic: (t) => {
      if (t === 0 || t === 1) return t;
      const c4 = (2 * Math.PI) / 3;
      return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
    },
    inOutSine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
  };

  // ---- color helpers (rgb arrays are [r,g,b] in 0..255) -------------------
  function hexToRgb(hex) {
    if (Array.isArray(hex)) return hex.slice(0, 3);
    let h = String(hex || '#000').replace('#', '').trim();
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const n = parseInt(h, 16);
    if (!Number.isFinite(n)) return [0, 0, 0];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgbToCss(rgb, a) {
    const r = Math.round(rgb[0]);
    const g = Math.round(rgb[1]);
    const b = Math.round(rgb[2]);
    if (a === undefined || a >= 1) return `rgb(${r},${g},${b})`;
    return `rgba(${r},${g},${b},${a < 0 ? 0 : a})`;
  }
  function mixRgb(a, b, t) {
    return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  }

  // ---- tiny event emitter ---------------------------------------------------
  class Emitter {
    constructor() {
      this._map = new Map();
    }
    on(type, fn) {
      if (!this._map.has(type)) this._map.set(type, new Set());
      this._map.get(type).add(fn);
      return () => this.off(type, fn);
    }
    off(type, fn) {
      const set = this._map.get(type);
      if (set) set.delete(fn);
    }
    emit(type, payload) {
      const set = this._map.get(type);
      if (set) {
        for (const fn of Array.from(set)) {
          try {
            fn(payload);
          } catch (err) {
            if (root.console) console.error('[Garak.Emitter]', err);
          }
        }
      }
      const any = this._map.get('*');
      if (any) {
        for (const fn of Array.from(any)) {
          try {
            fn(type, payload);
          } catch (err) {
            if (root.console) console.error('[Garak.Emitter]', err);
          }
        }
      }
    }
    clear() {
      this._map.clear();
    }
  }

  // ---- deterministic RNG (mulberry32) --------------------------------------
  function mulberry(seed) {
    let s = (Number(seed) >>> 0) || 1;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  class Rng {
    constructor(seed) {
      this.seed = (Number(seed) >>> 0) || 1;
      this._fn = mulberry(this.seed);
      this.s = this.seed;
    }
    next() {
      const v = this._fn();
      this.s = (this.s + 0x6d2b79f5) >>> 0;
      return v;
    }
    int(lo, hi) {
      return lo + Math.floor(this.next() * (hi - lo + 1));
    }
    pick(arr) {
      return arr[Math.floor(this.next() * arr.length)];
    }
    chance(p) {
      return this.next() < p;
    }
    shuffle(arr) {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(this.next() * (i + 1));
        const tmp = a[i];
        a[i] = a[j];
        a[j] = tmp;
      }
      return a;
    }
    fork() {
      return new Rng((this.s ^ 0x9e3779b9) >>> 0);
    }
  }
  // Small hash for labels / dates → uint32
  function hashString(str) {
    let h = 2166136261 >>> 0;
    const s = String(str);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  // ---- Engine: one rAF loop that drives every system ------------------------
  class Engine {
    constructor(options) {
      const opts = options || {};
      this.maxDt = opts.maxDt || 0.05;
      this.systems = [];
      this.time = 0;
      this.running = false;
      this.paused = false;
      this.speed = 1;
      this._raf = null;
      this._last = 0;
      this._timers = [];
      this._tweens = [];
      this._frame = this._frame.bind(this);
      this.onPause = null;
      this.onResume = null;
    }
    add(system) {
      this.systems.push(system);
      return system;
    }
    start() {
      if (this.running) return;
      this.running = true;
      this._last = typeof performance !== 'undefined' ? performance.now() : Date.now();
      this._raf = root.requestAnimationFrame(this._frame);
    }
    stop() {
      this.running = false;
      if (this._raf !== null && root.cancelAnimationFrame) root.cancelAnimationFrame(this._raf);
      this._raf = null;
    }
    pause() {
      if (this.paused) return;
      this.paused = true;
      if (this.onPause) this.onPause();
    }
    resume() {
      if (!this.paused) return;
      this.paused = false;
      this._last = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (this.onResume) this.onResume();
    }
    after(delay, fn) {
      const timer = {
        t: Math.max(0, delay),
        fn,
        done: false,
        cancel: () => {
          timer.done = true;
        },
      };
      this._timers.push(timer);
      return timer;
    }
    tween(options) {
      const tw = {
        t: -(options.delay || 0),
        dur: Math.max(0.0001, options.dur || 0.3),
        ease: options.ease || Ease.outCubic,
        onUpdate: options.onUpdate || null,
        onDone: options.onDone || null,
        done: false,
        cancel: () => {
          tw.done = true;
        },
      };
      this._tweens.push(tw);
      return tw;
    }
    clearScheduled() {
      this._timers.length = 0;
      this._tweens.length = 0;
    }
    _runTimers(dt) {
      if (this._timers.length) {
        const due = [];
        for (const timer of this._timers) {
          if (timer.done) continue;
          timer.t -= dt;
          if (timer.t <= 0) {
            timer.done = true;
            due.push(timer);
          }
        }
        this._timers = this._timers.filter((x) => !x.done);
        for (const timer of due) timer.fn();
      }
      if (this._tweens.length) {
        for (const tw of this._tweens) {
          if (tw.done) continue;
          tw.t += dt;
          if (tw.t < 0) continue;
          const k = clamp(tw.t / tw.dur, 0, 1);
          if (tw.onUpdate) tw.onUpdate(tw.ease(k), k);
          if (k >= 1) {
            tw.done = true;
            if (tw.onDone) tw.onDone();
          }
        }
        this._tweens = this._tweens.filter((x) => !x.done);
      }
    }
    _frame(ts) {
      if (!this.running) return;
      const raw = Math.max(0, (ts - this._last) / 1000);
      this._last = ts;
      if (!this.paused) {
        const dt = Math.min(raw, this.maxDt) * this.speed;
        this.time += dt;
        this._runTimers(dt);
        for (const s of this.systems) if (s.update) s.update(dt, this.time);
        for (const s of this.systems) if (s.render) s.render(dt, this.time);
      } else {
        for (const s of this.systems) if (s.renderPaused) s.renderPaused(raw, this.time);
      }
      this._raf = root.requestAnimationFrame(this._frame);
    }
  }

  Garak.core = {
    VERSION,
    clamp,
    lerp,
    invLerp,
    smoothstep,
    damp,
    roundTo,
    Ease,
    hexToRgb,
    rgbToCss,
    mixRgb,
    Emitter,
    Rng,
    mulberry,
    hashString,
    Engine,
  };
})(typeof window !== 'undefined' ? window : globalThis);
