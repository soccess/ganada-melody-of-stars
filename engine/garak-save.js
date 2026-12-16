// 가락 엔진 — tiny persistent store with in-memory fallback (private mode safe).
(function (root) {
  'use strict';
  const Garak = (root.Garak = root.Garak || {});

  class Store {
    constructor(key) {
      this.key = key || 'garak.save';
      this.memory = null;
      this.available = true;
    }
    load() {
      try {
        const raw = root.localStorage ? root.localStorage.getItem(this.key) : null;
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') return parsed;
        }
      } catch (err) {
        this.available = false;
      }
      return this.memory;
    }
    save(obj) {
      this.memory = obj;
      try {
        if (root.localStorage) {
          root.localStorage.setItem(this.key, JSON.stringify(obj));
          this.available = true;
          return true;
        }
      } catch (err) {
        this.available = false;
      }
      return false;
    }
    clear() {
      this.memory = null;
      try {
        if (root.localStorage) root.localStorage.removeItem(this.key);
      } catch (err) {
        /* ignore */
      }
    }
  }

  Garak.Store = Store;
})(typeof window !== 'undefined' ? window : globalThis);
