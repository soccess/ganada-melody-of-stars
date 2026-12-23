// 가락 엔진 — DOM helpers: selectors, element builder, floating text, ripples.
(function (root) {
  'use strict';
  const Garak = (root.Garak = root.Garak || {});

  const $ = (sel, el) => (el || document).querySelector(sel);
  const $$ = (sel, el) => Array.from((el || document).querySelectorAll(sel));

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // h('button', { class: 'x', onclick: fn, dataset: { id: 1 } }, 'hello', childNode)
  function h(tag, attrs, ...children) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const key of Object.keys(attrs)) {
        const val = attrs[key];
        if (val == null || val === false) continue;
        if (key === 'class' || key === 'className') el.className = val;
        else if (key === 'text') el.textContent = val;
        else if (key === 'html') el.innerHTML = val;
        else if (key === 'dataset') {
          for (const d of Object.keys(val)) el.dataset[d] = val[d];
        } else if (key === 'style' && typeof val === 'object') {
          for (const s of Object.keys(val)) el.style.setProperty(s, val[s]);
        } else if (key.startsWith('on') && typeof val === 'function') {
          el.addEventListener(key.slice(2).toLowerCase(), val);
        } else if (val === true) el.setAttribute(key, '');
        else el.setAttribute(key, val);
      }
    }
    const append = (child) => {
      if (child == null || child === false) return;
      if (Array.isArray(child)) {
        child.forEach(append);
      } else if (child instanceof Node) {
        el.appendChild(child);
      } else {
        el.appendChild(document.createTextNode(String(child)));
      }
    };
    children.forEach(append);
    return el;
  }

  function on(el, type, fn, opts) {
    if (!el) return () => {};
    el.addEventListener(type, fn, opts);
    return () => el.removeEventListener(type, fn, opts);
  }

  function delegate(rootEl, type, selector, fn) {
    return on(rootEl, type, (ev) => {
      const target = ev.target instanceof Element ? ev.target.closest(selector) : null;
      if (target && rootEl.contains(target)) fn(ev, target);
    });
  }

  function show(el, visible, display) {
    if (!el) return;
    el.hidden = !visible;
    if (display) el.style.display = visible ? display : 'none';
  }

  function formatNumber(n) {
    if (root.Garak && root.Garak._locale) {
      try {
        return Math.round(n).toLocaleString(root.Garak._locale);
      } catch (e) {
        /* fall through */
      }
    }
    return Math.round(n).toLocaleString('en-US');
  }

  // Floating combat-style text anchored to viewport coordinates.
  function floatAt(layer, x, y, text, cls, life) {
    if (!layer) return null;
    const el = document.createElement('div');
    el.className = 'floater ' + (cls || '');
    el.textContent = text;
    el.style.left = Math.round(x) + 'px';
    el.style.top = Math.round(y) + 'px';
    layer.appendChild(el);
    const ttl = life || 1250;
    root.setTimeout(() => {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, ttl);
    return el;
  }

  function ripple(btn, ev) {
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const el = document.createElement('span');
    el.className = 'ripple';
    const size = Math.max(rect.width, rect.height) * 1.6;
    const px = ev && ev.clientX ? ev.clientX - rect.left : rect.width / 2;
    const py = ev && ev.clientY ? ev.clientY - rect.top : rect.height / 2;
    el.style.width = el.style.height = size + 'px';
    el.style.left = px - size / 2 + 'px';
    el.style.top = py - size / 2 + 'px';
    btn.appendChild(el);
    root.setTimeout(() => {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 650);
  }

  function restartAnim(el, cls) {
    if (!el) return;
    el.classList.remove(cls);
    // reading offsetWidth restarts CSS animations
    void el.offsetWidth;
    el.classList.add(cls);
  }

  function pointInRect(rect, x, y, pad) {
    const p = pad || 0;
    return x >= rect.left - p && x <= rect.right + p && y >= rect.top - p && y <= rect.bottom + p;
  }

  // Preload-free inline SVG icon helper (stroke icons drawn in currentColor).
  const ICONS = {
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.2"/><rect x="14" y="5" width="4" height="14" rx="1.2"/></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>',
    star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.7 6 6.5.7-4.9 4.4 1.4 6.4L12 16.8 6.3 20.1l1.4-6.4L2.8 9.3l6.5-.7z"/></svg>',
    starOutline: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" d="M12 3.2l2.5 5.5 6 .6-4.5 4 1.3 5.9L12 16.2 6.7 19.2l1.3-5.9-4.5-4 6-.6z"/></svg>',
    spark: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.8l1.9 7.1 7.3 3.1-7.3 3.1L12 22.2l-1.9-7.1L2.8 12l7.3-3.1z"/></svg>',
    book: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" d="M4 5.5c2.8-.8 5.4-.5 8 1v13c-2.6-1.5-5.2-1.8-8-1zM20 5.5c-2.8-.8-5.4-.5-8 1v13c2.6-1.5 5.2-1.8 8-1z"/></svg>',
    moon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.2A8.2 8.2 0 019.8 4 8.4 8.4 0 1020 14.2z"/></svg>',
    sun: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8"/></svg>',
    infinity: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M7.2 8.2c-2.3 0-4 1.7-4 3.8s1.7 3.8 4 3.8c3.4 0 6.2-7.6 9.6-7.6 2.3 0 4 1.7 4 3.8s-1.7 3.8-4 3.8c-3.4 0-6.2-7.6-9.6-7.6z"/></svg>',
    heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.4S3.6 15.3 3.6 9.2A4.6 4.6 0 0112 6.6a4.6 4.6 0 018.4 2.6c0 6.1-8.4 11.2-8.4 11.2z"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M5 12h14M13 6l6 6-6 6"/></svg>',
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M19 12H5M11 6l-6 6 6 6"/></svg>',
    soundOn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5l4.5 4v-13l-4.5 4z"/><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" d="M15.5 9a4.3 4.3 0 010 6M18 6.6a7.8 7.8 0 010 10.8"/></svg>',
    soundOff: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5l4.5 4v-13l-4.5 4z"/><path fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" d="M16 9.5l5 5M21 9.5l-5 5"/></svg>',
    lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" d="M7 10.5V8a5 5 0 0110 0v2.5"/><rect x="5" y="10.5" width="14" height="9.5" rx="2.4"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg>',
    hint: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M9.2 9.3a2.9 2.9 0 115.2 1.7c-.8.7-1.9 1.2-1.9 2.6"/><circle cx="12.4" cy="17" r="1.15"/></svg>',
    replay: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5l4.5 4v-13l-4.5 4z"/><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" d="M15.5 9a4.3 4.3 0 010 6M18 6.6a7.8 7.8 0 010 10.8"/></svg>',
    a11y: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="4.6" r="2"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M4.5 8.8c2.5.8 5 1.2 7.5 1.2s5-.4 7.5-1.2M12 10v4.4M12 14.4l-3 6.2M12 14.4l3 6.2"/></svg>',
    ear: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" d="M7 9.2a5 5 0 019.8-1.3c.4 2.7-.8 4-2.3 5.3-1.5 1.3-2.3 2.5-2.3 4.2a3.2 3.2 0 01-6.4 0M9.8 9.4a2.3 2.3 0 014.4.6c.1 1.1-.5 1.7-1.2 2.3"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.5l5 5 10-11"/></svg>',
    quill: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M20.2 3.8c-5.2.4-9.6 2.7-12.4 6.2-1.6 2-2.6 4.4-3.1 7.3 2.9-.5 5.3-1.5 7.3-3.1 3.5-2.8 5.8-7.2 8.2-10.4zM4.6 19.4c2.6-3.6 5.4-6.5 8.8-9.2M13.4 10.2l2.6 2.6"/></svg>',
    teacher: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.8" y="4" width="18.4" height="12.4" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.8"/><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" d="M6.4 8.2h6.2M6.4 11.4h3.8M15.4 8.4l2.6 2.4-2.6 2.4M12 16.4v3.2M8.4 19.6h7.2"/></svg>',
    undo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M4.5 5v5.5H10M5 10.3A8 8 0 1112 20"/></svg>',
    shuffle: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" d="M3 7h4l10 10h4M17 7h4M3 17h4l3-3M14 10l3-3M19 5l2 2-2 2M19 15l2 2-2 2"/></svg>',
    tiles: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="4.5" width="7" height="6.5" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="13.5" y="4.5" width="7" height="6.5" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="3.5" y="13.5" width="7" height="6.5" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="13.5" y="13.5" width="7" height="6.5" rx="1.6" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.8"/></svg>',
  };

  Garak.dom = {
    $,
    $$,
    esc,
    h,
    on,
    delegate,
    show,
    formatNumber,
    floatAt,
    ripple,
    restartAnim,
    pointInRect,
    ICONS,
  };
})(typeof window !== 'undefined' ? window : globalThis);
