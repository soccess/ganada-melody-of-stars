// 별길 따라쓰기 — view / controller for star-path jamo tracing.
// Draws only from TRACE_RULES state; pointer, pen and touch input go through the same
// bridge (window.__GA_TRACE__) as the on-screen demo button.
(function (root) {
  'use strict';
  const Garak = root.Garak;
  const J = root.JAMO_STROKES;
  const R = root.TRACE_RULES;
  const { $, $$, esc, ICONS, on } = Garak.dom;
  if (!Garak || !J || !R) throw new Error('Garak, JAMO_STROKES and TRACE_RULES must load before trace.js');

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const TAU = Math.PI * 2;

  function createTraceView(host) {
    const t = host.t;
    const bridge = root.createTraceBridge(R);
    const courseList = J.COURSES;
    const totalMax = J.total * 3;

    // DOM
    const sec = $('#screen-trace');
    const canvas = $('#trace-canvas');
    const c2d = canvas ? canvas.getContext('2d') : null;
    const el = {
      courseTitle: $('#trace-course-title'),
      totalStars: $('#trace-total-stars'),
      totalMax: $('#trace-total-max'),
      localeLabel: $('#btn-trace-locale-label'),
      sound: $('#btn-trace-sound'),
      tabs: $('#trace-course-tabs'),
      letters: $('#trace-letters'),
      courseProgress: $('#trace-course-progress'),
      glyph: $('#trace-glyph'),
      glyphName: $('#trace-glyph-name'),
      progressChip: $('#trace-progress-chip'),
      streak: $('#trace-streak'),
      coach: $('#trace-coach'),
      done: $('#trace-done'),
      live: $('#trace-live'),
      steps: $('#trace-steps'),
      tip: $('#trace-tip'),
      guideSwitch: $('#btn-trace-guide'),
      repeatChip: $('#trace-repeat-chip'),
      repeatSwitch: $('#btn-trace-repeat'),
      repeatCount: $('#trace-repeat-count'),
      celebrate: $('#trace-celebrate'),
      kbd: $('#trace-kbd-hint'),
    };

    const st = {
      active: false,
      t: 0,
      courseId: 'vowel-first',
      ch: 'ㅏ',
      S: null,
      seed: 1,
      pointerId: null,
      pointerType: 'mouse',
      ink: [],
      hover: null,
      demo: null,
      nudgeFx: 0,
      hintFx: 0,
      burstFx: [],
      touchFx: [],
      sweepFx: [],
      demoTrail: [],
      sparks: [],
      motes: [],
      celebrateAt: 0,
      celebrateCourse: null,
      celebrateOpen: false,
      streak: 0,
      lastResult: null,
      coach: { text: '', tone: '', until: 0, key: '' },
      keyboard: false,
      courseLast: {},
      guide: true,
      m: { s: 3, ox: 0, oy: 0, w: 300, h: 300, dpr: 1, size: 300, cx: 150, cy: 150, compact: false },
      bgStars: [],
      lastSpark: null,
      lastDragSound: null,
      lastWriteSound: null,
      lastOffSoundMs: 0,
      midPlayedStroke: -1,
      demoSparkT: 0,
      winSparkT: 0,
      entered: false,
      pendingCelebrateCourse: null,
    };

    function nowMs() {
      return typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now();
    }
    function nextSeed() {
      if (host && typeof host.freshSeed === 'function') return host.freshSeed();
      return ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0) || 1;
    }

    // Seeded decorative star field for the stage chart (LCG, deterministic).
    (function seedStars() {
      let s = 20261217 >>> 0;
      const next = () => {
        s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
        return s / 4294967296;
      };
      for (let i = 0; i < 92; i++) {
        st.bgStars.push({ x: next(), y: next(), r: 0.55 + next() * 1.55, p: next() * TAU, a: 0.16 + next() * 0.4 });
      }
      for (let i = 0; i < 22; i++) {
        st.motes.push({ x: next(), y: next(), r: 0.9 + next() * 1.8, speed: 0.012 + next() * 0.024, sway: 0.008 + next() * 0.018, p: next() * TAU, a: 0.14 + next() * 0.24, warm: next() < 0.65 });
      }
    })();

    // -------------------------------------------------------------------------
    // Save records
    // -------------------------------------------------------------------------
    function traceSave() {
      const sv = host.save;
      if (!sv.trace || typeof sv.trace !== 'object') sv.trace = { glyphs: {}, plays: 0, bestStreak: 0 };
      if (!sv.trace.glyphs || typeof sv.trace.glyphs !== 'object') sv.trace.glyphs = {};
      return sv.trace;
    }
    function recOf(ch) {
      const r = traceSave().glyphs[ch];
      return { stars: (r && Number(r.stars)) || 0, best: (r && Number(r.best)) || 0, bestAcc: (r && Number(r.bestAcc)) || 0, plays: (r && Number(r.plays)) || 0 };
    }
    function starsOf(ch) {
      return recOf(ch).stars;
    }
    function summary() {
      const g = traceSave().glyphs;
      let stars = 0;
      let done = 0;
      let mastered = 0;
      for (const ch of J.ORDER) {
        const r = g[ch];
        const s = r ? Number(r.stars) || 0 : 0;
        stars += s;
        if (s >= 1) done++;
        if (s >= 3) mastered++;
      }
      return { stars, max: totalMax, done, mastered, total: J.total };
    }
    function courseStats(course) {
      let stars = 0;
      let done = 0;
      for (const ch of course.chars) {
        const s = starsOf(ch);
        stars += s;
        if (s >= 1) done++;
      }
      return { stars, max: course.chars.length * 3, done, total: course.chars.length };
    }
    function courseComplete(course) {
      return course.chars.every((ch) => starsOf(ch) >= 1);
    }
    function courseLocked(courseId) {
      if (!host.lockCourses || !host.lockCourses()) return false;
      const idx = courseList.findIndex((c) => c.id === courseId);
      if (idx <= 0) return false;
      for (let i = 0; i < idx; i++) if (!courseComplete(courseList[i])) return true;
      return false;
    }
    function fallbackGlyph() {
      for (const c of courseList) {
        if (courseLocked(c.id)) continue;
        const next = c.chars.find((x) => starsOf(x) < 3);
        if (next) return next;
      }
      return courseList[0].chars[0];
    }
    function repeatTotalText(target) {
      return target === 0 ? '∞' : String(target);
    }
    function repeatLabel() {
      const target = host.repeatTarget();
      return target === 0 ? t('trace.repeatEndless') : t('trace.repeatTimes', { n: target });
    }

    // -------------------------------------------------------------------------
    // Small helpers
    // -------------------------------------------------------------------------
    function course() {
      return J.course(st.courseId);
    }
    function glyph() {
      return J.glyph(st.ch);
    }
    function locale() {
      return host.locale();
    }
    function labelOf(ch) {
      const info = root.HANGUL && root.HANGUL.lookup(ch);
      if (!info) return ch;
      if (locale() === 'ko') {
        if (info.group === 'vowel') return info.spoken || ch;
        return info.name || info.spoken || ch;
      }
      return info.roman || info.spoken || ch;
    }
    function letterAria(ch) {
      const s = starsOf(ch);
      return t('trace.letterAria', { ch, name: labelOf(ch), stars: s });
    }
    function iconSvg(name, cls) {
      return '<span class="t-svg ' + (cls || '') + '" aria-hidden="true">' + (ICONS[name] || '') + '</span>';
    }
    function starsRow(n, cls) {
      let out = '';
      for (let i = 0; i < 3; i++) out += '<i class="' + (cls || 'st') + (i < n ? ' on' : '') + '"></i>';
      return out;
    }
    function buzz(pattern) {
      try {
        if (navigator.vibrate) navigator.vibrate(pattern);
      } catch (err) {
        /* haptics are optional */
      }
    }
    function syncSoundBtn() {
      if (!el.sound) return;
      const muted = !!host.save.settings.muted;
      el.sound.innerHTML = muted ? ICONS.soundOff : ICONS.soundOn;
      el.sound.setAttribute('aria-label', t('aria.sound'));
      el.sound.setAttribute('title', t('aria.sound'));
    }

    // -------------------------------------------------------------------------
    // Coach line (aria-live polite)
    // -------------------------------------------------------------------------
    function setCoach(text, tone, holdMs, key) {
      const k = key || text;
      if (st.coach.key === k && st.coach.text === text) {
        if (holdMs) st.coach.until = st.t + holdMs / 1000;
        return;
      }
      st.coach = { text, tone: tone || '', until: holdMs ? st.t + holdMs / 1000 : 0, key: k };
      if (!el.coach) return;
      el.coach.textContent = text;
      el.coach.dataset.tone = tone || '';
      el.coach.classList.add('show');
    }
    function defaultCoachKey() {
      if (!st.S) return '';
      if (st.S.finished) return 'done';
      if (st.S.prog > 0.02 && !st.S.tracing) return 'resume';
      return 'start';
    }
    function defaultCoach() {
      if (st.S && st.S.finished) return t('trace.coach.doneCard');
      if (st.S && st.S.prog > 0.02) return t('trace.coach.resumeShort');
      return t('trace.coach.start');
    }
    function refreshCoach(force) {
      if (!el.coach) return;
      if (st.demo) {
        setCoach(t('trace.coach.demo'), 'info', 0, 'demo');
        return;
      }
      if (!force && st.coach.until && st.t < st.coach.until) return;
      const key = defaultCoachKey();
      const text = defaultCoach();
      if (st.coach.key !== 'default:' + key) {
        st.coach = { text, tone: st.S && st.S.finished ? 'good' : '', until: 0, key: 'default:' + key };
        el.coach.textContent = text;
        el.coach.dataset.tone = st.coach.tone;
      }
      el.coach.classList.add('show');
    }

    // -------------------------------------------------------------------------
    // Rendering: rail, side, stage overlays
    // -------------------------------------------------------------------------
    function renderTabs() {
      if (!el.tabs) return;
      el.tabs.innerHTML = courseList
        .map((c) => {
          const s = courseStats(c);
          const active = c.id === st.courseId;
          const complete = s.done === s.total;
          const locked = courseLocked(c.id);
          return (
            '<button type="button" role="tab" class="t-tab' +
            (active ? ' active' : '') +
            (complete ? ' complete' : '') +
            (locked ? ' locked' : '') +
            '" data-course="' +
            c.id +
            '" aria-selected="' +
            (active ? 'true' : 'false') +
            '"' +
            (locked ? ' disabled aria-disabled="true"' : '') +
            ' title="' +
            esc(locked ? t('trace.courseLocked') : t(c.i18n + '.name')) +
            '">' +
            '<span class="t-tab-glyph" aria-hidden="true">' +
            (locked ? '🔒' : esc(c.chars[0])) +
            '</span>' +
            '<span class="t-tab-text"><b>' +
            esc(t(c.i18n + '.short')) +
            '</b><small>' +
            (locked ? '🔒 ' + t('trace.lockedTab') : (complete ? '✓ ' : '★ ') + t('trace.tabStars', { stars: s.stars, max: s.max })) +
            '</small></span></button>'
          );
        })
        .join('');
    }

    function renderLetters() {
      if (!el.letters) return;
      const c = course();
      el.letters.innerHTML = c.chars
        .map((ch, i) => {
          const s = starsOf(ch);
          const active = ch === st.ch;
          return (
            '<button type="button" class="t-letter' +
            (active ? ' active' : '') +
            (s >= 1 ? ' done' : '') +
            '" data-ch="' +
            esc(ch) +
            '"' +
            (active ? ' aria-current="true"' : '') +
            ' aria-label="' +
            esc(letterAria(ch)) +
            '" title="' +
            esc(ch + ' · ' + labelOf(ch)) +
            '">' +
            '<span class="t-letter-glyph" aria-hidden="true">' +
            esc(ch) +
            '</span>' +
            '<span class="t-letter-stars" aria-hidden="true">' +
            starsRow(s, 'ls') +
            '</span>' +
            '<span class="t-letter-num" aria-hidden="true">' +
            (i + 1) +
            '</span></button>'
          );
        })
        .join('');
    }

    function renderHead() {
      const c = course();
      const g = glyph();
      const sum = summary();
      if (el.courseTitle) el.courseTitle.textContent = t(c.i18n + '.name');
      if (el.totalStars) el.totalStars.textContent = String(sum.stars);
      if (el.totalMax) el.totalMax.textContent = String(sum.max);
      if (el.localeLabel) el.localeLabel.textContent = locale() === 'ko' ? 'EN' : '한';
      const cs = courseStats(c);
      if (el.courseProgress) el.courseProgress.textContent = t('trace.courseProgress', { done: cs.done, total: cs.total, stars: cs.stars, max: cs.max });
      if (el.glyph) el.glyph.textContent = st.ch;
      if (el.glyphName) el.glyphName.textContent = labelOf(st.ch) + ' · ' + t('trace.strokeCount', { n: g.strokes.length });
    }

    function renderSteps() {
      if (!el.steps) return;
      const g = glyph();
      const S = st.S;
      const doneCount = S.finished ? g.strokes.length : S.completed.length;
      el.steps.innerHTML = g.strokes
        .map((s, i) => {
          const done = i < doneCount;
          const now = !S.finished && i === S.stroke;
          const kind = t('trace.strokeKind.' + s.kind);
          return (
            '<li class="t-step' +
            (done ? ' done' : '') +
            (now ? ' now' : '') +
            '"' +
            (now ? ' aria-current="step"' : '') +
            '><span class="t-step-num" aria-hidden="true">' +
            (done ? '✓' : i + 1) +
            '</span><span class="t-step-kind">' +
            esc(kind) +
            '</span></li>'
          );
        })
        .join('');
      if (el.tip) el.tip.textContent = t('trace.tip.' + g.id);
    }

    function renderProgressChip() {
      if (!el.progressChip) return;
      const S = st.S;
      const g = glyph();
      if (!S) return;
      if (S.finished) {
        el.progressChip.innerHTML = iconSvg('star') + '<span>' + esc(t('trace.completeChip')) + '</span>';
        el.progressChip.dataset.tone = 'done';
      } else {
        el.progressChip.innerHTML = '<span>' + esc(t('trace.progressChip', { n: S.stroke + 1, total: g.strokes.length })) + '</span>';
        el.progressChip.dataset.tone = '';
      }
      if (el.streak) {
        const show = st.streak >= 2;
        el.streak.hidden = !show;
        if (show) el.streak.innerHTML = iconSvg('spark') + '<span>' + esc(t('trace.streak', { n: st.streak })) + '</span>';
      }
      if (el.repeatChip) {
        const target = S.repeatTarget == null ? 1 : S.repeatTarget;
        const done = Number(S.repeatDone) || 0;
        if (target === 1) {
          el.repeatChip.hidden = true;
          el.repeatChip.innerHTML = '';
        } else {
          const n = S.finished ? Math.max(1, done) : done + 1;
          el.repeatChip.hidden = false;
          el.repeatChip.innerHTML = iconSvg('undo') + '<span>' + esc(t('trace.repeat.progress', { n, total: repeatTotalText(target) })) + '</span>';
        }
      }
    }

    function renderRepeatControls() {
      const s = host.save.settings;
      const rOn = s.traceRepeat === true;
      if (el.repeatSwitch) el.repeatSwitch.setAttribute('aria-checked', rOn ? 'true' : 'false');
      if (!el.repeatCount) return;
      const cur = Number(s.traceRepeatCount);
      const selected = [3, 5, 10, 0].indexOf(cur) >= 0 ? cur : 5;
      const items = [
        { value: 3, label: t('trace.repeatTimes', { n: 3 }) },
        { value: 5, label: t('trace.repeatTimes', { n: 5 }) },
        { value: 10, label: t('trace.repeatTimes', { n: 10 }) },
        { value: 0, label: t('trace.repeatEndless') },
      ];
      el.repeatCount.innerHTML = items
        .map(
          (it) =>
            '<button type="button" class="repeat-count-btn' +
            (it.value === selected ? ' selected' : '') +
            '" role="radio" aria-checked="' +
            (it.value === selected ? 'true' : 'false') +
            '" data-repeat-count="' +
            it.value +
            '">' +
            esc(it.label) +
            '</button>'
        )
        .join('');
    }

    function syncRestrictions() {
      const demoBtn = $('#btn-trace-demo');
      if (demoBtn) {
        const ok = !host.allowDemo || host.allowDemo();
        demoBtn.disabled = !ok;
        demoBtn.setAttribute('aria-disabled', ok ? 'false' : 'true');
      }
      const whisperBtn = $('#btn-trace-whisper');
      if (whisperBtn) {
        const ok = !host.allowWhisper || host.allowWhisper();
        whisperBtn.disabled = !ok;
        whisperBtn.setAttribute('aria-disabled', ok ? 'false' : 'true');
      }
    }

    function canvasAria() {
      const S = st.S;
      const g = glyph();
      if (!S) return '';
      if (S.finished) return t('trace.canvasAriaDone', { ch: st.ch, name: labelOf(st.ch), stars: S.stars });
      return t('trace.canvasAria', { ch: st.ch, name: labelOf(st.ch), step: S.stroke + 1, total: g.strokes.length, kind: t('trace.strokeKind.' + g.strokes[S.stroke].kind) });
    }
    function updateAria() {
      if (canvas) canvas.setAttribute('aria-label', canvasAria());
      if (el.guideSwitch) el.guideSwitch.setAttribute('aria-checked', st.guide ? 'true' : 'false');
    }

    function renderSideState() {
      const S = st.S;
      if (!S || !el.steps) return;
      const items = $$('.t-step', el.steps);
      const g = glyph();
      const doneCount = S.finished ? g.strokes.length : S.completed.length;
      items.forEach((li, i) => {
        const done = i < doneCount;
        const now = !S.finished && i === S.stroke;
        li.classList.toggle('done', done);
        li.classList.toggle('now', now);
        if (now) li.setAttribute('aria-current', 'step');
        else li.removeAttribute('aria-current');
        const num = li.querySelector('.t-step-num');
        if (num) num.textContent = done ? '✓' : String(i + 1);
      });
    }

    function renderAll(themeMaybe) {
      renderTabs();
      renderLetters();
      renderHead();
      renderSteps();
      renderProgressChip();
      renderRepeatControls();
      syncRestrictions();
      updateAria();
      syncSoundBtn();
      if (themeMaybe) host.syncAudio();
      const activeBtn = el.letters && el.letters.querySelector('.t-letter.active');
      if (activeBtn && activeBtn.scrollIntoView) {
        try {
          activeBtn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        } catch (err) {
          /* ignore */
        }
      }
    }

    // -------------------------------------------------------------------------
    // Done card
    // -------------------------------------------------------------------------
    function hideDone() {
      if (!el.done) return;
      el.done.hidden = true;
      el.done.classList.remove('show');
      el.done.innerHTML = '';
    }
    function renderDoneCard(r, improved) {
      if (!el.done) return;
      const title = t('trace.done.title', { ch: r.ch, name: labelOf(r.ch) });
      const S = st.S || {};
      const target = S.repeatTarget != null ? S.repeatTarget : r.repeatTarget != null ? r.repeatTarget : 1;
      const done = Number(S.repeatDone != null ? S.repeatDone : r.repeatDone) || 0;
      const repeatMode = target !== 1;
      const repeatLeft = repeatMode && (target === 0 || done < target);
      const totalTxt = repeatTotalText(target);
      const starsHtml = [0, 1, 2]
        .map((i) => '<span class="td-star' + (i < r.stars ? ' on' : '') + '" style="--i:' + i + '">' + ICONS.star + '</span>')
        .join('');
      const repeatChips = repeatMode
        ? '<span class="td-chip repeat">' + esc(t('trace.repeat.progress', { n: done, total: totalTxt })) + '</span>' +
          (repeatLeft ? '' : '<span class="td-chip gold">' + esc(t('trace.done.repeatComplete')) + '</span>')
        : '';
      const actions = repeatLeft
        ? '<button type="button" class="btn primary" data-done="repeat">' +
          iconSvg('undo') +
          '<span>' +
          esc(t('trace.done.repeatAgain', { n: done + 1, total: totalTxt })) +
          '</span></button>' +
          '<button type="button" class="btn ghost" data-done="next">' +
          '<span>' +
          esc(t('trace.next')) +
          '</span>' +
          iconSvg('arrow') +
          '</button>'
        : '<button type="button" class="btn ghost" data-done="again">' +
          iconSvg('undo') +
          '<span>' +
          esc(t('trace.again')) +
          '</span></button>' +
          '<button type="button" class="btn primary" data-done="next">' +
          '<span>' +
          esc(t('trace.next')) +
          '</span>' +
          iconSvg('arrow') +
          '</button>';
      el.done.innerHTML =
        '<div class="td-card">' +
        '<div class="td-stars" aria-hidden="true">' +
        starsHtml +
        '</div>' +
        '<p class="td-kicker">' +
        esc(t('trace.done.kicker')) +
        '</p>' +
        '<h3 class="td-title">' +
        esc(title) +
        '</h3>' +
        '<p class="td-msg">' +
        esc(t('trace.done.msg' + r.stars)) +
        '</p>' +
        '<div class="td-meta">' +
        '<span class="td-chip">' +
        esc(t('trace.done.accuracy', { n: Math.round(r.accuracy * 100) })) +
        '</span>' +
        '<span class="td-chip">' +
        esc(t('trace.done.points', { n: host.fmt(r.points) })) +
        '</span>' +
        repeatChips +
        (improved ? '<span class="td-chip gold">' + esc(t('trace.done.record')) + '</span>' : '') +
        (r.viaDemo ? '<span class="td-chip soft">' + esc(t('trace.done.scaffold')) + '</span>' : '') +
        '</div>' +
        '<div class="td-actions">' +
        actions +
        '</div>' +
        '</div>';
      el.done.hidden = false;
      el.done.classList.remove('show');
      void el.done.offsetWidth;
      el.done.classList.add('show');
      if (st.keyboard) {
        const b = el.done.querySelector(repeatLeft ? '[data-done="repeat"]' : '[data-done="next"]');
        if (b) {
          try {
            b.focus({ preventScroll: true });
          } catch (err) {
            /* ignore */
          }
        }
      }
    }

    // -------------------------------------------------------------------------
    // Celebration overlay (course complete / all 40 complete)
    // -------------------------------------------------------------------------
    function openCelebrate(opts) {
      const silent = !!(opts && opts.silent);
      const courseId = st.celebrateCourse || st.courseId;
      const c = J.course(courseId);
      st.celebrateAt = 0;
      if (st.celebrateOpen || !el.celebrate) return;
      const sum = summary();
      const cs = courseStats(c);
      const allDone = sum.done >= J.total;
      const nextCourse = courseList[courseList.findIndex((x) => x.id === c.id) + 1] || null;
      const title = allDone ? t('trace.celebrate.allTitle') : t('trace.celebrate.title', { course: t(c.i18n + '.name') });
      const desc = allDone ? t('trace.celebrate.allDesc', { stars: sum.stars, max: sum.max }) : t('trace.celebrate.desc', { stars: cs.stars, max: cs.max, done: cs.done, total: cs.total });
      const glyphRow = c.chars
        .map((ch) => '<span class="tc-glyph' + (starsOf(ch) >= 1 ? ' done' : '') + '"><b>' + esc(ch) + '</b><i>' + '★'.repeat(starsOf(ch)) + '</i></span>')
        .join('');
      el.celebrate.innerHTML =
        '<div class="tc-card" role="document">' +
        '<button type="button" class="icon-btn tc-close" data-cel="close" aria-label="' +
        esc(t('actions.close')) +
        '">' +
        ICONS.close +
        '</button>' +
        '<div class="tc-crest" aria-hidden="true">' +
        (allDone ? ICONS.star : ICONS.spark) +
        '</div>' +
        '<p class="tc-kicker">' +
        esc(t(allDone ? 'trace.celebrate.allKicker' : 'trace.celebrate.kicker', { course: t(c.i18n + '.name') })) +
        '</p>' +
        '<h2 class="tc-title" id="trace-celebrate-title">' +
        esc(title) +
        '</h2>' +
        '<div class="tc-glyphs" aria-hidden="true">' +
        glyphRow +
        '</div>' +
        '<p class="tc-desc">' +
        esc(desc) +
        '</p>' +
        '<div class="tc-actions">' +
        (nextCourse ? '<button type="button" class="btn primary" data-cel="next-course">' + '<span>' + esc(t('trace.celebrate.nextCourse')) + '</span>' + iconSvg('arrow') + '</button>' : '') +
        '<button type="button" class="btn' + (nextCourse ? ' ghost' : ' primary') + '" data-cel="again">' + iconSvg('undo') + '<span>' + esc(t('trace.celebrate.againCourse')) + '</span></button>' +
        '<button type="button" class="btn ghost" data-cel="home">' + esc(t('trace.celebrate.home')) + '</button>' +
        '</div></div>';
      el.celebrate.hidden = false;
      el.celebrate.classList.remove('show');
      void el.celebrate.offsetWidth;
      el.celebrate.classList.add('show');
      el.celebrate.setAttribute('aria-labelledby', 'trace-celebrate-title');
      st.celebrateOpen = true;
      st.demo = null;
      if (silent) return;
      host.audio.win();
      if (!host.getCalm() && host.particles) {
        // golden star rain across the whole viewport
        const fx = host.fxColors();
        const W = root.innerWidth;
        const Hh = root.innerHeight;
        for (let i = 0; i < 26; i++) {
          host.particles.spawn({
            shape: 'dot',
            x: Math.random() * W,
            y: -20 - Math.random() * Hh * 0.4,
            vx: (Math.random() - 0.5) * 36,
            vy: 130 + Math.random() * 190,
            life: 1.8 + Math.random(),
            size: 8 + Math.random() * 10,
            color: fx.colors[i % fx.colors.length],
            grav: 36,
            drag: 0.995,
            sway: 24,
            rot: Math.random() * 6.28,
            alpha: 0.85,
          });
        }
        for (let i = 0; i < 8; i++) {
          host.particles.spawn({
            shape: 'spark',
            x: Math.random() * W,
            y: -20 - Math.random() * Hh * 0.3,
            vx: (Math.random() - 0.5) * 36,
            vy: 140 + Math.random() * 180,
            life: 1.7 + Math.random(),
            size: 2 + Math.random() * 2.2,
            color: fx.colors[i % fx.colors.length],
            grav: 36,
            drag: 0.995,
            sway: 24,
            rot: Math.random() * 6.28,
            alpha: 0.9,
          });
        }
      }
      host.announce(t(allDone ? 'trace.celebrate.allTts' : 'trace.celebrate.tts', { course: t(c.i18n + '.name'), stars: cs.stars, max: cs.max }));
      const focusBtn = el.celebrate.querySelector('[data-cel="next-course"], [data-cel="home"]');
      if (focusBtn) {
        setTimeout(() => {
          if (st.celebrateOpen) {
            try {
              focusBtn.focus({ preventScroll: true });
            } catch (err) {
              /* ignore */
            }
          }
        }, 60);
      }
    }
    function closeCelebrate(silent) {
      st.celebrateOpen = false;
      if (!el.celebrate) return;
      el.celebrate.hidden = true;
      el.celebrate.classList.remove('show');
      el.celebrate.innerHTML = '';
      if (!silent) {
        try {
          if (canvas) canvas.focus({ preventScroll: true });
        } catch (err) {
          /* ignore */
        }
      }
    }
    function onCelebrateClick(ev) {
      const btn = ev.target instanceof Element ? ev.target.closest('[data-cel]') : null;
      if (!btn) {
        if (ev.target === el.celebrate) {
          host.audio.back();
          closeCelebrate();
        }
        return;
      }
      const act = btn.dataset.cel;
      host.audio.click();
      if (act === 'close') {
        closeCelebrate();
      } else if (act === 'home') {
        closeCelebrate(true);
        host.goHome();
      } else if (act === 'again') {
        const c = J.course(st.celebrateCourse || st.courseId);
        closeCelebrate(true);
        selectGlyph(c.chars[0], { voice: false });
      } else if (act === 'next-course') {
        const c = J.course(st.celebrateCourse || st.courseId);
        const next = courseList[courseList.findIndex((x) => x.id === c.id) + 1];
        closeCelebrate(true);
        if (next) {
          setCourse(next.id, { voice: false });
          speakIntro({ welcome: true });
        }
      }
    }

    // -------------------------------------------------------------------------
    // Selection / navigation
    // -------------------------------------------------------------------------
    function speakIntro(opts) {
      const o = opts || {};
      const g = glyph();
      const c = course();
      const text = o.welcome
        ? t('trace.tts.welcome', { course: t(c.i18n + '.name'), ch: labelOf(st.ch), n: c.chars.indexOf(st.ch) + 1, total: c.chars.length })
        : t('trace.tts.letter', { ch: labelOf(st.ch), n: g.strokes.length });
      host.announce(text);
    }

    function cancelDemo(quiet) {
      if (!st.demo) return;
      st.demo = null;
      st.demoTrail = [];
      st.demoSparkT = 0;
      if (!quiet) setCoach(defaultCoach(), '', 0, 'default:cancel');
    }

    function selectGlyph(ch, opts) {
      const o = opts || {};
      if (!J.glyph(ch)) return;
      if (courseLocked(J.courseOf(ch).id)) {
        host.toast(t('trace.courseLocked'), 2200);
        return;
      }
      const prevTheme = course().theme;
      cancelDemo(true);
      closeCelebrate(true);
      st.ch = ch;
      st.courseId = J.courseOf(ch).id;
      st.courseLast[st.courseId] = ch;
      st.seed = nextSeed();
      bridge.reset({ seed: st.seed, scenario: 'course', course: st.courseId, ch, difficulty: 1, repeatTarget: host.repeatTarget ? host.repeatTarget() : 1 });
      st.S = bridge.state();
      st.ink = [];
      st.sparks = [];
      st.burstFx = [];
      st.touchFx = [];
      st.sweepFx = [];
      st.demoTrail = [];
      st.hintFx = 0;
      st.nudgeFx = 0;
      st.celebrateAt = 0;
      st.celebrateCourse = null;
      st.pendingCelebrateCourse = null;
      st.lastResult = null;
      st.pointerId = null;
      st.lastSpark = null;
      st.lastDragSound = null;
      st.lastWriteSound = null;
      st.lastOffSoundMs = 0;
      st.midPlayedStroke = -1;
      hideDone();
      const themeChanged = prevTheme !== course().theme;
      renderAll(themeChanged);
      refreshCoach(true);
      updateAria();
      if (!o.voice) speakIntro({ welcome: !!o.welcome });
      if (o.focus && canvas) {
        try {
          canvas.focus({ preventScroll: true });
        } catch (err) {
          /* ignore */
        }
      }
    }

    function setCourse(courseId, opts) {
      const o = opts || {};
      const c = J.course(courseId);
      if (courseLocked(c.id)) {
        host.toast(t('trace.courseLocked'), 2200);
        return;
      }
      let ch = o.ch && J.courseOf(o.ch).id === c.id ? o.ch : null;
      if (!ch && st.courseLast[c.id] && J.courseOf(st.courseLast[c.id]).id === c.id) ch = st.courseLast[c.id];
      if (!ch) ch = c.chars.find((x) => starsOf(x) < 3) || c.chars[0];
      selectGlyph(ch, { voice: o.voice });
    }

    function stepGlyph(dir) {
      if (!st.active) return;
      cancelDemo(true);
      const order = J.ORDER;
      const i = J.flatIndex(st.ch);
      selectGlyph(order[(i + dir + order.length) % order.length]);
    }

    function nextGlyph() {
      if (!st.active) return;
      if (st.celebrateAt) {
        openCelebrate();
        return;
      }
      stepGlyph(1);
    }

    function randomGlyph() {
      if (!st.active) return;
      const c = course();
      const others = c.chars.filter((x) => x !== st.ch);
      const unmastered = others.filter((x) => starsOf(x) < 3);
      const pool = unmastered.length ? unmastered : others;
      if (!pool.length) return;
      const pick = pool[nextSeed() % pool.length];
      selectGlyph(pick, { focus: true });
    }

    function randomAnyGlyph() {
      if (!st.active) return;
      const others = J.allChars().filter((x) => x !== st.ch);
      const unmastered = others.filter((x) => starsOf(x) < 3);
      const pool = unmastered.length ? unmastered : others;
      if (!pool.length) return;
      const pick = pool[nextSeed() % pool.length];
      selectGlyph(pick, { focus: true });
    }

    function retryGlyph() {
      if (!st.active || !st.S) return;
      cancelDemo(true);
      closeCelebrate(true);
      st.seed = nextSeed();
      bridge.reset({ seed: st.seed, scenario: 'course', course: st.courseId, ch: st.ch, difficulty: 1, repeatTarget: host.repeatTarget ? host.repeatTarget() : 1 });
      st.S = bridge.state();
      st.ink = [];
      st.sparks = [];
      st.burstFx = [];
      st.touchFx = [];
      st.sweepFx = [];
      st.demoTrail = [];
      st.hintFx = 0;
      st.nudgeFx = 0;
      st.lastSpark = null;
      st.lastDragSound = null;
      st.lastWriteSound = null;
      st.lastOffSoundMs = 0;
      st.midPlayedStroke = -1;
      st.pendingCelebrateCourse = null;
      hideDone();
      renderAll(false);
      setCoach(defaultCoach(), '', 0, 'default:retry');
      updateAria();
    }

    function repeatGlyph() {
      if (!st.active || !st.S || !st.S.finished) return;
      cancelDemo(true);
      closeCelebrate(true);
      const res = bridge.step('repeat');
      if (!res.ok) return;
      st.S = bridge.state();
      st.ink = [];
      st.sparks = [];
      st.burstFx = [];
      st.touchFx = [];
      st.sweepFx = [];
      st.demoTrail = [];
      st.hintFx = 0;
      st.nudgeFx = 0;
      st.lastResult = null;
      st.pointerId = null;
      st.lastSpark = null;
      st.lastDragSound = null;
      st.lastWriteSound = null;
      st.lastOffSoundMs = 0;
      st.midPlayedStroke = -1;
      hideDone();
      handleResult(res);
      renderAll(false);
      updateAria();
      if (canvas) {
        try {
          canvas.focus({ preventScroll: true });
        } catch (err) {
          /* ignore */
        }
      }
      const target = st.S.repeatTarget == null ? 1 : st.S.repeatTarget;
      host.announce(t('trace.tts.repeat', { name: labelOf(st.ch), n: (st.S.repeatDone || 0) + 1, total: repeatTotalText(target) }));
    }

    function toggleRepeat() {
      const s = host.save.settings;
      s.traceRepeat = s.traceRepeat !== true;
      host.persist();
      host.audio.click();
      onSettingsChange();
      host.toast(t(s.traceRepeat ? 'trace.repeatOn' : 'trace.repeatOff', { n: repeatLabel() }), 1700);
    }

    function setRepeatCount(n) {
      const s = host.save.settings;
      const val = Number(n);
      if ([3, 5, 10, 0].indexOf(val) < 0) return;
      s.traceRepeatCount = val;
      s.traceRepeat = true;
      host.persist();
      host.audio.click();
      onSettingsChange();
      host.toast(t('trace.repeatOn', { n: repeatLabel() }), 1700);
    }

    // Re-sync display with teacher / accessibility settings without losing the glyph
    // unless the repeat target or a locked course forces a fresh attempt.
    function onSettingsChange() {
      if (!st.active || !st.S) return;
      st.guide = host.save.settings.traceGuide !== false;
      if (courseLocked(st.courseId)) {
        setCourse(courseList[0].id, { voice: false });
        host.toast(t('trace.courseLocked'), 2200);
        return;
      }
      const want = host.repeatTarget ? host.repeatTarget() : 1;
      const cur = st.S.repeatTarget == null ? 1 : st.S.repeatTarget;
      if (want !== cur) {
        const ch = st.ch;
        st.seed = nextSeed();
        bridge.reset({ seed: st.seed, scenario: 'course', course: st.courseId, ch, difficulty: 1, repeatTarget: want });
        st.S = bridge.state();
        st.ink = [];
        st.sparks = [];
        st.burstFx = [];
        st.touchFx = [];
        st.sweepFx = [];
        st.demoTrail = [];
        st.hintFx = 0;
        st.nudgeFx = 0;
        st.lastResult = null;
        st.lastSpark = null;
        st.lastDragSound = null;
        st.lastWriteSound = null;
        st.lastOffSoundMs = 0;
        st.midPlayedStroke = -1;
        st.pendingCelebrateCourse = null;
        hideDone();
        setCoach(defaultCoach(), '', 0, 'default:settings');
        refreshCoach(true);
      }
      renderAll(false);
      updateAria();
    }

    function resetProgress() {
      st.streak = 0;
      st.lastResult = null;
      st.lastImproved = false;
      st.courseLast = {};
      st.pendingCelebrateCourse = null;
      if (!st.active || !st.S) return;
      selectGlyph(st.ch, { voice: false });
    }

    // -------------------------------------------------------------------------
    // Demo (model stroke) + whisper (hint)
    // -------------------------------------------------------------------------
    function startDemo() {
      if (!st.active || !st.S || st.S.finished || st.celebrateOpen || host.modalOpen()) return;
      if (host.allowDemo && !host.allowDemo()) {
        host.toast(t('trace.demoOff'), 1700);
        return;
      }
      if (st.pointerId !== null) return;
      cancelDemo(true);
      host.unlockAudio();
      const si = st.S.stroke;
      const g = glyph();
      const c = R.helpers.strokeCache(st.ch)[si];
      const dur = host.getCalm() ? 0.5 : clamp(c.length / 95 + 0.4, 0.95, 2.3);
      st.demo = { stroke: si, t: 0, dur };
      st.demoTrail = [];
      st.demoSparkT = 0;
      st.ink = [];
      host.audio.click();
      setCoach(t('trace.coach.demo'), 'info', 0, 'demo');
      const text = t('trace.tts.demo', { name: labelOf(st.ch), n: si + 1, kind: t('trace.strokeKind.' + g.strokes[si].kind) });
      host.speakNow(text, { force: false });
    }

    function whisper() {
      if (!st.active || !st.S || host.modalOpen()) return;
      if (st.celebrateOpen) return;
      if (host.allowWhisper && !host.allowWhisper()) {
        host.toast(t('trace.whisperOff'), 1700);
        return;
      }
      host.unlockAudio();
      cancelDemo(true);
      const res = bridge.step('tip');
      if (res.ok) st.S = bridge.state();
      handleResult(res);
      const tip = t('trace.tip.' + glyph().id);
      st.hintFx = 1;
      host.audio.hint();
      setCoach(tip, 'tip', 5600, 'tip:' + st.ch + ':' + (res.ok ? st.S.tipsUsed : 0));
      const spoken = host.speakNow(t('trace.tts.tip', { name: host.speechOf(st.ch), tip }), { force: false });
      if (!spoken && !host.ttsOn()) host.toast(t('tts.off'), 1800);
    }

    function toggleGuide() {
      st.guide = !st.guide;
      host.save.settings.traceGuide = st.guide;
      host.persist();
      host.audio.click();
      updateAria();
      host.toast(t(st.guide ? 'trace.guideOn' : 'trace.guideOff'), 1400);
    }

    // -------------------------------------------------------------------------
    // Results / events from the bridge
    // -------------------------------------------------------------------------
    function updateRecords(r) {
      const sv = traceSave();
      const before = recOf(r.ch);
      const improved = r.stars > before.stars || r.points > before.best;
      sv.glyphs[r.ch] = {
        stars: Math.max(before.stars, r.stars),
        best: Math.max(before.best, r.points),
        bestAcc: Math.max(before.bestAcc, r.accuracy),
        plays: before.plays + 1,
      };
      sv.plays = (Number(sv.plays) || 0) + 1;
      if (r.stars === 3 && r.assists === 0) {
        st.streak++;
        sv.bestStreak = Math.max(Number(sv.bestStreak) || 0, st.streak);
      } else {
        st.streak = 0;
      }
      host.persist();
      return improved;
    }

    function viewportOf(gx, gy) {
      const rect = canvas.getBoundingClientRect();
      return { x: rect.left + st.m.ox + gx * st.m.s, y: rect.top + st.m.oy + gy * st.m.s };
    }

    function onStrokeDone(ev) {
      const g = glyph();
      const S = st.S;
      st.ink = [];
      st.nudgeFx = 0;
      st.hintFx = 0;
      st.lastSpark = null;
      st.lastDragSound = null;
      st.lastWriteSound = null;
      st.lastOffSoundMs = 0;
      st.midPlayedStroke = -1;
      // stroke ordinal = motif offset by the glyph's place in its course → each jamo sings its own phrase
      host.audio.traceNote((J.courseIndex(st.ch) % 5) + ev.index);
      buzz(12);
      const stroke = g.strokes[ev.index];
      const end = stroke.pts[stroke.pts.length - 1];
      const vp = viewportOf(end[0], end[1]);
      const fx = host.fxColors();
      st.sweepFx.push({ stroke: ev.index, t: 0, dur: 0.58 });
      st.burstFx.push({ x: end[0], y: end[1], t: 0, dur: 0.55, kind: 'ring' });
      if (!host.getCalm()) {
        st.burstFx.push({ x: end[0], y: end[1], t: 0, dur: 0.7, kind: 'flash' });
        if (host.particles) {
          host.particles.burst(vp.x, vp.y, { colors: fx.colors, count: 12, speed: [70, 250], life: [0.4, 0.85], size: [1.6, 3.6], grav: 120 });
          host.particles.ring(vp.x, vp.y, { color: fx.ring, size: Math.max(46, st.m.s * 13), life: 0.5, width: 2 });
        }
        for (let i = 0; i < 10; i++) {
          const ang = Math.random() * TAU;
          const sp = 30 + Math.random() * 110;
          st.sparks.push({ x: end[0], y: end[1], vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 20, life: 0.7 + Math.random() * 0.4, max: 1.1, size: 1.6 + Math.random() * 2.2, color: i % 2 ? '#fff6dc' : fx.colors[i % fx.colors.length], star: i % 3 === 0 });
        }
      }
      if (S.finished) return; // the 'done' event follows in the same step
      setCoach(t('trace.coach.nextStroke'), 'good', 1700);
    }

    function onGlyphDone(r) {
      const g = glyph();
      cancelDemo(true);
      st.demo = null;
      st.ink = [];
      const courseObj = J.course(r.course || st.courseId);
      const wasComplete = courseComplete(courseObj);
      const improved = updateRecords(r);
      st.lastImproved = improved;
      const nowComplete = courseComplete(courseObj);
      const target = st.S && st.S.repeatTarget != null ? st.S.repeatTarget : r.repeatTarget != null ? r.repeatTarget : 1;
      const done = Number(st.S && st.S.repeatDone != null ? st.S.repeatDone : r.repeatDone) || 0;
      const repeatLeft = target !== 1 && (target === 0 || done < target);
      if (!wasComplete && nowComplete) {
        if (repeatLeft) {
          st.pendingCelebrateCourse = courseObj.id;
        } else {
          st.celebrateCourse = courseObj.id;
          st.celebrateAt = st.t + 1.9;
        }
      } else if (st.pendingCelebrateCourse === courseObj.id && !repeatLeft) {
        st.pendingCelebrateCourse = null;
        st.celebrateCourse = courseObj.id;
        st.celebrateAt = st.t + 1.9;
      }
      st.lastResult = r;
      host.audio.traceDone(r.stars);
      buzz(r.stars >= 3 ? [18, 40, 26] : 20);
      const fx = host.fxColors();
      // whole-glyph celebration: bursts at every stroke start & end, plus star rain
      if (!host.getCalm()) {
        for (const s of g.strokes) {
          for (const p of [s.pts[0], s.pts[s.pts.length - 1]]) {
            const vp = viewportOf(p[0], p[1]);
            st.burstFx.push({ x: p[0], y: p[1], t: 0, dur: 0.95, kind: 'ring' });
            if (host.particles) host.particles.burst(vp.x, vp.y, { colors: fx.colors, count: 10 + r.stars * 3, speed: [80, 320], life: [0.5, 1.1], size: [2, 6], grav: 90 });
          }
        }
        const c0 = viewportOf(50, 50);
        if (host.particles) {
          host.particles.ring(c0.x, c0.y, { color: fx.ring, size: Math.max(120, st.m.s * 58), life: 0.85, width: 3.5 });
          host.particles.burst(c0.x, c0.y, { colors: fx.colors, count: 26 + r.stars * 10, speed: [140, 480], life: [0.6, 1.4], size: [2.5, 7], grav: 60 });
          const W = root.innerWidth;
          const Hh = root.innerHeight;
          const drops = 7 + r.stars * 5;
          for (let i = 0; i < drops; i++) {
            host.particles.spawn({
              shape: 'dot',
              x: Math.random() * W,
              y: -20 - Math.random() * Hh * 0.2,
              vx: (Math.random() - 0.5) * 30,
              vy: 130 + Math.random() * 180,
              life: 1.4 + Math.random(),
              size: 7 + Math.random() * 9,
              color: fx.colors[i % fx.colors.length],
              grav: 44,
              drag: 0.995,
              sway: 20,
              rot: Math.random() * 6.28,
              alpha: 0.85,
            });
          }
          const twinkles = 3 + r.stars * 2;
          for (let i = 0; i < twinkles; i++) {
            host.particles.spawn({
              shape: 'spark',
              x: Math.random() * W,
              y: -20 - Math.random() * Hh * 0.2,
              vx: (Math.random() - 0.5) * 30,
              vy: 130 + Math.random() * 160,
              life: 1.4 + Math.random(),
              size: 2 + Math.random() * 2.2,
              color: fx.colors[i % fx.colors.length],
              grav: 44,
              drag: 0.995,
              sway: 20,
              rot: Math.random() * 6.28,
              alpha: 0.9,
            });
          }
        }
        for (let i = 0; i < 26; i++) {
          const ang = Math.random() * TAU;
          const sp = 40 + Math.random() * 190;
          st.sparks.push({ x: 50 + (Math.random() - 0.5) * 24, y: 50 + (Math.random() - 0.5) * 24, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 30, life: 0.9 + Math.random() * 0.7, max: 1.6, size: 2 + Math.random() * 3, color: i % 3 === 0 ? '#ffffff' : fx.colors[i % fx.colors.length], star: i % 2 === 0 });
        }
      }
      renderDoneCard(r, improved);
      setCoach(t('trace.coach.done', { stars: r.stars }), 'good', 0, 'done:' + r.stars);
      host.announce(t('trace.tts.done' + r.stars, { name: host.speechOf(r.ch) }));
      renderAll(false);
      updateAria();
    }

    function handleResult(res) {
      if (!res || !Array.isArray(res.events)) return;
      for (const ev of res.events) {
        switch (ev.kind) {
          case 'start':
            host.audio.traceStart();
            buzz(6);
            st.nudgeFx = 0;
            st.hintFx = 0;
            setCoach(defaultCoach(), '', 0, 'default:start');
            break;
          case 'restart':
            host.audio.traceStart();
            setCoach(t('trace.coach.restart'), '', 1500);
            break;
          case 'resume':
            host.audio.traceStart();
            break;
          case 'nudge':
            if (ev.reason === 'start' && typeof host.audio.traceTouch === 'function') host.audio.traceTouch();
            host.audio.traceNudge();
            st.ink = [];
            if (ev.reason === 'start') {
              st.nudgeFx = 1;
              setCoach(t('trace.coach.nudgeStart'), 'warn', 2200);
            } else {
              st.hintFx = 1;
              setCoach(t('trace.coach.nudgePath'), 'warn', 2200);
            }
            break;
          case 'stroke':
            onStrokeDone(ev);
            break;
          case 'done':
            onGlyphDone(ev.result);
            break;
          case 'lift':
            if (typeof host.audio.traceLift === 'function') host.audio.traceLift();
            break;
          case 'repeat':
            host.audio.traceStart();
            setCoach(t('trace.coach.repeat', { n: ev.iteration, total: repeatTotalText(ev.target) }), 'info', 1900, 'repeat:' + ev.iteration);
            break;
          case 'retry':
            setCoach(defaultCoach(), '', 0, 'default:retry');
            break;
          default:
            break;
        }
      }
      // keep stage overlays in sync with progress state
      renderSideState();
      renderProgressChip();
      if (st.S && !st.S.finished) updateAria();
    }

    // -------------------------------------------------------------------------
    // Pointer / touch / pen input on the stage
    // -------------------------------------------------------------------------
    function glyphPoint(ev) {
      const rect = canvas.getBoundingClientRect();
      const m = st.m;
      const px = ev.clientX - rect.left;
      const py = ev.clientY - rect.top;
      return { px, py, x: (px - m.ox) / m.s, y: (py - m.oy) / m.s };
    }
    function canDraw() {
      return st.active && !st.celebrateOpen && st.S && !st.S.finished && !host.modalOpen();
    }

    function onCanvasPointerDown(ev) {
      if (!st.active) return;
      if (ev.pointerType === 'mouse' && ev.button !== 0) return;
      if (!canDraw()) {
        if (st.celebrateOpen || (st.S && st.S.finished)) ev.preventDefault();
        return;
      }
      if (st.pointerId !== null) return; // one drawing finger; other touches are ignored (palm rejection)
      host.unlockAudio();
      ev.preventDefault();
      const pt = glyphPoint(ev);
      st.pointerId = ev.pointerId;
      st.pointerType = ev.pointerType || 'mouse';
      st.keyboard = false;
      try {
        canvas.setPointerCapture(ev.pointerId);
      } catch (err) {
        /* ignore */
      }
      if (st.demo) cancelDemo(true);
      st.ink = [];
      st.hover = { px: pt.px, py: pt.py };
      st.lastSpark = { x: pt.x, y: pt.y };
      const res = bridge.step({ type: 'trace', event: 'down', x: pt.x, y: pt.y });
      if (res.ok) st.S = bridge.state();
      const tracingNow = !!(st.S && st.S.tracing);
      const tDown = nowMs();
      st.lastDragSound = tracingNow ? { x: pt.x, y: pt.y, prog: st.S.prog, t: tDown } : null;
      st.lastWriteSound = tracingNow ? { x: pt.x, y: pt.y, t: tDown } : null;
      st.touchFx.push({ x: pt.x, y: pt.y, t: 0, dur: tracingNow ? 0.56 : 0.36, hit: tracingNow });
      if (st.touchFx.length > 8) st.touchFx.shift();
      if (tracingNow && !host.getCalm()) {
        const fx = host.fxColors();
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * TAU + Math.random() * 0.45;
          const sp = 18 + Math.random() * 34;
          st.sparks.push({ x: pt.x, y: pt.y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 8, life: 0.34 + Math.random() * 0.22, max: 0.56, size: 1 + Math.random() * 1.2, color: i % 2 ? '#fff7e0' : fx.colors[i % fx.colors.length], star: i % 3 === 0 });
        }
      }
      if (tracingNow) st.ink.push({ x: pt.x, y: pt.y, on: true, stroke: st.S.stroke, speed: 0.35 });
      handleResult(res);
      if (tracingNow) st.coach.until = 0;
    }

    function feedMove(ev) {
      if (st.pointerId !== ev.pointerId) return;
      const pt = glyphPoint(ev);
      st.hover = { px: pt.px, py: pt.py };
      if (!st.S || !st.S.tracing) return;
      const before = st.S;
      const res = bridge.step({ type: 'trace', event: 'move', x: pt.x, y: pt.y });
      if (!res.ok) return;
      const after = bridge.state();
      st.S = after;
      const onPath = after.off === before.off && after.on > before.on;
      if (after.finished || after.completed.length > before.completed.length) {
        // stroke finished inside handleResult → trail is cleared there
      } else {
        const ws = st.lastWriteSound;
        const tNow = nowMs();
        const wDist = ws ? Math.hypot(pt.x - ws.x, pt.y - ws.y) : 0;
        const wDt = ws ? Math.max(8, tNow - ws.t) : 16;
        const speedNorm = clamp((wDist / wDt) / 0.22, 0.15, 1);
        st.ink.push({ x: pt.x, y: pt.y, on: onPath, stroke: after.stroke, speed: speedNorm });
        if (st.ink.length > 96) st.ink.shift();
        if (onPath) {
          // continuous tactile hanji-paper brush friction while dragging
          if ((!ws || (wDist >= 2.0 && wDt >= 34)) && typeof host.audio.traceWrite === 'function') {
            st.lastWriteSound = { x: pt.x, y: pt.y, t: tNow };
            host.audio.traceWrite(speedNorm, after.prog);
          }
          const ds = st.lastDragSound;
          if (after.prog >= 0.5 && before.prog < 0.5 && st.midPlayedStroke !== after.stroke) {
            st.midPlayedStroke = after.stroke;
            host.audio.traceMid();
          }
          const dist = ds ? Math.hypot(pt.x - ds.x, pt.y - ds.y) : Infinity;
          const dProg = ds ? Math.max(0, after.prog - ds.prog) : 1;
          if (!ds || ((dist >= 6.4 || dProg >= 0.11) && tNow - ds.t >= 82)) {
            st.lastDragSound = { x: pt.x, y: pt.y, prog: after.prog, t: tNow };
            const noteIdx = Math.min(8, Math.floor(clamp(after.prog, 0, 0.999) * 9));
            host.audio.traceSpark(noteIdx);
          }
          if (!host.getCalm()) {
            const lp = st.lastSpark;
            if (!lp || Math.hypot(pt.x - lp.x, pt.y - lp.y) > 2.6) {
              st.lastSpark = { x: pt.x, y: pt.y };
              const fx = host.fxColors();
              st.sparks.push({
                x: pt.x + (Math.random() - 0.5) * 1.6,
                y: pt.y + (Math.random() - 0.5) * 1.6,
                vx: (Math.random() - 0.5) * 26,
                vy: -8 - Math.random() * 22,
                life: 0.5 + Math.random() * 0.45,
                max: 0.95,
                size: 1 + Math.random() * 1.5,
                color: fx.colors[Math.floor(Math.random() * fx.colors.length)],
                star: Math.random() < 0.28,
              });
            }
          }
        } else if (after.off > before.off) {
          const tNow = nowMs();
          if (tNow - st.lastOffSoundMs >= 260) {
            st.lastOffSoundMs = tNow;
            host.audio.traceOff();
          }
        }
      }
      handleResult(res);
    }

    function onCanvasPointerMove(ev) {
      if (!st.active) return;
      if (ev.pointerId !== st.pointerId) {
        if (ev.pointerType === 'mouse' && st.pointerId === null) {
          const pt = glyphPoint(ev);
          st.hover = { px: pt.px, py: pt.py };
        }
        return;
      }
      if (ev.cancelable) ev.preventDefault();
      const coalesced = typeof ev.getCoalescedEvents === 'function' ? ev.getCoalescedEvents() : null;
      const list = coalesced && coalesced.length ? coalesced : [ev];
      for (const e of list) {
        if (ev.pointerId !== st.pointerId) break;
        feedMove(e);
        if (!st.S || !st.S.tracing) break;
      }
    }

    function finishPointer(ev, cancelled) {
      if (ev.pointerId !== st.pointerId) return;
      const pt = cancelled ? null : glyphPoint(ev);
      if (ev.cancelable) ev.preventDefault();
      const res = bridge.step({ type: 'trace', event: 'up', x: pt ? pt.x : 0, y: pt ? pt.y : 0 });
      if (res.ok) st.S = bridge.state();
      const id = st.pointerId;
      st.pointerId = null;
      st.ink = [];
      st.lastDragSound = null;
      st.lastWriteSound = null;
      try {
        canvas.releasePointerCapture(id);
      } catch (err) {
        /* ignore */
      }
      handleResult(res);
      if (!cancelled && st.S && !st.S.finished && st.S.prog > 0.02) {
        setCoach(t('trace.coach.resume'), 'info', 1900);
      }
    }

    function onCanvasPointerUp(ev) {
      finishPointer(ev, false);
    }
    function onCanvasPointerCancel(ev) {
      finishPointer(ev, true);
    }
    function onCanvasLostCapture(ev) {
      if (ev.pointerId === st.pointerId) finishPointer(ev, true);
    }
    function onCanvasPointerLeave() {
      if (st.pointerId === null) st.hover = null;
    }

    // -------------------------------------------------------------------------
    // Canvas rendering
    // -------------------------------------------------------------------------
    function computeMetrics() {
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width));
      const h = Math.max(1, Math.round(rect.height));
      const dpr = Math.min(2, root.devicePixelRatio || 1);
      const pw = Math.round(w * dpr);
      const ph = Math.round(h * dpr);
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
      }
      const compact = w < 560 || h < 440;
      const padX = Math.max(16, Math.round(w * 0.055));
      const padTop = compact ? Math.round(48 + Math.min(10, h * 0.02)) : 64;
      const padBottom = compact ? 62 : 72;
      const aw = Math.max(40, w - padX * 2);
      const ah = Math.max(40, h - padTop - padBottom);
      const s = Math.min(aw, ah) / 100;
      const m = st.m;
      m.w = w;
      m.h = h;
      m.dpr = dpr;
      m.s = s;
      m.ox = padX + (aw - 100 * s) / 2;
      m.oy = padTop + (ah - 100 * s) / 2;
      m.size = 100 * s;
      m.cx = m.ox + 50 * s;
      m.cy = m.oy + 50 * s;
      m.compact = compact;
      m.dirty = false;
      return m;
    }

    function strokePx(list) {
      // list of [x,y] glyph units → array of [px,py]
      const m = st.m;
      const out = [];
      for (const p of list) out.push([m.ox + p[0] * m.s, m.oy + p[1] * m.s]);
      return out;
    }
    function tracePoly(ctx, pts) {
      if (!pts.length) return;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    }
    function drawStarShape(ctx, x, y, r, points, inner) {
      const n = points || 4;
      const k = inner == null ? 0.32 : inner;
      ctx.beginPath();
      for (let i = 0; i < n * 2; i++) {
        const a = (i * Math.PI) / n - Math.PI / 2;
        const rr = i % 2 === 0 ? r : r * k;
        const px = x + Math.cos(a) * rr;
        const py = y + Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    }

    function draw(c2dRef, CALM, HC) {
      const ctx = c2dRef;
      const m = st.m;
      const S = st.S;
      if (!ctx || !S) return;
      const g = glyph();
      const theme = host.fxColors();
      const accent = HC ? '#ffe45c' : theme.ring || '#ffd98a';
      const accent2 = HC ? '#8be9ff' : theme.colors[1] || '#8be9ff';
      const warm = '#fff7e0';
      const tsec = st.t;
      const swMul = host.strokeScale ? host.strokeScale() : 1;

      ctx.setTransform(m.dpr, 0, 0, m.dpr, 0, 0);
      ctx.clearRect(0, 0, m.w, m.h);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // --- sky-chart backdrop -------------------------------------------------
      if (HC) {
        ctx.fillStyle = '#05060f';
        ctx.fillRect(0, 0, m.w, m.h);
      } else {
        // rich painted night-glass backdrop with drifting nebula colour
        const bg = ctx.createLinearGradient(0, 0, 0, m.h);
        bg.addColorStop(0, 'rgba(8, 10, 32, 0.2)');
        bg.addColorStop(0.55, 'rgba(12, 12, 40, 0.06)');
        bg.addColorStop(1, 'rgba(4, 6, 20, 0.28)');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, m.w, m.h);
        const drift = CALM ? 0 : Math.sin(tsec * 0.22) * 0.04;
        const n1 = ctx.createRadialGradient(m.cx - m.size * (0.36 + drift), m.cy - m.size * 0.34, 0, m.cx - m.size * 0.36, m.cy - m.size * 0.34, m.size * 0.76);
        n1.addColorStop(0, hexA(accent, 0.22));
        n1.addColorStop(0.42, hexA(accent, 0.07));
        n1.addColorStop(1, hexA(accent, 0));
        ctx.fillStyle = n1;
        ctx.fillRect(0, 0, m.w, m.h);
        const n2 = ctx.createRadialGradient(m.cx + m.size * (0.38 - drift), m.cy + m.size * 0.36, 0, m.cx + m.size * 0.38, m.cy + m.size * 0.36, m.size * 0.72);
        n2.addColorStop(0, hexA(accent2, 0.18));
        n2.addColorStop(0.45, hexA(accent2, 0.05));
        n2.addColorStop(1, hexA(accent2, 0));
        ctx.fillStyle = n2;
        ctx.fillRect(0, 0, m.w, m.h);
        // fine diagonal star-dust band
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.translate(m.cx, m.cy);
        ctx.rotate(-0.42);
        const band = ctx.createLinearGradient(0, -m.h * 0.16, 0, m.h * 0.16);
        band.addColorStop(0, hexA(accent2, 0));
        band.addColorStop(0.5, hexA(accent2, 0.055));
        band.addColorStop(1, hexA(accent, 0));
        ctx.fillStyle = band;
        ctx.fillRect(-m.w, -m.h * 0.16, m.w * 2, m.h * 0.32);
        ctx.restore();
        // soft halo behind the glyph
        const halo = ctx.createRadialGradient(m.cx, m.cy, m.size * 0.05, m.cx, m.cy, m.size * 0.78);
        halo.addColorStop(0, hexA(accent, 0.16));
        halo.addColorStop(0.55, hexA(accent, 0.05));
        halo.addColorStop(1, hexA(accent, 0));
        ctx.fillStyle = halo;
        ctx.fillRect(0, 0, m.w, m.h);
      }
      // ornate star chart rings & ticks
      const ringR = Math.min(m.size * 0.74, Math.min(m.w, m.h) * 0.48);
      ctx.save();
      ctx.translate(m.cx, m.cy);
      ctx.strokeStyle = hexA(HC ? '#ffffff' : accent, HC ? 0.55 : 0.24);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, ringR, 0, TAU);
      ctx.stroke();
      if (!HC) {
        ctx.strokeStyle = hexA(accent2, 0.13);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(0, 0, ringR * 1.06, 0, TAU);
        ctx.stroke();
        // rotating outer degree bezel
        ctx.save();
        ctx.rotate(CALM ? 0.3 : tsec * 0.018);
        ctx.strokeStyle = hexA(accent, 0.2);
        for (let i = 0; i < 60; i++) {
          const a = (i / 60) * TAU;
          const long = i % 5 === 0;
          ctx.globalAlpha = long ? 0.55 : 0.28;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * ringR * 1.06, Math.sin(a) * ringR * 1.06);
          ctx.lineTo(Math.cos(a) * ringR * (long ? 1.115 : 1.085), Math.sin(a) * ringR * (long ? 1.115 : 1.085));
          ctx.stroke();
        }
        ctx.restore();
        // 12-point compass star markers
        ctx.save();
        ctx.rotate(CALM ? 0 : -tsec * 0.03);
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * TAU;
          const rr = ringR * 1.135;
          const px = Math.cos(a) * rr;
          const py = Math.sin(a) * rr;
          ctx.fillStyle = i % 3 === 0 ? hexA(accent, 0.75) : hexA(accent2, 0.42);
          drawStarShape(ctx, px, py, i % 3 === 0 ? 5 : 3.4, 4, 0.3);
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.strokeStyle = hexA(HC ? '#ffffff' : accent, HC ? 0.45 : 0.17);
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 7]);
      ctx.lineDashOffset = CALM ? 0 : -tsec * 6;
      ctx.beginPath();
      ctx.arc(0, 0, ringR * 0.86, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      // astrolabe cross arcs + inner rosette
      if (!HC) {
        ctx.strokeStyle = hexA(accent, 0.12);
        ctx.lineWidth = 1;
        for (let i = 0; i < 4; i++) {
          ctx.save();
          ctx.rotate((i / 4) * Math.PI + (CALM ? 0 : tsec * 0.01));
          ctx.beginPath();
          ctx.ellipse(0, 0, ringR * 0.98, ringR * 0.34, 0, 0.16, Math.PI - 0.16);
          ctx.stroke();
          ctx.restore();
        }
        ctx.strokeStyle = hexA(accent2, 0.14);
        ctx.beginPath();
        for (let i = 0; i <= 48; i++) {
          const a = (i / 48) * TAU;
          const rr = ringR * (0.78 + 0.045 * Math.cos(a * 8));
          const px = Math.cos(a) * rr;
          const py = Math.sin(a) * rr;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.restore();
      // decorative stars with occasional 4-point glints
      ctx.save();
      for (const s of st.bgStars) {
        const sx = s.x * m.w;
        const sy = s.y * m.h;
        // keep the middle of the stage clear for the glyph
        const dc = Math.hypot(sx - m.cx, sy - m.cy);
        if (dc < m.size * 0.52) continue;
        const tw = CALM ? 1 : 0.65 + 0.35 * Math.sin(tsec * 1.1 + s.p);
        ctx.globalAlpha = (HC ? 0.55 : s.a) * tw;
        ctx.fillStyle = HC ? '#ffffff' : s.r > 1.7 ? accent : '#ffffff';
        if (!HC && s.r > 1.75) {
          drawStarShape(ctx, sx, sy, s.r * 2.4, 4, 0.24);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(sx, sy, s.r, 0, TAU);
          ctx.fill();
        }
      }
      ctx.restore();

      // observatory brass corner filigree + drifting ambient embers
      if (!HC) {
        const inset = m.compact ? 14 : 20;
        const arm = m.compact ? 18 : 26;
        ctx.save();
        ctx.strokeStyle = hexA(accent, 0.26);
        ctx.lineWidth = 1.2;
        const corners = [
          [inset, inset, 1, 1],
          [m.w - inset, inset, -1, 1],
          [inset, m.h - inset, 1, -1],
          [m.w - inset, m.h - inset, -1, -1],
        ];
        for (const [cx0, cy0, dx, dy] of corners) {
          ctx.beginPath();
          ctx.moveTo(cx0, cy0 + dy * arm);
          ctx.lineTo(cx0, cy0 + dy * 6);
          ctx.quadraticCurveTo(cx0, cy0, cx0 + dx * 6, cy0);
          ctx.lineTo(cx0 + dx * arm, cy0);
          ctx.stroke();
          ctx.fillStyle = hexA(accent, 0.52);
          ctx.beginPath();
          ctx.arc(cx0 + dx * 4.5, cy0 + dy * 4.5, 1.4, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
        if (!CALM && st.motes.length) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (const mt of st.motes) {
            const mx = (mt.x + Math.sin(tsec * 0.5 + mt.p) * mt.sway) * m.w;
            const my = (((mt.y - tsec * mt.speed) % 1) + 1) % 1 * m.h;
            const tw = 0.45 + 0.55 * Math.sin(tsec * 1.4 + mt.p);
            ctx.globalAlpha = mt.a * tw;
            ctx.fillStyle = mt.warm ? accent : accent2;
            ctx.beginPath();
            ctx.arc(mx, my, mt.r, 0, TAU);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      // sacred rotating mandala & constellation connectors when the glyph is finished
      if (S.finished && !HC) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.translate(m.cx, m.cy);
        ctx.rotate(CALM ? 0 : tsec * 0.08);
        const mr = Math.min(m.size * 0.62, Math.min(m.w, m.h) * 0.42);
        const mg = ctx.createRadialGradient(0, 0, mr * 0.1, 0, 0, mr * 1.15);
        mg.addColorStop(0, hexA(accent, 0.22));
        mg.addColorStop(0.55, hexA(accent2, 0.08));
        mg.addColorStop(1, hexA(accent, 0));
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(0, 0, mr * 1.15, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = hexA(accent, 0.22);
        ctx.lineWidth = 1;
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * mr * 0.72, Math.sin(a) * mr * 0.72);
          ctx.lineTo(Math.cos(a) * mr * 1.02, Math.sin(a) * mr * 1.02);
          ctx.stroke();
        }
        ctx.restore();
        if (g.strokes.length > 1) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = hexA(warm, 0.26);
          ctx.lineWidth = 1.25;
          ctx.setLineDash([4, 6]);
          ctx.beginPath();
          for (let i = 0; i < g.strokes.length - 1; i++) {
            const pA = g.strokes[i].pts[g.strokes[i].pts.length - 1];
            const pB = g.strokes[i + 1].pts[0];
            ctx.moveTo(m.ox + pA[0] * m.s, m.oy + pA[1] * m.s);
            ctx.lineTo(m.ox + pB[0] * m.s, m.oy + pB[1] * m.s);
          }
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }
      }

      // --- glyph strokes --------------------------------------------------------
      const strokeW = (i) => g.sw * m.s * swMul;
      const caches = R.helpers.strokeCache(st.ch);
      const nStrokes = g.strokes.length;
      const doneCount = S.finished ? nStrokes : S.completed.length;
      const cur = S.finished ? -1 : S.stroke;

      // ghost silhouette for strokes not yet written
      for (let i = 0; i < nStrokes; i++) {
        if (i < doneCount) continue;
        const pts = strokePx(g.strokes[i].pts);
        ctx.save();
        tracePoly(ctx, pts);
        ctx.lineWidth = strokeW(i) * 0.94;
        ctx.strokeStyle = HC ? 'rgba(255,255,255,0.20)' : 'rgba(255,255,255,' + (st.guide ? 0.055 : 0.035) + ')';
        ctx.stroke();
        if (!HC) {
          ctx.lineWidth = strokeW(i) * 0.5;
          ctx.strokeStyle = hexA(accent, st.guide ? 0.05 : 0.03);
          ctx.stroke();
        }
        ctx.restore();
      }

      // completed strokes: wide bloom → accent body → warm luminous core → glints
      for (let i = 0; i < doneCount; i++) {
        const pts = strokePx(g.strokes[i].pts);
        ctx.save();
        if (!HC) {
          ctx.globalCompositeOperation = 'lighter';
          tracePoly(ctx, pts);
          ctx.lineWidth = strokeW(i) * 1.35;
          ctx.strokeStyle = hexA(accent, CALM ? 0.1 : 0.13);
          ctx.stroke();
          ctx.globalCompositeOperation = 'source-over';
        }
        tracePoly(ctx, pts);
        ctx.lineWidth = strokeW(i);
        ctx.strokeStyle = hexA(accent, HC ? 1 : 0.95);
        if (!CALM && !HC) {
          ctx.shadowColor = accent;
          ctx.shadowBlur = Math.max(12, m.s * 6.2);
        }
        ctx.stroke();
        ctx.shadowBlur = 0;
        if (!HC) {
          const grad = ctx.createLinearGradient(pts[0][0], pts[0][1], pts[pts.length - 1][0], pts[pts.length - 1][1]);
          grad.addColorStop(0, hexA(warm, 0.98));
          grad.addColorStop(0.5, hexA(accent, 0.72));
          grad.addColorStop(1, hexA(warm, 0.94));
          ctx.lineWidth = strokeW(i) * 0.44;
          ctx.strokeStyle = grad;
          ctx.globalAlpha = 0.95;
          ctx.stroke();
        } else {
          ctx.lineWidth = strokeW(i) * 0.56;
          ctx.strokeStyle = '#ffffff';
          ctx.stroke();
        }
        ctx.restore();
        // small constellation glints at stroke start and end
        if (!HC) {
          const ends = [pts[0], pts[pts.length - 1]];
          for (const p of ends) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = CALM ? 0.55 : 0.6 + 0.25 * Math.sin(tsec * 2.1 + p[0] * 0.02);
            ctx.fillStyle = warm;
            drawStarShape(ctx, p[0], p[1], Math.max(3.4, m.s * (S.finished ? 1.5 : 1.05)), 4, 0.22);
            ctx.fill();
            ctx.restore();
          }
        }
      }

      // current stroke guide + progress
      const demoState = cur >= 0 && st.demo && st.demo.stroke === cur ? st.demo : null;
      if (cur >= 0) {
        const cache = caches[cur];
        const fullPts = strokePx(g.strokes[cur].pts);
        const demo = demoState;
        const prog = demo ? clamp(demo.t, 0, 1) : S.prog;
        ctx.save();
        // soft band underlay
        tracePoly(ctx, fullPts);
        ctx.lineWidth = strokeW(cur) * 1.04;
        ctx.strokeStyle = hexA(accent, HC ? 0.16 : 0.065);
        ctx.stroke();
        // dashed guide path (hidden or ghosted in "write alone" mode)
        const guideAlpha = st.guide ? (HC ? 0.95 : 0.62) : HC ? 0.35 : 0.1;
        tracePoly(ctx, fullPts);
        ctx.lineWidth = Math.max(2, strokeW(cur) * (HC ? 0.4 : 0.28));
        ctx.strokeStyle = HC ? accent : hexA(accent, guideAlpha);
        ctx.setLineDash(st.guide ? [Math.max(4, strokeW(cur) * 0.55), Math.max(4, strokeW(cur) * 0.46)] : [2, Math.max(5, strokeW(cur) * 0.5)]);
        ctx.lineDashOffset = CALM ? 0 : -(tsec * Math.max(18, m.s * 8));
        if (st.hintFx > 0.02 && !HC) {
          ctx.shadowColor = accent;
          ctx.shadowBlur = 18 * st.hintFx;
          ctx.lineWidth = Math.max(2, strokeW(cur) * 0.36);
          ctx.strokeStyle = hexA(accent, clamp(guideAlpha + st.hintFx * 0.3, 0, 1));
        }
        ctx.stroke();
        ctx.restore();

        // direction chevrons along the guide path (animated marching writing-order cues)
        if (st.guide) {
          ctx.save();
          for (let ci = 0; ci < 3; ci++) {
            const tt = 0.2 + ci * 0.29;
            if (tt <= prog + 0.02) continue;
            const p0 = R.helpers.pointAt(st.ch, cur, tt);
            const p1 = R.helpers.pointAt(st.ch, cur, Math.min(1, tt + 0.025));
            const ax = m.ox + p0.x * m.s;
            const ay = m.oy + p0.y * m.s;
            const bx = m.ox + p1.x * m.s;
            const by = m.oy + p1.y * m.s;
            const ang = Math.atan2(by - ay, bx - ax);
            const wave = CALM ? 1 : 0.58 + 0.42 * Math.sin(tsec * 4.2 - ci * 1.2);
            const sz = Math.max(4.5, strokeW(cur) * 0.24) * (CALM ? 1 : 0.94 + 0.14 * wave);
            ctx.save();
            ctx.translate(ax, ay);
            ctx.rotate(ang);
            ctx.globalAlpha = HC ? 1 : wave;
            ctx.strokeStyle = accent;
            ctx.lineWidth = Math.max(1.8, sz * 0.34);
            ctx.beginPath();
            ctx.moveTo(-sz * 0.5, -sz * 0.55);
            ctx.lineTo(sz * 0.45, 0);
            ctx.lineTo(-sz * 0.5, sz * 0.55);
            ctx.stroke();
            ctx.restore();
          }
          ctx.restore();
        }

        // traced (lit) portion of the current stroke
        if (prog > 0.001) {
          const pp = R.helpers.partialPath(st.ch, cur, 0, prog);
          const pts = strokePx(pp);
          if (pts.length > 1) {
            ctx.save();
            if (!HC) {
              ctx.globalCompositeOperation = 'lighter';
              tracePoly(ctx, pts);
              ctx.lineWidth = strokeW(cur) * 1.34;
              ctx.strokeStyle = hexA(demo ? accent2 : accent, 0.12);
              ctx.stroke();
              ctx.globalCompositeOperation = 'source-over';
            }
            tracePoly(ctx, pts);
            ctx.lineWidth = strokeW(cur) * 0.96;
            ctx.strokeStyle = demo ? accent2 : accent;
            if (!CALM && !HC) {
              ctx.shadowColor = demo ? accent2 : accent;
              ctx.shadowBlur = Math.max(12, m.s * 6.5);
            }
            if (HC) ctx.setLineDash([]);
            ctx.stroke();
            ctx.shadowBlur = 0;
            ctx.lineWidth = strokeW(cur) * 0.44;
            ctx.strokeStyle = HC ? '#ffffff' : warm;
            ctx.globalAlpha = 0.95;
            ctx.stroke();
            // bright leading edge
            if (!HC && pts.length > 1) {
              const lead = pts[pts.length - 1];
              ctx.globalCompositeOperation = 'lighter';
              ctx.fillStyle = hexA(warm, 0.85);
              ctx.beginPath();
              ctx.arc(lead[0], lead[1], Math.max(2.5, strokeW(cur) * 0.16), 0, TAU);
              ctx.fill();
            }
            ctx.restore();
          }
        }

        // star-dust finger trail
        if (st.ink.length > 1 && !demo) drawInk(ctx, accent, accent2, warm, HC);

        // start star / resume star
        let starX;
        let starY;
        let showStar = false;
        let resumeStar = false;
        if (demo) {
          const p = R.helpers.pointAt(st.ch, cur, clamp(demo.t, 0, 1));
          starX = p.x;
          starY = p.y;
        } else if (S.prog > 0.02 && !S.tracing) {
          const p = R.helpers.pointAt(st.ch, cur, S.prog);
          starX = p.x;
          starY = p.y;
          showStar = true;
          resumeStar = true;
        } else if (!S.tracing) {
          starX = cache.start.x;
          starY = cache.start.y;
          showStar = true;
        }
        if (showStar) drawStartStar(ctx, starX, starY, cur, resumeStar, accent, accent2, HC, CALM, tsec, nStrokes);
      }

      // completed-stroke light sweeps
      if (!HC && !CALM && st.sweepFx.length) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const sw of st.sweepFx) {
          const k = clamp(sw.t / sw.dur, 0, 1);
          const t0 = Math.max(0, k - 0.22);
          const t1 = Math.min(1, k + 0.04);
          const pp = R.helpers.partialPath(st.ch, sw.stroke, t0, t1);
          const pts = strokePx(pp);
          if (pts.length < 2) continue;
          const a = Math.sin(k * Math.PI);
          tracePoly(ctx, pts);
          ctx.strokeStyle = hexA(warm, 0.72 * a);
          ctx.lineWidth = strokeW(sw.stroke) * 0.85;
          ctx.stroke();
          ctx.strokeStyle = hexA(accent2, 0.4 * a);
          ctx.lineWidth = strokeW(sw.stroke) * 1.45;
          ctx.stroke();
        }
        ctx.restore();
      }

      // tactile finger-down ink-drop ripples
      if (st.touchFx.length) {
        ctx.save();
        for (const fx0 of st.touchFx) {
          const k = clamp(fx0.t / fx0.dur, 0, 1);
          const px = m.ox + fx0.x * m.s;
          const py = m.oy + fx0.y * m.s;
          const rr = m.s * (fx0.hit ? 3 + 14 * (1 - Math.pow(1 - k, 2.4)) : 2.5 + 8 * (1 - Math.pow(1 - k, 2)));
          ctx.globalAlpha = (1 - k) * (1 - k) * (HC ? 0.9 : fx0.hit ? 0.88 : 0.48);
          ctx.strokeStyle = fx0.hit ? (HC ? '#ffe45c' : accent2) : (HC ? '#ffffff' : accent);
          ctx.lineWidth = Math.max(1.2, (fx0.hit ? 2.6 : 1.6) * (1 - k * 0.7));
          ctx.beginPath();
          ctx.arc(px, py, rr, 0, TAU);
          ctx.stroke();
          if (fx0.hit && !HC && !CALM) {
            ctx.globalAlpha = (1 - k) * 0.45;
            ctx.fillStyle = warm;
            ctx.beginPath();
            ctx.arc(px, py, Math.max(1.5, m.s * 3.8 * (1 - k)), 0, TAU);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // demo comet curved ribbon tail
      if (demoState && !HC && st.demoTrail.length > 1) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 1; i < st.demoTrail.length; i++) {
          const a = st.demoTrail[i - 1];
          const b = st.demoTrail[i];
          const u = i / st.demoTrail.length;
          ctx.strokeStyle = hexA(accent2, 0.5 * u);
          ctx.lineWidth = Math.max(2, strokeW(demoState.stroke) * 0.42 * u);
          ctx.beginPath();
          ctx.moveTo(m.ox + a.x * m.s, m.oy + a.y * m.s);
          ctx.lineTo(m.ox + b.x * m.s, m.oy + b.y * m.s);
          ctx.stroke();
        }
        ctx.restore();
      }

      // transient rings / flashes from stroke & glyph completion
      for (const b of st.burstFx) {
        const k = clamp(b.t / b.dur, 0, 1);
        const px = m.ox + b.x * m.s;
        const py = m.oy + b.y * m.s;
        if (b.kind === 'ring') {
          ctx.save();
          ctx.globalAlpha = (1 - k) * (1 - k) * (HC ? 1 : 0.8);
          ctx.strokeStyle = accent2;
          ctx.lineWidth = Math.max(1.5, 2.8 * (1 - k));
          ctx.beginPath();
          ctx.arc(px, py, Math.max(4, m.s * (4 + 12 * (1 - Math.pow(1 - k, 2)))), 0, TAU);
          ctx.stroke();
          ctx.restore();
        } else if (b.kind === 'flash') {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const rr = m.s * (5 + 7 * k);
          const gr = ctx.createRadialGradient(px, py, 0, px, py, rr);
          gr.addColorStop(0, hexA(HC ? '#ffffff' : warm, (1 - k) * 0.55));
          gr.addColorStop(1, hexA(accent, 0));
          ctx.fillStyle = gr;
          ctx.beginPath();
          ctx.arc(px, py, rr, 0, TAU);
          ctx.fill();
          ctx.restore();
        }
      }

      // in-canvas star dust
      if (st.sparks.length) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const s of st.sparks) {
          const k = clamp(1 - s.life / s.max, 0, 1);
          const alpha = Math.pow(1 - k, 1.3);
          const x = m.ox + s.x * m.s;
          const y = m.oy + s.y * m.s;
          ctx.globalAlpha = alpha * 0.9;
          ctx.fillStyle = s.color;
          if (s.star) {
            drawStarShape(ctx, x, y, s.size * 1.5 + 1, 4, 0.3);
            ctx.fill();
          } else {
            ctx.beginPath();
            ctx.arc(x, y, s.size + 1, 0, TAU);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // comet / cursor
      if (demoState) {
        const p = R.helpers.pointAt(st.ch, cur, clamp(demoState.t, 0, 1));
        drawComet(ctx, p.x, p.y, accent2, HC, true, tsec);
      } else if (st.S.tracing) {
        // the finger owns the comet while tracing; hover is its position in canvas px
        let cx;
        let cy;
        if (st.hover) {
          cx = st.hover.px;
          cy = st.hover.py;
        } else {
          const p = R.helpers.pointAt(st.ch, cur, S.prog);
          cx = m.ox + p.x * m.s;
          cy = m.oy + p.y * m.s;
        }
        drawCometPx(ctx, cx, cy, S.offStreak === 0 ? accent : '#ff9a8f', HC, tsec, st.pointerType);
      } else if (st.hover && st.pointerId === null && !S.finished && st.pointerType === 'mouse') {
        ctx.save();
        ctx.strokeStyle = hexA(accent, HC ? 0.9 : 0.4);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(st.hover.px, st.hover.py, 13, 0, TAU);
        ctx.stroke();
        ctx.fillStyle = hexA(accent, HC ? 0.95 : 0.65);
        ctx.beginPath();
        ctx.arc(st.hover.px, st.hover.py, 2.4, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    }

    function drawInk(ctx, accent, accent2, warm, HC) {
      const m = st.m;
      const ink = st.ink;
      if (!ink.length) return;
      const coreCol = warm || '#fff7e0';
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const w = Math.max(2.6, Math.min(11, m.s * 1.75));
      for (let pass = 0; pass < (HC ? 1 : 2); pass++) {
        for (let i = 1; i < ink.length; i++) {
          const a = ink[i - 1];
          const b = ink[i];
          if (a.stroke !== b.stroke) continue;
          const ax = m.ox + a.x * m.s;
          const ay = m.oy + a.y * m.s;
          const bx = m.ox + b.x * m.s;
          const by = m.oy + b.y * m.s;
          // break long segments (fast flicks) so the trail never cuts across the glyph
          const len = Math.hypot(bx - ax, by - ay);
          if (len > m.s * 14) continue;
          const fade = 0.42 + 0.58 * (i / ink.length);
          const sp = b.speed == null ? 0.45 : b.speed;
          const taper = 0.78 + (1 - sp) * 0.36;
          if (pass === 0) {
            ctx.strokeStyle = b.on && a.on ? hexA(HC ? '#ffffff' : accent2, (b.on ? 0.38 : 0.26) * fade) : hexA('#ff8f8f', 0.3);
            ctx.lineWidth = w * taper * (b.on ? 2.4 : 1.6);
          } else {
            ctx.strokeStyle = b.on && a.on ? hexA(HC ? '#ffffff' : coreCol, (b.on ? 0.76 : 0.5) * fade) : hexA('#ff8f8f', 0.55);
            ctx.lineWidth = w * taper * (b.on ? 0.88 : 0.75);
          }
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(bx, by);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    function drawStartStar(ctx, gx, gy, idx, resume, accent, accent2, HC, CALM, tsec, nStrokes) {
      const m = st.m;
      let px = m.ox + gx * m.s;
      let py = m.oy + gy * m.s;
      if (st.nudgeFx > 0) px += Math.sin(tsec * 46) * 7 * st.nudgeFx;
      const swMul = host.strokeScale ? host.strokeScale() : 1;
      const swPx = glyph().sw * m.s * swMul;
      const base = Math.max(9, swPx * 0.62);
      const pulse = CALM ? 1 : 1 + 0.1 * Math.sin(tsec * 3.6);
      ctx.save();
      // halo behind the start star
      if (!HC) {
        const hg = ctx.createRadialGradient(px, py, 0, px, py, base * 3.6);
        hg.addColorStop(0, hexA(accent2, 0.32));
        hg.addColorStop(0.45, hexA(accent, 0.12));
        hg.addColorStop(1, hexA(accent, 0));
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.arc(px, py, base * 3.6, 0, TAU);
        ctx.fill();
      }
      // pulsing ring
      ctx.strokeStyle = hexA(accent2, HC ? 0.95 : 0.72);
      ctx.lineWidth = Math.max(1.6, swPx * 0.075);
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(px, py, base * 1.25 * pulse, 0, TAU);
      ctx.stroke();
      if (!CALM) {
        ctx.globalAlpha = 0.35;
        ctx.beginPath();
        ctx.arc(px, py, base * (1.75 + 0.25 * Math.sin(tsec * 3.6 + 1.2)), 0, TAU);
        ctx.stroke();
        // orbiting dashed bezel + tiny satellite star
        ctx.save();
        ctx.globalAlpha = HC ? 0.85 : 0.5;
        ctx.translate(px, py);
        ctx.rotate(tsec * 0.55);
        ctx.setLineDash([3, 6]);
        ctx.strokeStyle = hexA(accent, 0.7);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, base * 2.15, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = accent;
        drawStarShape(ctx, base * 2.15, 0, Math.max(2.2, base * 0.19), 4, 0.28);
        ctx.fill();
        ctx.restore();
        ctx.globalAlpha = 1;
      }
      // bright 4-point star
      if (!HC) {
        ctx.shadowColor = accent;
        ctx.shadowBlur = Math.max(8, swPx * 0.55);
      }
      ctx.fillStyle = HC ? accent : '#fff8e4';
      drawStarShape(ctx, px, py, base * pulse, 4, 0.34);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = hexA(accent, 0.9);
      ctx.beginPath();
      ctx.arc(px, py, base * 0.28, 0, TAU);
      ctx.fill();
      // number badge: stroke order
      if (!resume) {
        const br = Math.max(9.5, Math.min(15, swPx * 0.34));
        const bx = px - base * 1.55;
        const by = py - base * 1.55;
        ctx.fillStyle = HC ? accent : accent2;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#141126';
        ctx.font = '800 ' + Math.round(br * 1.28) + 'px "Noto Sans KR", "Apple SD Gothic Neo", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(idx + 1), bx, by + 0.5);
      }
      ctx.restore();
      void nStrokes;
      void accent2;
    }

    function drawComet(ctx, gx, gy, color, HC, big, tsec) {
      const m = st.m;
      drawCometPx(ctx, m.ox + gx * m.s, m.oy + gy * m.s, color, HC, tsec, 'demo', big);
    }
    function drawCometPx(ctx, px, py, color, HC, tsec, type, big) {
      const m = st.m;
      const swMul = host.strokeScale ? host.strokeScale() : 1;
      const swPx = glyph().sw * m.s * swMul;
      const r = Math.max(7, swPx * (big ? 0.52 : 0.44)) * (HC ? 1 : 1 + 0.06 * Math.sin(tsec * 6));
      ctx.save();
      if (!HC) {
        ctx.globalCompositeOperation = 'lighter';
        const gr = ctx.createRadialGradient(px, py, 0, px, py, r * 3.4);
        gr.addColorStop(0, hexA('#ffffff', 0.98));
        gr.addColorStop(0.2, hexA(color, 0.78));
        gr.addColorStop(0.5, hexA(color, 0.26));
        gr.addColorStop(1, hexA(color, 0));
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.arc(px, py, r * 3.4, 0, TAU);
        ctx.fill();
        // sparkling dust orbiting the comet head
        for (let i = 0; i < 3; i++) {
          const a = tsec * (2.4 + i * 0.5) + i * 2.1;
          const rr = r * (1.55 + i * 0.36);
          ctx.globalAlpha = 0.72 - i * 0.16;
          ctx.fillStyle = i === 0 ? '#ffffff' : color;
          drawStarShape(ctx, px + Math.cos(a) * rr, py + Math.sin(a) * rr * 0.72, Math.max(1.5, r * (0.22 - i * 0.03)), 4, 0.26);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#ffffff';
        drawStarShape(ctx, px, py, r * 1.12, 4, 0.3);
        ctx.fill();
        ctx.fillStyle = hexA(color, 0.95);
        ctx.beginPath();
        ctx.arc(px, py, r * 0.42, 0, TAU);
        ctx.fill();
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
      void type;
    }

    function hexA(hex, a) {
      // hex '#rrggbb' → rgba(); falls back to accent when malformed
      let h = String(hex || '').replace('#', '');
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      const n = parseInt(h, 16);
      if (!Number.isFinite(n) || h.length !== 6) return 'rgba(255,217,138,' + a + ')';
      const r = (n >> 16) & 255;
      const g = (n >> 8) & 255;
      const b = n & 255;
      return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
    }

    // -------------------------------------------------------------------------
    // Frame update
    // -------------------------------------------------------------------------
    function updateSparks(dt) {
      for (let i = st.sparks.length - 1; i >= 0; i--) {
        const s = st.sparks[i];
        s.life -= dt;
        if (s.life <= 0) {
          st.sparks.splice(i, 1);
          continue;
        }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= Math.pow(0.96, dt * 60);
        s.vy = s.vy * Math.pow(0.96, dt * 60) + 26 * dt;
      }
      if (st.sparks.length > 220) st.sparks.splice(0, st.sparks.length - 220);
      for (let i = st.burstFx.length - 1; i >= 0; i--) {
        st.burstFx[i].t += dt;
        if (st.burstFx[i].t >= st.burstFx[i].dur) st.burstFx.splice(i, 1);
      }
      for (let i = st.touchFx.length - 1; i >= 0; i--) {
        st.touchFx[i].t += dt;
        if (st.touchFx[i].t >= st.touchFx[i].dur) st.touchFx.splice(i, 1);
      }
      for (let i = st.sweepFx.length - 1; i >= 0; i--) {
        st.sweepFx[i].t += dt;
        if (st.sweepFx[i].t >= st.sweepFx[i].dur) st.sweepFx.splice(i, 1);
      }
    }

    function updateDemo(dt, CALM) {
      if (!st.demo) return;
      const d = st.demo;
      d.t = Math.min(1, d.t + dt / d.dur);
      const pd = R.helpers.pointAt(st.ch, d.stroke, d.t);
      st.demoTrail.push({ x: pd.x, y: pd.y });
      if (st.demoTrail.length > 26) st.demoTrail.shift();
      // sparkle trail behind the model comet
      if (!CALM && (d.t - st.demoSparkT > 0.035 || st.demoSparkT === 0)) {
        st.demoSparkT = d.t;
        const p = pd;
        const fx = host.fxColors();
        for (let i = 0; i < 2; i++) {
          st.sparks.push({
            x: p.x + (Math.random() - 0.5) * 2.4,
            y: p.y + (Math.random() - 0.5) * 2.4,
            vx: (Math.random() - 0.5) * 30,
            vy: -6 - Math.random() * 26,
            life: 0.45 + Math.random() * 0.45,
            max: 0.9,
            size: 1.1 + Math.random() * 1.6,
            color: fx.colors[Math.floor(Math.random() * fx.colors.length)],
            star: i === 0 && Math.random() < 0.4,
          });
        }
      }
      if (d.t >= 1) {
        st.demo = null;
        st.demoTrail = [];
        st.demoSparkT = 0;
        const res = bridge.step('demo');
        if (res.ok) st.S = bridge.state();
        handleResult(res);
        refreshCoach();
      }
    }

    function frame(dt) {
      if (!st.active || !canvas || !c2d || !st.S) return;
      const step = clamp(Number(dt) || 0.016, 0.001, 0.05);
      st.t += step;
      const CALM = host.getCalm();
      const HC = host.isHC();
      computeMetrics();
      // decay transient cues
      if (st.nudgeFx > 0) st.nudgeFx = Math.max(0, st.nudgeFx - step * 1.6);
      if (st.hintFx > 0) st.hintFx = Math.max(0, st.hintFx - step * 0.9);
      updateSparks(step);
      updateDemo(step, CALM);
      if (st.celebrateAt && st.t >= st.celebrateAt) {
        if (st.S && st.S.finished && st.celebrateCourse === st.courseId) openCelebrate();
        else st.celebrateAt = 0;
      }
      // ambient win sparkles along completed strokes
      if (st.S.finished && !CALM && !st.demo) {
        st.winSparkT -= step;
        if (st.winSparkT <= 0) {
          st.winSparkT = 0.12;
          const g = glyph();
          const si = Math.floor(Math.random() * g.strokes.length);
          const p = R.helpers.pointAt(st.ch, si, 0.15 + Math.random() * 0.7);
          const fx = host.fxColors();
          st.sparks.push({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 14, vy: -10 - Math.random() * 16, life: 0.7 + Math.random() * 0.4, max: 1.1, size: 1.2 + Math.random() * 1.6, color: fx.colors[Math.floor(Math.random() * fx.colors.length)], star: true });
        }
      }
      refreshCoach(false);
      draw(c2d, CALM, HC);
    }

    // -------------------------------------------------------------------------
    // Enter / leave / locale
    // -------------------------------------------------------------------------
    function enter(desc) {
      st.active = true;
      st.guide = host.save.settings.traceGuide !== false;
      const first = !st.entered;
      st.entered = true;
      let ch = null;
      if (desc && (desc.ch || desc.course || desc.index != null)) {
        if (desc.ch && J.glyph(desc.ch)) ch = desc.ch;
        else if (desc.course) {
          const c = J.course(desc.course);
          ch = desc.index != null && Number.isFinite(Number(desc.index)) ? c.chars[clamp(Math.round(Number(desc.index)), 0, c.chars.length - 1)] : c.chars.find((x) => starsOf(x) < 3) || c.chars[0];
        }
      }
      if (!ch) {
        const c = J.course(st.courseId);
        ch = first ? c.chars.find((x) => starsOf(x) < 3) || st.ch : st.ch;
      }
      if (courseLocked(J.courseOf(ch).id)) ch = fallbackGlyph();
      selectGlyph(ch, { voice: false });
      computeMetrics();
      renderAll(true);
      refreshCoach(true);
      updateAria();
      const c = course();
      host.announce(t('trace.tts.welcome', { course: t(c.i18n + '.name'), ch: labelOf(st.ch), n: c.chars.indexOf(st.ch) + 1, total: c.chars.length }));
    }

    function leave() {
      st.active = false;
      cancelDemo(true);
      closeCelebrate(true);
      st.pointerId = null;
      st.ink = [];
      st.hover = null;
      st.celebrateAt = 0;
      st.pendingCelebrateCourse = null;
      host.cancelSpeech();
      if (el.done) el.done.hidden = true;
    }

    function onLocale() {
      if (!el.courseTitle) return;
      renderAll(false);
      if (st.S && st.S.finished && st.lastResult && el.done && !el.done.hidden) {
        renderDoneCard(st.lastResult, !!st.lastImproved);
      }
      if (st.celebrateOpen) {
        const cid = st.celebrateCourse || st.courseId;
        closeCelebrate(true);
        st.celebrateCourse = cid;
        openCelebrate({ silent: true });
      }
      refreshCoach(true);
      updateAria();
      syncSoundBtn();
    }

    // -------------------------------------------------------------------------
    // Keyboard (called from main before its own handling)
    // -------------------------------------------------------------------------
    function onKey(ev) {
      if (!st.active) return false;
      const key = ev.key;
      if (host.modalOpen()) return false;
      const target = ev.target;
      const onControl = target instanceof Element && !!target.closest('button, a, input, select, textarea, [role="switch"], [role="tab"]');
      if (key === 'Escape') {
        if (st.celebrateOpen) {
          ev.preventDefault();
          closeCelebrate();
          return true;
        }
        if (st.demo) {
          ev.preventDefault();
          cancelDemo();
          return true;
        }
        if (onControl && target !== canvas) {
          // let focus-bearing controls behave naturally: first Escape only blurs the control
          target.blur();
          if (canvas) {
            try {
              canvas.focus({ preventScroll: true });
            } catch (err) {
              /* ignore */
            }
          }
          ev.preventDefault();
          return true;
        }
        ev.preventDefault();
        host.goHome();
        return true;
      }
      if (st.celebrateOpen) return false;
      if (onControl && (key === ' ' || key === 'Enter')) return false;
      if (key === 'ArrowLeft') {
        ev.preventDefault();
        st.keyboard = true;
        stepGlyph(-1);
        return true;
      }
      if (key === 'ArrowRight') {
        ev.preventDefault();
        st.keyboard = true;
        stepGlyph(1);
        return true;
      }
      if (key === ' ' || key === 'Enter') {
        ev.preventDefault();
        st.keyboard = true;
        if (st.S && st.S.finished) {
          const target = st.S.repeatTarget == null ? 1 : st.S.repeatTarget;
          const done = Number(st.S.repeatDone) || 0;
          if (target !== 1 && (target === 0 || done < target)) repeatGlyph();
          return true;
        }
        startDemo();
        return true;
      }
      if (key === 'h' || key === 'H') {
        ev.preventDefault();
        st.keyboard = true;
        whisper();
        return true;
      }
      if (key === 'r' || key === 'R') {
        ev.preventDefault();
        host.replaySpeech();
        return true;
      }
      if (key === 'm' || key === 'M') {
        ev.preventDefault();
        host.toggleSound();
        return true;
      }
      if (key === 'd' || key === 'D') {
        // debug/testing aid: not advertised in the UI
        return false;
      }
      return false;
    }

    // -------------------------------------------------------------------------
    // Binding
    // -------------------------------------------------------------------------
    function bind() {
      if (!sec || !canvas) return;
      on($('#btn-trace-back'), 'click', (ev) => {
        Garak.dom.ripple(ev.currentTarget, ev);
        host.audio.back();
        host.goHome();
      });
      on($('#btn-trace-locale'), 'click', (ev) => {
        Garak.dom.ripple(ev.currentTarget, ev);
        host.audio.click();
        host.cycleLocale();
      });
      on($('#btn-trace-sound'), 'click', (ev) => {
        Garak.dom.ripple(ev.currentTarget, ev);
        host.unlockAudio();
        host.toggleSound();
      });
      on($('#btn-trace-a11y'), 'click', (ev) => {
        Garak.dom.ripple(ev.currentTarget, ev);
        host.audio.click();
        host.openA11y();
      });
      on(el.tabs, 'click', (ev) => {
        const b = ev.target instanceof Element ? ev.target.closest('[data-course]') : null;
        if (!b) return;
        Garak.dom.ripple(b, ev);
        host.unlockAudio();
        host.audio.click();
        if (b.dataset.course === st.courseId) return;
        cancelDemo(true);
        closeCelebrate(true);
        setCourse(b.dataset.course, { voice: false });
        speakIntro({});
      });
      on(el.letters, 'click', (ev) => {
        const b = ev.target instanceof Element ? ev.target.closest('[data-ch]') : null;
        if (!b) return;
        Garak.dom.ripple(b, ev);
        host.unlockAudio();
        host.audio.click();
        if (b.dataset.ch === st.ch) {
          if (canvas) {
            try {
              canvas.focus({ preventScroll: true });
            } catch (err) {
              /* ignore */
            }
          }
          return;
        }
        cancelDemo(true);
        closeCelebrate(true);
        selectGlyph(b.dataset.ch);
      });
      on($('#btn-trace-prev'), 'click', (ev) => {
        Garak.dom.ripple(ev.currentTarget, ev);
        host.audio.click();
        stepGlyph(-1);
      });
      on($('#btn-trace-next'), 'click', (ev) => {
        Garak.dom.ripple(ev.currentTarget, ev);
        host.audio.click();
        nextGlyph();
      });
      on($('#btn-trace-shuffle'), 'click', (ev) => {
        Garak.dom.ripple(ev.currentTarget, ev);
        host.unlockAudio();
        host.audio.click();
        randomGlyph();
      });
      on($('#btn-trace-shuffle-all'), 'click', (ev) => {
        Garak.dom.ripple(ev.currentTarget, ev);
        host.unlockAudio();
        host.audio.click();
        randomAnyGlyph();
      });
      on($('#btn-trace-again'), 'click', (ev) => {
        Garak.dom.ripple(ev.currentTarget, ev);
        host.audio.click();
        retryGlyph();
      });
      on($('#btn-trace-whisper'), 'click', (ev) => {
        Garak.dom.ripple(ev.currentTarget, ev);
        whisper();
      });
      on($('#btn-trace-demo'), 'click', (ev) => {
        Garak.dom.ripple(ev.currentTarget, ev);
        startDemo();
      });
      on(el.guideSwitch, 'click', () => toggleGuide());
      on(el.repeatSwitch, 'click', (ev) => {
        Garak.dom.ripple(ev.currentTarget, ev);
        toggleRepeat();
      });
      on(el.repeatCount, 'click', (ev) => {
        const b = ev.target instanceof Element ? ev.target.closest('[data-repeat-count]') : null;
        if (!b) return;
        Garak.dom.ripple(b, ev);
        setRepeatCount(b.dataset.repeatCount);
      });
      on(el.done, 'click', (ev) => {
        const b = ev.target instanceof Element ? ev.target.closest('[data-done]') : null;
        if (!b) return;
        Garak.dom.ripple(b, ev);
        host.audio.click();
        if (b.dataset.done === 'repeat') repeatGlyph();
        else if (b.dataset.done === 'again') retryGlyph();
        else nextGlyph();
      });
      on(el.celebrate, 'click', onCelebrateClick);

      canvas.addEventListener('pointerdown', onCanvasPointerDown);
      canvas.addEventListener('pointermove', onCanvasPointerMove);
      canvas.addEventListener('pointerup', onCanvasPointerUp);
      canvas.addEventListener('pointercancel', onCanvasPointerCancel);
      canvas.addEventListener('lostpointercapture', onCanvasLostCapture);
      canvas.addEventListener('pointerleave', onCanvasPointerLeave);
      canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());
      // mouse hover state when not dragging
      canvas.addEventListener('pointerenter', (ev) => {
        if (ev.pointerType === 'mouse' && st.pointerId === null) {
          const pt = glyphPoint(ev);
          st.hover = { px: pt.px, py: pt.py };
        }
      });
    }

    function init() {
      if (!sec || !canvas) return;
      bind();
      st.guide = host.save.settings.traceGuide !== false;
      st.seed = nextSeed();
      bridge.reset({ seed: st.seed, scenario: 'course', course: 'vowel-first', ch: 'ㅏ' });
      st.S = bridge.state();
      root.__GA_TRACE__ = bridge;
      root.__TRACE_VIEW__ = {
        layout() {
          const r = canvas.getBoundingClientRect();
          const m = st.m;
          return { left: r.left, top: r.top, ox: r.left + m.ox, oy: r.top + m.oy, s: m.s, w: m.w, h: m.h };
        },
        state: () => st,
        selectGlyph,
        setCourse,
        summary,
        onSettingsChange,
        resetProgress,
      };
      root.__GA_TRACE_READY__ = true;
    }

    return {
      init,
      enter,
      leave,
      onLocale,
      onKey,
      frame,
      summary,
      theme: () => course().theme,
      selectGlyph,
      setCourse,
      onSettingsChange,
      resetProgress,
      current: () => ({ ch: st.ch, course: st.courseId }),
      isActive: () => st.active,
    };
  }

  root.GarakTraceView = { create: createTraceView };
})(typeof window !== 'undefined' ? window : globalThis);
