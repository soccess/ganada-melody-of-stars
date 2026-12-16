// 가락 엔진 — Game-Anything bridge: exposes the documented window.__GA__ (v1) contract
// on top of a pure rules definition, without the harness flow panel.
// Contract: harness/core/schemas/game-api.md (HKUDS/Game-Anything, MIT).
(function (root) {
  'use strict';
  const Garak = (root.Garak = root.Garak || {});
  const { clamp, Rng } = Garak.core;
  const clone = (x) => JSON.parse(JSON.stringify(x));

  function createBridge(def, options) {
    const opts = options || {};
    const listeners = new Set();
    let S = null;
    let seed = 1;
    let task = null;
    let spec = null;
    let actionLog = [];

    function emit(evt) {
      for (const fn of Array.from(listeners)) {
        try {
          fn(evt);
        } catch (err) {
          if (root.console) console.error('[Garak.bridge]', err);
        }
      }
    }

    function rand() {
      S._rng = (S._rng + 0x6d2b79f5) >>> 0;
      let t = S._rng;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    function makeTools() {
      return {
        rand,
        int: (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1)),
        pick: (arr) => arr[Math.floor(rand() * arr.length)],
        chance: (p) => rand() < p,
        log: (text, kind) => {
          if (!Array.isArray(S.log)) S.log = [];
          S.log.push({ t: S.turn, text, kind: kind || 'info' });
          if (S.log.length > 60) S.log.shift();
        },
      };
    }

    function state() {
      return S ? clone(S) : null;
    }
    function status() {
      if (!S) return 'playing';
      return def.status ? def.status(S) : S.dead ? 'lost' : S.finished ? 'won' : 'playing';
    }
    function legalActions() {
      if (!S) return [];
      return def.actions ? clone(def.actions(S)) : [];
    }
    function findAction(action) {
      if (action == null) return null;
      const id = typeof action === 'string' ? action : action.id;
      const list = def.actions ? def.actions(S) : [];
      for (const a of list) if (a.id === id) return a;
      return null;
    }
    function progress() {
      if (!S || !def.progress) return 0;
      return clamp(Number(def.progress(S)) || 0, 0, 1);
    }
    function phase() {
      return S && S.phase ? S.phase : 'place';
    }
    function actionTags(action) {
      if (!S || !def.tags) return [];
      const act = findAction(action) || (action && typeof action === 'object' ? action : null);
      if (!act) return [];
      return clone(def.tags(S, act) || []);
    }

    function reset(arg) {
      let desc;
      if (arg && typeof arg === 'object') desc = clone(arg);
      else desc = { seed: arg == null ? 1 : arg };
      seed = (Number(desc.seed) >>> 0) || 1;
      S = { _rng: seed, seed, turn: 0, log: [], events: [], _stepEvents: [] };
      def.init.call(S, seed, makeTools());
      task = null;
      spec = null;
      if (def.env && typeof def.env.task === 'function' && typeof def.env.setup === 'function') {
        const td = {
          seed,
          split: desc.split || 'train',
          difficulty: desc.difficulty == null ? 1 : desc.difficulty,
          scenario: desc.scenario == null ? 'mixed' : desc.scenario,
        };
        if (desc.act != null) td.act = desc.act;
        if (desc.wave != null) td.wave = desc.wave;
        if (desc.setId != null) td.setId = desc.setId;
        if (desc.level != null) td.level = desc.level;
        if (desc.anchorsCount != null) td.anchorsCount = desc.anchorsCount;
        if (desc.date != null) td.date = desc.date;
        const taskRng = new Rng((seed ^ 0x9e3779b9) >>> 0);
        task = def.env.task(td, taskRng);
        spec = task.spec;
        def.env.setup(S, task);
      }
      actionLog = [];
      S.turn = 0;
      emit({ type: 'reset', state: state(), spec: clone(spec), task: clone(task) });
      return state();
    }

    function step(action) {
      if (!S) return { ok: false, error: 'not-ready' };
      if (status() !== 'playing') return { ok: false, error: 'finished' };
      const act = findAction(action);
      if (!act) return { ok: false, error: 'illegal-action' };
      S.turn = (S.turn || 0) + 1;
      S.lastAction = act.id;
      S.events = [];
      def.apply(S, clone(act), makeTools());
      const events = Array.isArray(S.events) ? clone(S.events) : [];
      S._stepEvents = events;
      actionLog.push(act.id);
      const st = status();
      const result = { ok: true, id: act.id, events, status: st };
      emit({ type: 'step', action: clone(act), events, state: state(), status: st });
      return result;
    }

    function snapshot() {
      return { version: 1, seed, turn: S ? S.turn : 0, task: clone(task), spec: clone(spec), state: state(), actionLog: actionLog.slice() };
    }
    function restore(snap) {
      if (!snap || typeof snap !== 'object') return false;
      const raw = snap.state && typeof snap.state === 'object' ? snap.state : snap;
      S = clone(raw);
      if (S._rng == null) S._rng = 1;
      if (S.turn == null) S.turn = 0;
      seed = snap.seed != null ? snap.seed : S.seed || 1;
      task = snap.task ? clone(snap.task) : null;
      spec = snap.spec ? clone(snap.spec) : null;
      actionLog = Array.isArray(snap.actionLog) ? snap.actionLog.slice() : [];
      emit({ type: 'restore', state: state(), spec: clone(spec) });
      return true;
    }

    const api = {
      version: 1,
      reset,
      state,
      status,
      legalActions,
      step,
      progress,
      snapshot,
      restore,
      actionTags,
      phase,
      // extras used by the view
      spec: () => clone(spec),
      task: () => clone(task),
      actionLog: () => actionLog.slice(),
      on(fn) {
        listeners.add(fn);
        return () => listeners.delete(fn);
      },
      emit,
    };
    return api;
  }

  Garak.createBridge = createBridge;
  Garak.GA_VERSION = 1;
})(typeof window !== 'undefined' ? window : globalThis);
