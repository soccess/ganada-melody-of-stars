// 가락 엔진 — pointer drag helper (mouse, touch, pen) with tap detection.
(function (root) {
  'use strict';
  const Garak = (root.Garak = root.Garak || {});

  class DragHelper {
    constructor(options) {
      const o = options || {};
      this.onStart = o.onStart || null; // (ev, pt)
      this.onMove = o.onMove || null; // (ev, pt)
      this.onEnd = o.onEnd || null; // (ev, pt, {cancelled})
      this.onTap = o.onTap || null; // (ev)
      this.threshold = o.threshold || 6;
      this.active = false;
      this.dragging = false;
      this._el = null;
      this._pid = null;
      this._sx = 0;
      this._sy = 0;
      this._down = this._down.bind(this);
      this._move = this._move.bind(this);
      this._up = this._up.bind(this);
      this._cancel = this._cancel.bind(this);
    }
    attach(el) {
      this._el = el;
      el.addEventListener('pointerdown', this._down);
      return this;
    }
    detach() {
      if (this._el) this._el.removeEventListener('pointerdown', this._down);
      this._cleanup();
    }
    _down(ev) {
      if (ev.pointerType === 'mouse' && ev.button !== 0) return;
      if (this.active) return;
      this.active = true;
      this.dragging = false;
      this._pid = ev.pointerId;
      this._sx = ev.clientX;
      this._sy = ev.clientY;
      root.addEventListener('pointermove', this._move, { passive: false });
      root.addEventListener('pointerup', this._up);
      root.addEventListener('pointercancel', this._cancel);
      if (this._el && this._el.setPointerCapture) {
        try {
          this._el.setPointerCapture(ev.pointerId);
        } catch (err) {
          /* ignore */
        }
      }
    }
    _move(ev) {
      if (!this.active || ev.pointerId !== this._pid) return;
      const dx = ev.clientX - this._sx;
      const dy = ev.clientY - this._sy;
      if (!this.dragging && Math.sqrt(dx * dx + dy * dy) > this.threshold) {
        this.dragging = true;
        if (this.onStart) this.onStart(ev, { x: this._sx, y: this._sy });
      }
      if (this.dragging) {
        if (ev.cancelable) ev.preventDefault();
        if (this.onMove) this.onMove(ev, { x: ev.clientX, y: ev.clientY, dx, dy });
      }
    }
    _up(ev) {
      if (!this.active || ev.pointerId !== this._pid) return;
      const wasDragging = this.dragging;
      const pt = { x: ev.clientX, y: ev.clientY };
      this._cleanup();
      if (wasDragging) {
        if (this.onEnd) this.onEnd(ev, pt, { cancelled: false });
      } else if (this.onTap) {
        this.onTap(ev);
      }
    }
    _cancel(ev) {
      if (!this.active || ev.pointerId !== this._pid) return;
      const wasDragging = this.dragging;
      const pt = { x: ev.clientX, y: ev.clientY };
      this._cleanup();
      if (wasDragging && this.onEnd) this.onEnd(ev, pt, { cancelled: true });
    }
    _cleanup() {
      root.removeEventListener('pointermove', this._move, { passive: false });
      root.removeEventListener('pointerup', this._up);
      root.removeEventListener('pointercancel', this._cancel);
      if (this._el && this._el.releasePointerCapture && this._pid !== null) {
        try {
          this._el.releasePointerCapture(this._pid);
        } catch (err) {
          /* ignore */
        }
      }
      this.active = false;
      this.dragging = false;
      this._pid = null;
    }
  }

  Garak.DragHelper = DragHelper;
})(typeof window !== 'undefined' ? window : globalThis);
