// 가락 엔진 — sky painter: gradient sky, nebula, twinkling starfield, shooting stars,
// aurora curtains, armillary rings, layered mountain ridges, drifting motes.
// Themes are plain objects; switching themes cross-fades the whole palette.
(function (root) {
  'use strict';
  const Garak = (root.Garak = root.Garak || {});
  const { clamp, lerp, hexToRgb, rgbToCss, mixRgb, Rng, Ease } = Garak.core;

  const COLOR_KEYS = [
    'skyTop', 'skyMid', 'skyBottom', 'glow', 'nebulaA', 'nebulaB',
    'mountainFar', 'mountainMid', 'mountainNear', 'star', 'ring', 'auroraA', 'auroraB', 'mote',
  ];
  const SCALAR_KEYS = ['glowY', 'aurora'];

  function normalizeTheme(theme) {
    const out = {};
    for (const k of COLOR_KEYS) out[k] = hexToRgb(theme[k] || '#000000');
    for (const k of SCALAR_KEYS) out[k] = Number(theme[k] || 0);
    return out;
  }
  function lerpTheme(a, b, t) {
    const out = {};
    for (const k of COLOR_KEYS) out[k] = mixRgb(a[k], b[k], t);
    for (const k of SCALAR_KEYS) out[k] = lerp(a[k], b[k], t);
    return out;
  }

  function makeGlowSprite(color) {
    const size = 64;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    const rgb = hexToRgb(color);
    const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, rgbToCss(rgb, 1));
    grad.addColorStop(0.3, rgbToCss(rgb, 0.55));
    grad.addColorStop(1, rgbToCss(rgb, 0));
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    return c;
  }

  // Ridge line built from layered sines, normalized x in 0..1 → height factor.
  function buildRidge(seed, amplitude, roughness) {
    const rng = new Rng(seed);
    const waves = [];
    for (let i = 0; i < 5; i++) {
      waves.push({
        f: (i + 1) * (0.9 + rng.next() * 0.5),
        a: (1 / (i + 1)) * (0.6 + rng.next() * 0.5),
        p: rng.next() * Math.PI * 2,
      });
    }
    const norm = waves.reduce((s, w) => s + w.a, 0);
    const heights = [];
    const steps = 96;
    for (let i = 0; i <= steps; i++) {
      const x = i / steps;
      let v = 0;
      for (const w of waves) v += Math.sin(x * w.f * Math.PI * 2 + w.p) * w.a;
      v = v / norm; // -1..1
      v = Math.pow(Math.abs(v), roughness) * Math.sign(v);
      heights.push(0.5 + 0.5 * v * amplitude);
    }
    return heights;
  }

  class SkyPainter {
    constructor(canvas, options) {
      const opts = options || {};
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.themes = {};
      for (const name of Object.keys(opts.themes || {})) this.themes[name] = normalizeTheme(opts.themes[name]);
      this.maxDpr = opts.maxDpr || 1.5;
      this.w = 1;
      this.h = 1;
      this.dpr = 1;
      this._cw = 0;
      this._ch = 0;
      this.time = 0;
      this.cur = this.themes[opts.theme] || this.themes[Object.keys(this.themes)[0]] || normalizeTheme({});
      this.from = null;
      this.to = null;
      this.blend = 1;
      this.blendDur = 1.4;
      this.stars = [];
      this.motes = [];
      this.shooting = [];
      this.galaxy = [];
      this.constellations = [];
      this.lights = [];
      this.lanterns = [];
      this.clouds = [];
      this.calm = false;
      this.nextShoot = 3.5;
      this.rng = new Rng(424242);
      this.glowWhite = makeGlowSprite('#ffffff');
      this.glowWarm = makeGlowSprite('#ffe9b8');
      this._buildScenery();
      this._buildStars();
      this.resize(true);
    }
    _buildScenery() {
      this.ridges = [
        { heights: buildRidge(11, 0.55, 1.15), base: 0.855, amp: 0.105, far: 0.25, mid: 0.0, near: 0.0, alpha: 0.92 },
        { heights: buildRidge(29, 0.62, 1.05), base: 0.905, amp: 0.085, far: 0.05, mid: 0.55, near: 0.0, alpha: 0.95 },
        { heights: buildRidge(53, 0.58, 1.0), base: 0.995, amp: 0.07, far: 0.0, mid: 0.12, near: 0.9, alpha: 1 },
      ];
    }
    _buildStars() {
      const rng = new Rng(90210);
      this.stars = [];
      for (let i = 0; i < 300; i++) {
        const big = rng.next() < 0.12;
        this.stars.push({
          x: rng.next(),
          y: Math.pow(rng.next(), 1.25) * 0.86,
          r: big ? 1.3 + rng.next() * 1.3 : 0.45 + rng.next() * 0.8,
          phase: rng.next() * Math.PI * 2,
          speed: 0.5 + rng.next() * 1.8,
          base: big ? 0.75 + rng.next() * 0.25 : 0.35 + rng.next() * 0.5,
          big,
          warm: rng.next() < 0.35,
          drift: (rng.next() - 0.5) * 0.0025,
        });
      }
      this.motes = [];
      for (let i = 0; i < 34; i++) {
        this.motes.push({
          x: rng.next(),
          y: rng.next(),
          size: 16 + rng.next() * 34,
          speed: 0.006 + rng.next() * 0.018,
          sway: 0.01 + rng.next() * 0.03,
          phase: rng.next() * Math.PI * 2,
          alpha: 0.2 + rng.next() * 0.45,
        });
      }
      // Diagonal Milky Way dust band (normalized coordinates; drawn with 'lighter').
      this.galaxy = [];
      for (let i = 0; i < 300; i++) {
        const u = rng.next();
        const off = (rng.next() + rng.next() + rng.next() - 1.5) * 0.17;
        this.galaxy.push({
          x: u * 1.24 - 0.12,
          y: 0.12 + u * 0.44 + off,
          r: 0.35 + rng.next() * 1.05,
          a: 0.1 + rng.next() * 0.32,
          phase: rng.next() * Math.PI * 2,
          speed: 0.4 + rng.next() * 1.2,
        });
      }
      // Hand-composed constellation patterns (a dipper, a crown, a lantern, a kite).
      this.constellations = [
        {
          points: [[0.09, 0.15], [0.15, 0.21], [0.22, 0.17], [0.28, 0.24], [0.35, 0.2], [0.33, 0.31], [0.24, 0.3], [0.22, 0.17]],
          alpha: 0.2,
        },
        {
          points: [[0.58, 0.1], [0.65, 0.16], [0.72, 0.11], [0.8, 0.17], [0.88, 0.12], [0.85, 0.24], [0.74, 0.25], [0.69, 0.33], [0.65, 0.16]],
          alpha: 0.18,
        },
        {
          points: [[0.41, 0.34], [0.47, 0.28], [0.54, 0.33], [0.5, 0.41], [0.43, 0.42], [0.41, 0.34]],
          alpha: 0.17,
        },
        {
          points: [[0.61, 0.48], [0.68, 0.43], [0.76, 0.49], [0.82, 0.56], [0.74, 0.62], [0.66, 0.56], [0.68, 0.43]],
          alpha: 0.14,
        },
      ];
      // Tiny warm lanterns along the nearest ridge.
      this.lights = [];
      for (let i = 0; i < 28; i++) {
        this.lights.push({
          x: 0.03 + rng.next() * 0.94,
          phase: rng.next() * Math.PI * 2,
          speed: 0.6 + rng.next() * 1.6,
          size: 2 + rng.next() * 2.5,
          hue: rng.next() < 0.3 ? 1 : 0,
          alpha: 0.45 + rng.next() * 0.45,
        });
      }
      // Rising golden sky lanterns drifting gently above the horizon mist.
      this.lanterns = [];
      for (let i = 0; i < 11; i++) {
        this.lanterns.push({
          x: 0.06 + rng.next() * 0.88,
          y: 0.42 + rng.next() * 0.46,
          speed: 0.008 + rng.next() * 0.012,
          sway: 0.012 + rng.next() * 0.02,
          phase: rng.next() * Math.PI * 2,
          size: 2.2 + rng.next() * 2.8,
          alpha: 0.38 + rng.next() * 0.42,
        });
      }
      // Wispy nocturnal horizon clouds for soft atmospheric depth.
      this.clouds = [];
      for (let i = 0; i < 5; i++) {
        this.clouds.push({
          x: rng.next(),
          y: 0.64 + rng.next() * 0.19,
          rx: 0.18 + rng.next() * 0.18,
          ry: 0.035 + rng.next() * 0.03,
          speed: 0.003 + rng.next() * 0.004,
          alpha: 0.045 + rng.next() * 0.04,
        });
      }
    }
    setCalm(calm) {
      this.calm = !!calm;
    }
    setTheme(name, options) {
      const o = options || {};
      const target = this.themes[name];
      if (!target) return;
      if (o.instant || !this.cur) {
        this.cur = target;
        this.from = null;
        this.to = null;
        this.blend = 1;
        return;
      }
      this.from = this.cur;
      this.to = target;
      this.blend = 0;
      this.blendDur = o.duration || 1.4;
    }
    resize(force) {
      const rect = this.canvas.getBoundingClientRect ? this.canvas.getBoundingClientRect() : null;
      const cw = Math.max(1, Math.round((rect && rect.width) || root.innerWidth || 1));
      const ch = Math.max(1, Math.round((rect && rect.height) || root.innerHeight || 1));
      const dpr = Math.min(this.maxDpr, root.devicePixelRatio || 1);
      if (!force && cw === this._cw && ch === this._ch && dpr === this.dpr) return false;
      this._cw = cw;
      this._ch = ch;
      this.dpr = dpr;
      this.w = cw;
      this.h = ch;
      this.canvas.width = Math.round(cw * dpr);
      this.canvas.height = Math.round(ch * dpr);
      return true;
    }
    shoot(count) {
      const n = count || 1;
      for (let i = 0; i < n; i++) {
        const fromLeft = this.rng.next() < 0.5;
        const x = fromLeft ? this.rng.next() * 0.3 : 0.7 + this.rng.next() * 0.3;
        const y = 0.04 + this.rng.next() * 0.22;
        const dir = fromLeft ? 1 : -1;
        const speed = 520 + this.rng.next() * 320;
        const ang = (0.32 + this.rng.next() * 0.2) * (dir > 0 ? 1 : 1);
        this.shooting.push({
          x: x * this.w, y: y * this.h,
          vx: dir * Math.cos(ang) * speed, vy: Math.sin(ang) * speed * 0.75,
          age: 0, life: 0.75 + this.rng.next() * 0.45, len: 0.11 + this.rng.next() * 0.08,
        });
      }
    }
    _update(dt) {
      const t = this.time;
      if (this.blend < 1 && this.to) {
        this.blend = Math.min(1, this.blend + dt / this.blendDur);
        const k = Ease.inOutSine(this.blend);
        this.cur = lerpTheme(this.from, this.to, k);
        if (this.blend >= 1) {
          this.cur = this.to;
          this.from = null;
          this.to = null;
        }
      }
      if (!this.calm) {
        this.nextShoot -= dt;
        if (this.nextShoot <= 0) {
          this.shoot(1);
          this.nextShoot = 4.2 + this.rng.next() * 5.2;
        }
      }
      for (let i = this.shooting.length - 1; i >= 0; i--) {
        const s = this.shooting[i];
        s.age += dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        if (s.age >= s.life) this.shooting.splice(i, 1);
      }
      // star drift is applied lazily with time-based offset instead of mutating x
      void t;
    }
    _drawBackground(ctx, w, h, pal, t) {
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, rgbToCss(pal.skyTop));
      bg.addColorStop(0.5, rgbToCss(pal.skyMid));
      bg.addColorStop(1, rgbToCss(pal.skyBottom));
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // upper sky depth: soft cold glow at the zenith
      const zenith = ctx.createRadialGradient(w * 0.5, -h * 0.12, 0, w * 0.5, -h * 0.12, h * 0.85);
      zenith.addColorStop(0, rgbToCss(mixRgb(pal.skyMid, pal.nebulaB, 0.45), 0.42));
      zenith.addColorStop(0.6, rgbToCss(pal.skyTop, 0.1));
      zenith.addColorStop(1, rgbToCss(pal.skyTop, 0));
      ctx.fillStyle = zenith;
      ctx.fillRect(0, 0, w, h);

      // diagonal milky-way haze
      ctx.save();
      ctx.translate(w * 0.5, h * 0.34);
      ctx.rotate(-0.42);
      const mw = ctx.createLinearGradient(0, -h * 0.16, 0, h * 0.16);
      mw.addColorStop(0, rgbToCss(pal.nebulaB, 0));
      mw.addColorStop(0.45, rgbToCss(pal.nebulaA, 0.09));
      mw.addColorStop(0.55, rgbToCss(pal.star, 0.07));
      mw.addColorStop(1, rgbToCss(pal.nebulaB, 0));
      ctx.fillStyle = mw;
      ctx.fillRect(-w * 1.2, -h * 0.16, w * 2.4, h * 0.32);
      ctx.restore();

      // horizon glow
      const gy = h * pal.glowY;
      const gr = Math.max(w, h) * 0.78;
      const glow = ctx.createRadialGradient(w * 0.5, gy, 0, w * 0.5, gy, gr);
      glow.addColorStop(0, rgbToCss(pal.glow, 0.6));
      glow.addColorStop(0.32, rgbToCss(pal.glow, 0.26));
      glow.addColorStop(0.68, rgbToCss(pal.glow, 0.07));
      glow.addColorStop(1, rgbToCss(pal.glow, 0));
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      // nebula blobs
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const blobs = [
        { x: 0.24 + 0.05 * Math.sin(t * 0.05), y: 0.3 + 0.03 * Math.cos(t * 0.04), r: 0.52, c: pal.nebulaA, a: 0.3 },
        { x: 0.78 + 0.04 * Math.cos(t * 0.045), y: 0.24 + 0.04 * Math.sin(t * 0.06), r: 0.5, c: pal.nebulaB, a: 0.24 },
        { x: 0.55 + 0.08 * Math.sin(t * 0.03 + 2), y: 0.58, r: 0.46, c: pal.nebulaA, a: 0.14 },
      ];
      for (const b of blobs) {
        const r = Math.max(w, h) * b.r;
        const g = ctx.createRadialGradient(b.x * w, b.y * h, 0, b.x * w, b.y * h, r);
        g.addColorStop(0, rgbToCss(b.c, b.a));
        g.addColorStop(0.45, rgbToCss(b.c, b.a * 0.4));
        g.addColorStop(1, rgbToCss(b.c, 0));
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }
      ctx.restore();
    }
    _drawGalaxyDust(ctx, w, h, pal, t) {
      if (!this.galaxy.length) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const col = mixRgb(pal.star, pal.nebulaA, 0.45);
      for (let i = 0; i < this.galaxy.length; i++) {
        const s = this.galaxy[i];
        const tw = 0.62 + 0.38 * Math.sin(t * s.speed + s.phase);
        ctx.globalAlpha = s.a * tw;
        ctx.fillStyle = rgbToCss(i % 5 === 0 ? pal.ring : col);
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    _drawConstellations(ctx, w, h, pal, t) {
      if (!this.constellations.length) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let ci = 0; ci < this.constellations.length; ci++) {
        const c = this.constellations[ci];
        const pts = c.points;
        const breathe = 0.72 + 0.28 * Math.sin(t * 0.55 + ci * 1.7);
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
          const x = pts[i][0] * w;
          const y = pts[i][1] * h;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = rgbToCss(mixRgb(pal.ring, pal.star, 0.35), c.alpha * breathe);
        ctx.lineWidth = 1.05;
        ctx.shadowColor = rgbToCss(pal.ring, 0.45);
        ctx.shadowBlur = 6;
        ctx.stroke();
        ctx.shadowBlur = 0;
        for (let i = 0; i < pts.length - 1; i++) {
          const x = pts[i][0] * w;
          const y = pts[i][1] * h;
          const tw = 0.75 + 0.25 * Math.sin(t * (0.9 + i * 0.13) + i * 2.1 + ci);
          const size = 20 + (i % 3) * 5;
          ctx.globalAlpha = 0.75 * tw;
          ctx.drawImage(this.glowWarm, x - size / 2, y - size / 2, size, size);
          ctx.globalAlpha = 1;
          ctx.fillStyle = rgbToCss(pal.star, 0.95);
          ctx.beginPath();
          ctx.arc(x, y, 1.25, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
    _drawCelestial(ctx, w, h, pal, t) {
      const cx = w * 0.885;
      const cy = h * 0.135;
      const r = Math.max(11, Math.min(w, h) * 0.033);
      ctx.save();
      // wide atmospheric halo + lunar corona ring
      ctx.globalCompositeOperation = 'lighter';
      const halo = ctx.createRadialGradient(cx, cy, r * 0.5, cx, cy, r * 6.8);
      halo.addColorStop(0, rgbToCss(mixRgb(pal.glow, pal.star, 0.5), 0.28));
      halo.addColorStop(0.28, rgbToCss(pal.glow, 0.11));
      halo.addColorStop(0.55, rgbToCss(pal.nebulaA, 0.045));
      halo.addColorStop(1, rgbToCss(pal.glow, 0));
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 6.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = rgbToCss(pal.ring, 0.1 + 0.04 * Math.sin(t * 0.6));
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, r * (1.85 + 0.05 * Math.sin(t * 0.55)), 0, Math.PI * 2);
      ctx.stroke();
      // thin orbit ring + companion star (isolated save/restore)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.35 + Math.sin(t * 0.05) * 0.04);
      ctx.strokeStyle = rgbToCss(pal.ring, 0.22);
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 8]);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 2.7, r * 0.78, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      const oa = t * 0.16;
      const ox = Math.cos(oa) * r * 2.7;
      const oy = Math.sin(oa) * r * 0.78;
      ctx.globalAlpha = 0.88;
      ctx.drawImage(this.glowWhite, ox - 10, oy - 10, 20, 20);
      ctx.fillStyle = rgbToCss(pal.star, 0.96);
      ctx.beginPath();
      ctx.arc(ox, oy, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // luminous disc
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      const disc = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
      disc.addColorStop(0, rgbToCss(mixRgb(pal.star, [255, 255, 255], 0.35), 0.96));
      disc.addColorStop(0.55, rgbToCss(mixRgb(pal.star, pal.ring, 0.6), 0.9));
      disc.addColorStop(1, rgbToCss(mixRgb(pal.ring, pal.glow, 0.6), 0.72));
      ctx.fillStyle = disc;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      // soft crescent shade + craters
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = rgbToCss(pal.skyMid, 0.25);
      ctx.beginPath();
      ctx.arc(cx + r * 0.42, cy + r * 0.28, r * 0.94, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgbToCss(pal.skyMid, 0.15);
      ctx.beginPath();
      ctx.arc(cx - r * 0.28, cy - r * 0.18, r * 0.2, 0, Math.PI * 2);
      ctx.arc(cx + r * 0.12, cy - r * 0.42, r * 0.1, 0, Math.PI * 2);
      ctx.arc(cx - r * 0.08, cy + r * 0.32, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.restore();
    }
    _drawStars(ctx, w, h, pal, t) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const count = Math.min(this.stars.length, Math.round(clamp((w * h) / 4200, 90, 300)));
      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        // sample evenly across the star list for low resolution screens
        if (count < this.stars.length && i % Math.ceil(this.stars.length / count) !== 0) continue;
        const tw = 0.62 + 0.38 * Math.sin(t * s.speed + s.phase);
        const a = s.base * tw;
        const x = (((s.x + t * s.drift) % 1) + 1) % 1 * w;
        const y = s.y * h;
        const col = s.warm ? pal.star : mixRgb(pal.star, pal.ring, 0.5);
        if (s.big) {
          const sp = s.warm ? this.glowWarm : this.glowWhite;
          const size = s.r * 17 * (0.85 + 0.25 * tw);
          ctx.globalAlpha = a * 0.85;
          ctx.drawImage(sp, x - size / 2, y - size / 2, size, size);
          // crisp diffraction cross spikes on brightest stars
          if (s.r > 1.85) {
            const spike = s.r * 6.5 * (0.75 + 0.25 * tw);
            ctx.strokeStyle = rgbToCss(col, a * 0.55);
            ctx.lineWidth = 0.85;
            ctx.beginPath();
            ctx.moveTo(x - spike, y);
            ctx.lineTo(x + spike, y);
            ctx.moveTo(x, y - spike);
            ctx.lineTo(x, y + spike);
            ctx.stroke();
          }
          ctx.globalAlpha = a;
          ctx.fillStyle = rgbToCss(col);
          ctx.beginPath();
          ctx.arc(x, y, s.r * 0.72, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.globalAlpha = a * 0.9;
          ctx.fillStyle = rgbToCss(col);
          ctx.beginPath();
          ctx.arc(x, y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
    _drawClouds(ctx, w, h, pal, dt) {
      if (!this.clouds.length) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const c of this.clouds) {
        if (!this.calm) c.x = (c.x + c.speed * dt) % 1.4;
        const cx = (c.x - 0.2) * w;
        const cy = c.y * h;
        const rx = w * c.rx;
        const ry = h * c.ry;
        ctx.globalAlpha = c.alpha * 1.45;
        ctx.drawImage(this.glowWarm, cx - rx, cy - ry, rx * 2, ry * 2);
      }
      ctx.restore();
      void pal;
    }
    _drawLanterns(ctx, w, h, pal, t, dt) {
      if (!this.lanterns.length) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const l of this.lanterns) {
        if (!this.calm) {
          l.y -= l.speed * dt;
          if (l.y < 0.24) {
            l.y = 0.92;
            l.x = 0.05 + this.rng.next() * 0.9;
          }
        }
        const x = (l.x + Math.sin(t * 0.48 + l.phase) * l.sway) * w;
        const y = l.y * h;
        const fade = l.y > 0.78 ? (0.94 - l.y) / 0.16 : l.y < 0.36 ? (l.y - 0.24) / 0.12 : 1;
        const flick = 0.72 + 0.28 * Math.sin(t * 2.4 + l.phase);
        const a = clamp(fade, 0, 1) * l.alpha * flick;
        if (a <= 0.01) continue;
        const gs = l.size * 11;
        ctx.globalAlpha = a * 0.7;
        ctx.drawImage(this.glowWarm, x - gs / 2, y - gs / 2, gs, gs);
        ctx.globalAlpha = a;
        ctx.fillStyle = rgbToCss(mixRgb(pal.glow, pal.star, 0.55), 0.95);
        ctx.beginPath();
        ctx.ellipse(x, y, l.size * 0.62, l.size * 0.85, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    _drawShooting(ctx, pal) {
      if (!this.shooting.length) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (const s of this.shooting) {
        const k = s.age / s.life;
        const a = Math.sin(Math.min(1, k * 1.15) * Math.PI);
        const tx = s.x - s.vx * s.len * s.life;
        const ty = s.y - s.vy * s.len * s.life;
        const g = ctx.createLinearGradient(s.x, s.y, tx, ty);
        g.addColorStop(0, rgbToCss(pal.star, 0.98 * a));
        g.addColorStop(0.28, rgbToCss(pal.ring, 0.62 * a));
        g.addColorStop(0.65, rgbToCss(pal.glow, 0.22 * a));
        g.addColorStop(1, rgbToCss(pal.glow, 0));
        ctx.strokeStyle = g;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        // subtle wide glow sheath
        ctx.strokeStyle = g;
        ctx.lineWidth = 7;
        ctx.globalAlpha = a * 0.26;
        ctx.stroke();
        ctx.globalAlpha = a * 0.95;
        const sp = this.glowWhite;
        const size = 30;
        ctx.drawImage(sp, s.x - size / 2 - 1.5, s.y - size / 2, size, size);
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }
    _drawAurora(ctx, w, h, pal, t) {
      const strength = pal.aurora;
      if (strength <= 0.02) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const ribbons = [
        { y: 0.17, amp: 0.045, f: 1.2, sp: 0.21, phase: 0.3, color: pal.auroraA, a: 0.2, thick: 0.2 },
        { y: 0.23, amp: 0.035, f: 1.7, sp: -0.17, phase: 1.7, color: pal.auroraB, a: 0.16, thick: 0.17 },
        { y: 0.13, amp: 0.05, f: 0.85, sp: 0.13, phase: 3.4, color: pal.auroraA, a: 0.12, thick: 0.14 },
      ];
      const step = Math.max(10, w / 90);
      for (const rb of ribbons) {
        for (let x = -step; x <= w + step; x += step) {
          const u = x / w;
          const yTop = (rb.y + rb.amp * Math.sin(u * Math.PI * 2 * rb.f + t * rb.sp + rb.phase) + rb.amp * 0.4 * Math.sin(u * Math.PI * 2 * rb.f * 2.3 - t * rb.sp * 1.4 + rb.phase)) * h;
          const curtain = rb.thick * h * (0.72 + 0.28 * Math.sin(u * 31 + t * 0.7 + rb.phase));
          const g = ctx.createLinearGradient(0, yTop, 0, yTop + curtain);
          const flick = 0.75 + 0.25 * Math.sin(u * 47 + t * 0.9 + rb.phase * 2);
          g.addColorStop(0, rgbToCss(rb.color, 0));
          g.addColorStop(0.18, rgbToCss(rb.color, rb.a * strength * flick));
          g.addColorStop(0.55, rgbToCss(rb.color, rb.a * 0.45 * strength * flick));
          g.addColorStop(1, rgbToCss(rb.color, 0));
          ctx.fillStyle = g;
          ctx.fillRect(x - step * 0.5, yTop, step * 1.04, curtain);
        }
      }
      ctx.restore();
    }
    _drawRings(ctx, w, h, pal, t) {
      const cx = w * 0.5;
      const cy = h * 0.43;
      const R = Math.min(w, h) * 0.47;
      if (R < 120) return;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = rgbToCss(pal.ring);
      ctx.lineWidth = 1;
      // outer ring with tick marks
      ctx.save();
      ctx.rotate(t * 0.018);
      ctx.globalAlpha = 0.16;
      ctx.beginPath();
      ctx.arc(0, 0, R, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 0.2;
      for (let i = 0; i < 72; i++) {
        const a = (i / 72) * Math.PI * 2;
        const long = i % 6 === 0;
        const r1 = R - (long ? 10 : 5);
        const r2 = R;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
        ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
        ctx.stroke();
      }
      ctx.restore();
      // dashed middle ring, counter-rotating
      ctx.save();
      ctx.rotate(-t * 0.03 + 0.6);
      ctx.globalAlpha = 0.13;
      ctx.setLineDash([2, 14]);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, R * 0.84, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      // inner arcs
      ctx.save();
      ctx.rotate(t * 0.045);
      ctx.globalAlpha = 0.12;
      ctx.beginPath();
      ctx.arc(0, 0, R * 0.68, 0.2, 1.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, R * 0.68, 1.9, 3.1);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, R * 0.5, -0.5, 0.7);
      ctx.stroke();
      // orbiting star markers
      for (let i = 0; i < 3; i++) {
        const a = t * 0.07 + (i * Math.PI * 2) / 3;
        const rr = i === 1 ? R * 0.84 : R;
        const px = Math.cos(a) * rr;
        const py = Math.sin(a) * rr;
        ctx.globalAlpha = 0.5;
        const sp = this.glowWarm;
        const size = i === 1 ? 20 : 26;
        ctx.drawImage(sp, px - size / 2, py - size / 2, size, size);
      }
      ctx.restore();
      ctx.restore();
    }
    _drawMountains(ctx, w, h, pal, t) {
      // soft mist behind ridges
      const mist = ctx.createLinearGradient(0, h * 0.6, 0, h);
      mist.addColorStop(0, rgbToCss(pal.skyBottom, 0));
      mist.addColorStop(0.7, rgbToCss(pal.skyBottom, 0.32));
      mist.addColorStop(1, rgbToCss(pal.skyBottom, 0.62));
      ctx.fillStyle = mist;
      ctx.fillRect(0, h * 0.6, w, h * 0.4);
      for (let r = 0; r < this.ridges.length; r++) {
        const ridge = this.ridges[r];
        const baseColor = mixRgb(mixRgb(pal.mountainFar, pal.mountainMid, ridge.mid), pal.mountainNear, ridge.near);
        ctx.save();
        ctx.globalAlpha = ridge.alpha;
        const g = ctx.createLinearGradient(0, h * (ridge.base - ridge.amp), 0, h);
        g.addColorStop(0, rgbToCss(mixRgb(baseColor, pal.glow, r === 0 ? 0.16 : 0.06)));
        g.addColorStop(0.35, rgbToCss(baseColor));
        g.addColorStop(1, rgbToCss(mixRgb(baseColor, pal.skyTop, 0.25)));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(-10, h + 10);
        const pts = ridge.heights;
        const n = pts.length - 1;
        for (let i = 0; i <= n; i++) {
          const x = (i / n) * (w + 20) - 10;
          const y = h * ridge.base - pts[i] * h * ridge.amp;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w + 10, h + 10);
        ctx.closePath();
        ctx.fill();
        // faint rim highlight along the crest
        ctx.globalAlpha = 0.22;
        ctx.strokeStyle = rgbToCss(mixRgb(pal.ring, pal.glow, 0.5));
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let i = 0; i <= n; i++) {
          const x = (i / n) * (w + 20) - 10;
          const y = h * ridge.base - pts[i] * h * ridge.amp;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
      }
      void t;
    }
    _ridgeY(ridgeIndex, xNorm, w, h) {
      const ridge = this.ridges[ridgeIndex];
      if (!ridge) return h * 0.96;
      const pts = ridge.heights;
      const n = pts.length - 1;
      const f = clamp(xNorm, 0, 1) * n;
      const i = Math.floor(f);
      const u = f - i;
      const a = pts[i];
      const b = pts[Math.min(n, i + 1)];
      const v = a + (b - a) * u;
      return h * ridge.base - v * h * ridge.amp;
    }
    _drawPavilion(ctx, w, h, pal, t) {
      const xNorm = w >= 900 ? 0.905 : 0.84;
      const px = w * xNorm;
      const py = this._ridgeY(2, xNorm, w, h) + 2;
      const bw = clamp(Math.min(w, h) * 0.056, 24, 58);
      const bh = bw * 0.95;
      const flick = 0.82 + 0.18 * Math.sin(t * 2.2);
      ctx.save();
      ctx.translate(px, py);
      const body = rgbToCss(mixRgb(pal.mountainNear, pal.skyTop, 0.28));
      const rim = rgbToCss(mixRgb(pal.ring, pal.glow, 0.5), 0.34);
      // warm paper-lantern glow inside the pavilion
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.5 * flick;
      const gs = bw * 2.6;
      ctx.drawImage(this.glowWarm, -gs / 2, -bh * 0.56 - gs / 2, gs, gs);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      // lower hall
      ctx.fillStyle = body;
      ctx.fillRect(-bw * 0.34, -bh * 0.4, bw * 0.68, bh * 0.4);
      // stone terrace
      ctx.fillRect(-bw * 0.44, -bh * 0.05, bw * 0.88, bh * 0.05);
      // glowing paper doors
      ctx.fillStyle = rgbToCss(mixRgb(pal.glow, pal.star, 0.55), 0.86 * flick);
      ctx.fillRect(-bw * 0.2, -bh * 0.3, bw * 0.14, bh * 0.2);
      ctx.fillRect(bw * 0.06, -bh * 0.3, bw * 0.14, bh * 0.2);
      // lower curved roof
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.moveTo(-bw * 0.7, -bh * 0.34);
      ctx.quadraticCurveTo(-bw * 0.42, -bh * 0.43, -bw * 0.28, -bh * 0.48);
      ctx.lineTo(bw * 0.28, -bh * 0.48);
      ctx.quadraticCurveTo(bw * 0.42, -bh * 0.43, bw * 0.7, -bh * 0.34);
      ctx.quadraticCurveTo(bw * 0.4, -bh * 0.54, 0, -bh * 0.72);
      ctx.quadraticCurveTo(-bw * 0.4, -bh * 0.54, -bw * 0.7, -bh * 0.34);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = rim;
      ctx.lineWidth = 1;
      ctx.stroke();
      // upper storey + curved roof
      ctx.fillStyle = body;
      ctx.fillRect(-bw * 0.22, -bh * 0.76, bw * 0.44, bh * 0.2);
      ctx.fillStyle = rgbToCss(mixRgb(pal.glow, pal.star, 0.5), 0.8 * flick);
      ctx.fillRect(-bw * 0.075, -bh * 0.72, bw * 0.15, bh * 0.1);
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.moveTo(-bw * 0.48, -bh * 0.74);
      ctx.quadraticCurveTo(-bw * 0.24, -bh * 0.83, 0, -bh * 0.98);
      ctx.quadraticCurveTo(bw * 0.24, -bh * 0.83, bw * 0.48, -bh * 0.74);
      ctx.quadraticCurveTo(bw * 0.22, -bh * 0.8, bw * 0.12, -bh * 0.82);
      ctx.lineTo(-bw * 0.12, -bh * 0.82);
      ctx.quadraticCurveTo(-bw * 0.22, -bh * 0.8, -bw * 0.48, -bh * 0.74);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = rim;
      ctx.stroke();
      // finial
      ctx.fillStyle = rim;
      ctx.beginPath();
      ctx.arc(0, -bh * 1.01, Math.max(1.4, bw * 0.035), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    _drawVillage(ctx, w, h, pal, t) {
      if (!this.lights.length) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const l of this.lights) {
        const x = l.x * w;
        const baseY = this._ridgeY(2, l.x, w, h);
        const y = baseY - 1.2;
        const tw = 0.55 + 0.45 * Math.sin(t * l.speed + l.phase);
        const size = l.size * 8;
        ctx.globalAlpha = l.alpha * tw;
        ctx.drawImage(l.hue ? this.glowWhite : this.glowWarm, x - size / 2, y - size / 2, size, size);
        ctx.globalAlpha = Math.min(1, l.alpha * tw * 1.4);
        ctx.fillStyle = l.hue ? rgbToCss(mixRgb(pal.star, pal.auroraA, 0.5), 0.9) : rgbToCss(mixRgb(pal.glow, pal.ring, 0.5), 0.95);
        ctx.beginPath();
        ctx.arc(x, y, Math.max(0.9, l.size * 0.38), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      this._drawPavilion(ctx, w, h, pal, t);
    }
    _drawMotes(ctx, w, h, pal, t, dt) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const m of this.motes) {
        m.y -= m.speed * dt;
        if (m.y < -0.05) {
          m.y = 1.05;
          m.x = this.rng.next();
        }
        const x = (m.x + Math.sin(t * 0.35 + m.phase) * m.sway) * w;
        const y = m.y * h;
        const tw = 0.55 + 0.45 * Math.sin(t * 1.1 + m.phase * 3);
        ctx.globalAlpha = m.alpha * tw;
        const size = m.size;
        ctx.drawImage(this.glowWarm, x - size / 2, y - size / 2, size, size);
      }
      ctx.restore();
      void pal;
    }
    render(dt, calm) {
      if (calm !== undefined) this.calm = !!calm;
      const rawStep = Math.min(dt || 0.016, 0.05);
      const step = this.calm ? rawStep * 0.08 : rawStep;
      this.time += step;
      this.resize(false);
      this._update(this.calm ? rawStep : step);
      const ctx = this.ctx;
      const w = this.w;
      const h = this.h;
      const pal = this.cur;
      const t = this.time;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      this._drawBackground(ctx, w, h, pal, t);
      this._drawGalaxyDust(ctx, w, h, pal, t);
      this._drawStars(ctx, w, h, pal, t);
      this._drawConstellations(ctx, w, h, pal, t);
      this._drawCelestial(ctx, w, h, pal, t);
      this._drawAurora(ctx, w, h, pal, t);
      this._drawShooting(ctx, pal);
      this._drawRings(ctx, w, h, pal, t);
      this._drawClouds(ctx, w, h, pal, step);
      this._drawMotes(ctx, w, h, pal, t, step);
      this._drawLanterns(ctx, w, h, pal, t, step);
      this._drawMountains(ctx, w, h, pal, t);
      this._drawVillage(ctx, w, h, pal, t);
    }
  }

  Garak.SkyPainter = SkyPainter;
})(typeof window !== 'undefined' ? window : globalThis);
