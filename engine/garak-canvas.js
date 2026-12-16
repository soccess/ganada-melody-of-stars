// 가락 엔진 — canvas stage + particle field (sparks, rings, shards, glowing dust).
(function (root) {
  'use strict';
  const Garak = (root.Garak = root.Garak || {});
  const { hexToRgb, rgbToCss, clamp } = Garak.core;

  class Stage {
    constructor(canvas, options) {
      const opts = options || {};
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.maxDpr = opts.maxDpr || 2;
      this.w = 1;
      this.h = 1;
      this.dpr = 1;
      this._cw = 0;
      this._ch = 0;
      this.resize();
    }
    resize() {
      const rect = this.canvas.getBoundingClientRect();
      const cw = Math.max(1, Math.round(rect.width || root.innerWidth || 1));
      const ch = Math.max(1, Math.round(rect.height || root.innerHeight || 1));
      const dpr = Math.min(this.maxDpr, root.devicePixelRatio || 1);
      if (cw === this._cw && ch === this._ch && dpr === this.dpr) return false;
      this._cw = cw;
      this._ch = ch;
      this.dpr = dpr;
      this.w = cw;
      this.h = ch;
      this.canvas.width = Math.round(cw * dpr);
      this.canvas.height = Math.round(ch * dpr);
      return true;
    }
    begin() {
      this.resize();
      const ctx = this.ctx;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, this.w, this.h);
      return ctx;
    }
    toLocal(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      return { x: clientX - rect.left, y: clientY - rect.top };
    }
  }

  const SPRITE_SIZE = 64;

  class ParticleField {
    constructor(cap) {
      this.cap = cap || 520;
      this.particles = [];
      this._sprites = new Map();
      this.rng = new Garak.core.Rng(20261217);
    }
    clear() {
      this.particles.length = 0;
    }
    _sprite(color) {
      const key = Array.isArray(color) ? color.join(',') : String(color);
      let sp = this._sprites.get(key);
      if (sp) return sp;
      const rgb = hexToRgb(color);
      const c = document.createElement('canvas');
      c.width = c.height = SPRITE_SIZE;
      const g = c.getContext('2d');
      const grad = g.createRadialGradient(SPRITE_SIZE / 2, SPRITE_SIZE / 2, 0, SPRITE_SIZE / 2, SPRITE_SIZE / 2, SPRITE_SIZE / 2);
      grad.addColorStop(0, rgbToCss(rgb, 1));
      grad.addColorStop(0.25, rgbToCss(rgb, 0.75));
      grad.addColorStop(0.55, rgbToCss(rgb, 0.22));
      grad.addColorStop(1, rgbToCss(rgb, 0));
      g.fillStyle = grad;
      g.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
      this._sprites.set(key, c);
      return c;
    }
    spawn(p) {
      if (this.particles.length >= this.cap) this.particles.shift();
      p.age = 0;
      p.rot = p.rot || 0;
      p.vr = p.vr || 0;
      p.grav = p.grav || 0;
      p.drag = p.drag === undefined ? 1 : p.drag;
      p.sway = p.sway || 0;
      p.alpha = p.alpha === undefined ? 1 : p.alpha;
      p.shape = p.shape || 'spark';
      this.particles.push(p);
      return p;
    }
    burst(x, y, options) {
      const o = options || {};
      const colors = o.colors || [o.color || '#ffd27a'];
      const count = o.count || 16;
      const rng = this.rng;
      const minS = (o.speed && o.speed[0]) || 120;
      const maxS = (o.speed && o.speed[1]) || 420;
      const minL = (o.life && o.life[0]) || 0.45;
      const maxL = (o.life && o.life[1]) || 1.0;
      const minZ = (o.size && o.size[0]) || 2;
      const maxZ = (o.size && o.size[1]) || 4;
      const dir = o.dir === undefined ? 0 : o.dir;
      const spread = o.spread === undefined ? Math.PI * 2 : o.spread;
      for (let i = 0; i < count; i++) {
        const ang = dir + (rng.next() - 0.5) * spread;
        const sp = minS + rng.next() * (maxS - minS);
        this.spawn({
          shape: o.shape || 'spark',
          x,
          y,
          vx: Math.cos(ang) * sp,
          vy: Math.sin(ang) * sp + (o.lift || 0),
          life: minL + rng.next() * (maxL - minL),
          size: minZ + rng.next() * (maxZ - minZ),
          color: colors[Math.floor(rng.next() * colors.length)],
          grav: o.grav === undefined ? 260 : o.grav,
          drag: o.drag === undefined ? 0.985 : o.drag,
          rot: rng.next() * Math.PI * 2,
          vr: (rng.next() - 0.5) * 9,
        });
      }
    }
    ring(x, y, options) {
      const o = options || {};
      this.spawn({
        shape: 'ring',
        x,
        y,
        vx: 0,
        vy: 0,
        life: o.life || 0.6,
        size: o.size || 90,
        color: o.color || '#ffd27a',
        lineWidth: o.width || 3,
        alpha: o.alpha === undefined ? 0.9 : o.alpha,
      });
    }
    glow(x, y, options) {
      const o = options || {};
      this.spawn({
        shape: 'dot',
        x,
        y,
        vx: o.vx || 0,
        vy: o.vy || 0,
        life: o.life || 0.8,
        size: o.size || 20,
        color: o.color || '#ffd27a',
        grav: o.grav || 0,
        drag: o.drag === undefined ? 0.99 : o.drag,
        alpha: o.alpha === undefined ? 0.8 : o.alpha,
        sway: o.sway || 0,
      });
    }
    update(dt) {
      const list = this.particles;
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.age += dt;
        if (p.age >= p.life) {
          list.splice(i, 1);
          continue;
        }
        p.vy += p.grav * dt;
        p.vx *= Math.pow(p.drag, dt * 60);
        p.vy *= Math.pow(p.drag, dt * 60);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        if (p.sway) p.x += Math.sin(p.age * 2.4 + p.rot) * p.sway * dt;
      }
    }
    render(ctx) {
      const list = this.particles;
      if (!list.length) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const p of list) {
        const k = p.age / p.life;
        const fade = p.shape === 'ring' ? (1 - k) * (1 - k) : Math.pow(1 - k, 1.4);
        const alpha = clamp(fade * p.alpha, 0, 1);
        if (alpha <= 0.005) continue;
        if (p.shape === 'spark') {
          const tailX = p.x - p.vx * 0.045;
          const tailY = p.y - p.vy * 0.045;
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = rgbToCss(hexToRgb(p.color));
          ctx.lineWidth = Math.max(0.8, p.size * 0.55);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(tailX, tailY);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
          const sp = this._sprite(p.color);
          const s = p.size * 7;
          ctx.globalAlpha = alpha * 0.85;
          ctx.drawImage(sp, p.x - s / 2, p.y - s / 2, s, s);
        } else if (p.shape === 'dot') {
          const sp = this._sprite(p.color);
          const s = p.size * (0.6 + 0.4 * (1 - k));
          ctx.globalAlpha = alpha;
          ctx.drawImage(sp, p.x - s / 2, p.y - s / 2, s, s);
        } else if (p.shape === 'ring') {
          const r = Math.max(1, p.size * (0.15 + 0.85 * (1 - Math.pow(1 - k, 2.2))));
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = rgbToCss(hexToRgb(p.color));
          ctx.lineWidth = p.lineWidth * (1 - k * 0.6);
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
          ctx.stroke();
        } else if (p.shape === 'shard') {
          ctx.globalAlpha = alpha;
          ctx.fillStyle = rgbToCss(hexToRgb(p.color));
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          const s = p.size;
          ctx.fillRect(-s, -s * 0.45, s * 2, s * 0.9);
          ctx.restore();
        }
      }
      ctx.restore();
    }
  }

  Garak.Stage = Stage;
  Garak.ParticleField = ParticleField;
})(typeof window !== 'undefined' ? window : globalThis);
