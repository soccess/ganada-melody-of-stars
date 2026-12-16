// 가락 엔진 — i18n: dotted keys, {variable} interpolation, locale switching, DOM apply.
(function (root) {
  'use strict';
  const Garak = (root.Garak = root.Garak || {});
  const Emitter = Garak.core.Emitter;

  function lookup(table, key) {
    if (!table) return undefined;
    if (Object.prototype.hasOwnProperty.call(table, key)) return table[key];
    const parts = String(key).split('.');
    let cur = table;
    for (const part of parts) {
      if (cur == null || typeof cur !== 'object') return undefined;
      cur = cur[part];
    }
    return cur;
  }

  class I18n extends Emitter {
    constructor(options) {
      const opts = options || {};
      super();
      this.locales = opts.locales || {};
      this.fallback = opts.fallback || 'en';
      this.defaultLocale = opts.default || this.fallback;
      this._locale = opts.locale || this.fallback;
      this.supported = Object.keys(this.locales);
    }
    get locale() {
      return this._locale;
    }
    has(locale) {
      return !!this.locales[locale];
    }
    t(key, vars) {
      let value = lookup(this.locales[this._locale], key);
      if (value === undefined) value = lookup(this.locales[this.fallback], key);
      if (value === undefined) return String(key);
      if (typeof value === 'string' && vars) {
        value = value.replace(/\{(\w+)\}/g, (m, name) =>
          Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : m
        );
      }
      return value;
    }
    setLocale(locale) {
      if (!this.locales[locale] || locale === this._locale) return false;
      this._locale = locale;
      root.Garak._locale = locale;
      if (root.document) {
        root.document.documentElement.lang = locale;
        root.document.title = this.t('meta.title');
      }
      this.emit('change', locale);
      return true;
    }
    apply(rootEl) {
      const scope = rootEl || root.document;
      if (!scope || !scope.querySelectorAll) return;
      scope.querySelectorAll('[data-i18n]').forEach((el) => {
        const key = el.getAttribute('data-i18n');
        const val = this.t(key);
        if (typeof val === 'string') el.textContent = val;
      });
      scope.querySelectorAll('[data-i18n-aria]').forEach((el) => {
        el.setAttribute('aria-label', this.t(el.getAttribute('data-i18n-aria')));
      });
      scope.querySelectorAll('[data-i18n-title]').forEach((el) => {
        el.setAttribute('title', this.t(el.getAttribute('data-i18n-title')));
      });
      scope.querySelectorAll('[data-i18n-html]').forEach((el) => {
        el.innerHTML = this.t(el.getAttribute('data-i18n-html'));
      });
    }
  }

  Garak.I18n = I18n;
})(typeof window !== 'undefined' ? window : globalThis);
