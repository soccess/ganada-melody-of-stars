// 글쇠 줄세우기 — view / controller for arranging randomly scattered Hangul tiles in canonical order.
// Draws purely from SORT_RULES state; tap/click, drag-and-drop and keyboard all go through __GA_SORT__.
(function (root) {
  'use strict';
  const Garak = root.Garak;
  const H = root.HANGUL;
  const R = root.SORT_RULES;
  const { $, $$, esc, ICONS, on, restartAnim, ripple } = Garak.dom;
  if (!Garak || !H || !R) throw new Error('Garak, HANGUL and SORT_RULES must load before sort.js');

  const THEME_FOR_SET = {
    'cons-plain': 'dawn',
    'vowels-plain': 'jade',
    'cons-all': 'violet',
    'vowels-all': 'sunset',
    'jamo-40': 'aurora',
    syllables: 'gold',
  };

  function createSortView(host) {
    const t = host.t;
    const bridge = root.createSortBridge(R);

    const sec = $('#screen-sort');
    const el = {
      setTitle: $('#sort-set-title'),
      totalCleared: $('#sort-total-cleared'),
      totalStars: $('#sort-total-stars'),
      localeLabel: $('#btn-sort-locale-label'),
      sound: $('#btn-sort-sound'),
      setChips: $('#sort-set-chips'),
      countChips: $('#sort-count-chips'),
      progress: $('#sort-progress'),
      streak: $('#sort-streak'),
      slots: $('#sort-slots'),
      tray: $('#sort-tray'),
      trayWrap: $('#sort-tray-wrap'),
      coach: $('#sort-coach'),
      hintBox: $('#sort-hint-box'),
      checkBtn: $('#btn-sort-check'),
      hintBtn: $('#btn-sort-hint'),
      shuffleBtn: $('#btn-sort-shuffle'),
      resetBtn: $('#btn-sort-reset'),
      newBtn: $('#btn-sort-new'),
      done: $('#sort-done'),
      ghost: $('#sort-drag-ghost'),
    };

    const st = {
      active: false,
      setId: 'mixed',
      count: 5,
      S: null,
      seed: 1,
      streak: 0,
      lastImproved: false,
      coachTone: '',
      drag: null,
    };

    // -------------------------------------------------------------------------
    // Save helpers
    // -------------------------------------------------------------------------
    function sortSave() {
      const sv = host.save;
      if (!sv.sort || typeof sv.sort !== 'object') {
        sv.sort = { cleared: 0, stars: 0, bestStreak: 0, bestPoints: 0 };
      }
      return sv.sort;
    }
    function summary() {
      const sv = sortSave();
      return {
        cleared: Number(sv.cleared) || 0,
        stars: Number(sv.stars) || 0,
        bestStreak: Number(sv.bestStreak) || 0,
        bestPoints: Number(sv.bestPoints) || 0,
      };
    }

    // -------------------------------------------------------------------------
    // Helpers
    // -------------------------------------------------------------------------
    function currentTheme() {
      const actual = st.S ? st.S.setId : st.setId === 'mixed' ? 'cons-plain' : st.setId;
      return THEME_FOR_SET[actual] || 'dawn';
    }
    function nextSeed() {
      if (host && typeof host.freshSeed === 'function') return host.freshSeed();
      return ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0) || 1;
    }
    function setName(id) {
      if (id === 'mixed') return t('sort.setMixed');
      const sylMap = {
        'syl-cho': 'sort.set.sylCho',
        'syl-jung': 'sort.set.sylJung',
        'syl-jong': 'sort.set.sylJong',
        'syl-mix': 'sort.set.sylMix',
      };
      if (sylMap[id]) return t(sylMap[id]);
      return t('sets.' + id + '.name');
    }
    function setShort(id) {
      if (id === 'mixed') return t('sort.setMixedShort');
      const map = {
        'cons-plain': 'sort.set.consPlain',
        'vowels-plain': 'sort.set.vowelsPlain',
        'cons-all': 'sort.set.consAll',
        'vowels-all': 'sort.set.vowelsAll',
        'jamo-40': 'sort.set.jamo40',
        syllables: 'sort.set.syllables',
        'syl-cho': 'sort.set.sylChoShort',
        'syl-jung': 'sort.set.sylJungShort',
        'syl-jong': 'sort.set.sylJongShort',
        'syl-mix': 'sort.set.sylMixShort',
      };
      return t(map[id] || 'sort.setMixedShort');
    }
    function renderHintBox(info) {
      if (!el.hintBox) return;
      if (!info || (!info.chunk.length && !info.similar.length)) {
        el.hintBox.hidden = true;
        el.hintBox.innerHTML = '';
        return;
      }
      const axisKey = info.axis === 'cho' ? 'sort.axis.cho' : info.axis === 'jung' ? 'sort.axis.jung' : info.axis === 'jong' ? 'sort.axis.jong' : 'sort.axis.order';
      const chunkHtml = (info.chunk || [])
        .map((it) => '<span class="so-h-chip' + (it.target ? ' is-target' : '') + '"><b>' + esc(it.ch) + '</b>' + (it.target ? '<i aria-hidden="true">★</i>' : '') + '</span>')
        .join('<span class="so-h-sep" aria-hidden="true">›</span>');
      const simHtml = info.similar && info.similar.length
        ? '<div class="so-h-row"><span class="so-h-label">' + esc(t('hint.similarLabel')) + '</span><div class="so-h-chips">' +
          '<span class="so-h-chip is-target"><b>' + esc(info.ch) + '</b><i aria-hidden="true">★</i></span>' +
          info.similar.map((ch) => '<span class="so-h-chip similar"><b>' + esc(ch) + '</b></span>').join('<span class="so-h-dot" aria-hidden="true">·</span>') +
          '</div></div>'
        : '';
      el.hintBox.innerHTML =
        '<div class="so-h-row"><span class="so-h-label">' + esc(t(axisKey)) + '</span><div class="so-h-chips">' + chunkHtml + '</div></div>' +
        simHtml;
      el.hintBox.hidden = false;
    }
    function syncSoundBtn() {
      if (!el.sound) return;
      el.sound.innerHTML = host.save.settings.muted ? ICONS.soundOff : ICONS.soundOn;
      el.sound.setAttribute('aria-label', t('aria.sound'));
      el.sound.setAttribute('title', t('aria.sound'));
    }
    function setCoach(text, tone) {
      if (!el.coach) return;
      st.coachTone = tone || '';
      el.coach.textContent = text;
      el.coach.dataset.tone = st.coachTone;
      el.coach.classList.add('show');
    }
    function labelOf(ch) {
      const info = H.lookup(ch);
      if (!info) return ch;
      if (host.locale() === 'ko') return info.group === 'vowel' ? info.spoken || ch : info.name || info.spoken || ch;
      return info.roman || info.spoken || ch;
    }
    function tileById(id) {
      return st.S ? R.helpers.tileById(st.S, id) : null;
    }
    function buzz(pat) {
      try {
        if (navigator.vibrate) navigator.vibrate(pat);
      } catch (err) {
        /* optional */
      }
    }
    function playWinSweep(chars) {
      chars.forEach((_, i) => {
        setTimeout(() => {
          if (!st.active) return;
          host.audio.place(i, Math.min(i, 6));
        }, Math.min(i * 95, 950));
      });
    }

    // -------------------------------------------------------------------------
    // Round lifecycle
    // -------------------------------------------------------------------------
    function newRound(opts) {
      const o = opts || {};
      if (o.setId && R.constants.SET_IDS.includes(o.setId)) st.setId = o.setId;
      if (o.count != null && R.constants.COUNTS.includes(Number(o.count))) st.count = Number(o.count);
      st.seed = o.seed != null ? (Number(o.seed) >>> 0) || 1 : nextSeed();
      bridge.reset({ seed: st.seed, setId: st.setId, count: st.count });
      st.S = bridge.state();
      st.lastImproved = false;
      hideDone();
      renderHintBox(null);
      renderAll(true);
      setCoach(t('sort.coach.start', { n: st.S.count }), '');
      if (o.speak !== false) {
        host.announce(t('sort.tts.start', { set: setName(st.S.setId), n: st.S.count }));
      }
    }

    // -------------------------------------------------------------------------
    // Rendering
    // -------------------------------------------------------------------------
    function renderHead() {
      const sum = summary();
      if (el.setTitle) el.setTitle.textContent = st.S ? setName(st.S.setId) : setName(st.setId);
      if (el.totalCleared) el.totalCleared.textContent = String(sum.cleared);
      if (el.totalStars) el.totalStars.textContent = String(sum.stars);
      if (el.localeLabel) el.localeLabel.textContent = host.locale() === 'ko' ? 'EN' : '한';
      syncSoundBtn();
    }

    function renderSelectors() {
      if (el.setChips) {
        el.setChips.innerHTML = R.constants.SET_IDS.map((id) => {
          const active = id === st.setId;
          return (
            '<button type="button" class="so-chip' + (active ? ' active' : '') + '" data-sort-set="' + id + '" role="radio" aria-checked="' + (active ? 'true' : 'false') + '">' +
            esc(setShort(id)) +
            '</button>'
          );
        }).join('');
      }
      if (el.countChips) {
        el.countChips.innerHTML = R.constants.COUNTS.map((n) => {
          const active = n === st.count;
          return (
            '<button type="button" class="so-chip num' + (active ? ' active' : '') + '" data-sort-count="' + n + '" role="radio" aria-checked="' + (active ? 'true' : 'false') + '">' +
            esc(t('sort.countLabel', { n })) +
            '</button>'
          );
        }).join('');
      }
    }

    function renderBoard() {
      const S = st.S;
      if (!S || !el.slots || !el.tray) return;

      let filled = 0;
      for (const sl of S.slots) if (sl.tileId !== null) filled++;
      if (el.progress) el.progress.textContent = t('sort.progress', { filled, total: S.count });
      if (el.streak) {
        el.streak.hidden = st.streak < 2;
        if (st.streak >= 2) el.streak.textContent = t('sort.streak', { n: st.streak });
      }

      // Sequence slots (top row)
      el.slots.style.setProperty('--sort-cols', String(Math.min(S.count, S.count <= 7 ? S.count : 5)));
      el.slots.innerHTML = S.slots
        .map((sl, i) => {
          const tile = sl.tileId ? tileById(sl.tileId) : null;
          const hinted = !!tile && S.hintTileId === tile.id;
          const cls =
            'so-slot' +
            (tile ? ' filled' : ' empty') +
            (sl.locked ? ' locked' : '') +
            (sl.wrong ? ' wrong' : '') +
            (hinted ? ' hinted' : '');
          const aria = tile
            ? t(sl.locked ? 'sort.aria.slotLocked' : sl.wrong ? 'sort.aria.slotWrong' : 'sort.aria.slotFilled', { n: i + 1, ch: tile.ch, name: labelOf(tile.ch) })
            : t('sort.aria.slotEmpty', { n: i + 1 });
          return (
            '<button type="button" class="' + cls + '" data-slot="' + i + '"' +
            (tile ? ' data-tile-id="' + esc(tile.id) + '"' : '') +
            (sl.locked ? ' aria-disabled="true"' : '') +
            ' aria-label="' + esc(aria) + '">' +
            '<span class="so-slot-num" aria-hidden="true">' + (i + 1) + '</span>' +
            '<span class="so-slot-glyph" aria-hidden="true">' + (tile ? esc(tile.ch) : '✧') + '</span>' +
            (sl.locked ? '<span class="so-slot-mark ok" aria-hidden="true">✓</span>' : sl.wrong ? '<span class="so-slot-mark bad" aria-hidden="true">!</span>' : '') +
            '</button>'
          );
        })
        .join('');

      // Scattered tray (bottom pool)
      if (!S.trayOrder.length) {
        el.tray.innerHTML = '<p class="so-tray-empty">' + esc(t('sort.trayEmpty')) + '</p>';
      } else {
        el.tray.innerHTML = S.trayOrder
          .map((id) => {
            const tile = tileById(id);
            const hinted = S.hintTileId === id;
            const aria = t('sort.aria.tile', { ch: tile.ch, name: labelOf(tile.ch) });
            return (
              '<button type="button" class="so-tile' + (hinted ? ' hinted' : '') + '" data-tile="' + esc(id) + '" aria-label="' + esc(aria) + '">' +
              '<span class="so-tile-glyph" aria-hidden="true">' + esc(tile.ch) + '</span>' +
              (hinted ? '<span class="so-tile-star" aria-hidden="true">★</span>' : '') +
              '</button>'
            );
          })
          .join('');
      }

      // Controls state
      const allIn = R.helpers.allFilled(S);
      if (el.checkBtn) {
        el.checkBtn.disabled = S.finished || !allIn;
        el.checkBtn.classList.toggle('ready', !S.finished && allIn);
      }
      if (el.hintBtn) el.hintBtn.disabled = S.finished;
      if (el.shuffleBtn) el.shuffleBtn.disabled = S.finished || S.trayOrder.length < 2;
      if (el.resetBtn) el.resetBtn.disabled = S.finished || !S.slots.some((sl) => sl.tileId !== null && !sl.locked);
    }

    function hideDone() {
      if (!el.done) return;
      el.done.hidden = true;
      el.done.classList.remove('show');
      el.done.innerHTML = '';
    }

    function renderDone(r) {
      if (!el.done) return;
      const starsHtml = [0, 1, 2]
        .map((i) => '<span class="td-star' + (i < r.stars ? ' on' : '') + '" style="--i:' + i + '">' + ICONS.star + '</span>')
        .join('');
      const seq = r.answer.map((ch) => '<span class="so-done-ch">' + esc(ch) + '</span>').join('<span class="so-done-sep" aria-hidden="true">›</span>');
      el.done.innerHTML =
        '<div class="td-card so-done-card">' +
        '<div class="td-stars" aria-hidden="true">' + starsHtml + '</div>' +
        '<p class="td-kicker">' + esc(t('sort.done.kicker')) + '</p>' +
        '<h3 class="td-title">' + esc(t('sort.done.title')) + '</h3>' +
        '<div class="so-done-seq" aria-label="' + esc(r.answer.join(' ')) + '">' + seq + '</div>' +
        '<p class="td-msg">' + esc(t('sort.done.msg' + r.stars)) + '</p>' +
        '<div class="td-meta">' +
        '<span class="td-chip">' + esc(t('sort.done.points', { n: host.fmt(r.points) })) + '</span>' +
        '<span class="td-chip">' + esc(t('sort.done.checks', { n: r.checks })) + '</span>' +
        (r.hints > 0 ? '<span class="td-chip soft">' + esc(t('sort.done.hints', { n: r.hints })) + '</span>' : '') +
        (st.lastImproved ? '<span class="td-chip gold">' + esc(t('sort.done.record')) + '</span>' : '') +
        '</div>' +
        '<div class="td-actions">' +
        '<button type="button" class="btn ghost" data-so-done="home">' + esc(t('actions.home')) + '</button>' +
        '<button type="button" class="btn primary" data-so-done="next">' + '<span>' + esc(t('sort.nextProblem')) + '</span><span class="t-svg" aria-hidden="true">' + ICONS.arrow + '</span></button>' +
        '</div>' +
        '</div>';
      el.done.hidden = false;
      el.done.classList.remove('show');
      void el.done.offsetWidth;
      el.done.classList.add('show');
    }

    function renderAll(syncTheme) {
      renderHead();
      renderSelectors();
      renderBoard();
      if (syncTheme) host.syncAudio();
    }

    // -------------------------------------------------------------------------
    // Result handling
    // -------------------------------------------------------------------------
    function handleEvents(res) {
      if (!res || !Array.isArray(res.events)) return;
      for (const ev of res.events) {
        if (ev.kind === 'pick') {
          host.audio.sortPick(ev.slot);
          buzz(8);
          if (R.helpers.allFilled(st.S)) setCoach(t('sort.coach.readyCheck'), 'info');
          else setCoach(t('sort.coach.picked', { ch: ev.ch, n: ev.slot + 1 }), '');
        } else if (ev.kind === 'unplace') {
          host.audio.sortReturn();
          setCoach(t('sort.coach.returned', { ch: ev.ch }), '');
        } else if (ev.kind === 'place' || ev.kind === 'swap') {
          host.audio.sortPick(ev.kind === 'place' ? ev.slot : ev.b);
          buzz(8);
          if (R.helpers.allFilled(st.S)) setCoach(t('sort.coach.readyCheck'), 'info');
        } else if (ev.kind === 'shuffle') {
          host.audio.click();
          setCoach(t('sort.coach.shuffled'), '');
        } else if (ev.kind === 'reset') {
          host.audio.back();
          setCoach(t('sort.coach.start', { n: st.S.count }), '');
        } else if (ev.kind === 'hint') {
          host.audio.hint();
          renderHintBox(ev);
          const axisLabel = ev.axis === 'cho' ? t('sort.axis.cho') : ev.axis === 'jung' ? t('sort.axis.jung') : ev.axis === 'jong' ? t('sort.axis.jong') : t('sort.axis.order');
          if (ev.step === 1) {
            const msg = t('sort.coach.hint1Axis', { axis: axisLabel, ch: ev.ch, n: ev.slot + 1 });
            setCoach(msg, 'tip');
            host.speakNow(msg, { force: false });
          } else {
            const msg = t('sort.coach.hint2', { ch: ev.ch, n: ev.slot + 1 });
            setCoach(msg, 'good');
            host.speakNow(msg, { force: false });
          }
        } else if (ev.kind === 'checked') {
          host.audio.sortCheck(false);
          buzz([12, 30, 12]);
          const msg = t('sort.coach.wrong', { ok: ev.correctCount, wrong: ev.wrongSlots.length });
          setCoach(msg, 'warn');
          host.speakNow(msg, { force: false });
        } else if (ev.kind === 'win') {
          const r = ev.result;
          const sv = sortSave();
          st.lastImproved = r.points > (Number(sv.bestPoints) || 0);
          sv.cleared = (Number(sv.cleared) || 0) + 1;
          sv.stars = (Number(sv.stars) || 0) + r.stars;
          sv.bestPoints = Math.max(Number(sv.bestPoints) || 0, r.points);
          if (r.stars === 3) {
            st.streak++;
            sv.bestStreak = Math.max(Number(sv.bestStreak) || 0, st.streak);
          } else {
            st.streak = 0;
          }
          host.persist();
          host.audio.sortCheck(true);
          playWinSweep(r.answer);
          buzz([16, 40, 26]);
          if (!host.getCalm() && host.particles) {
            const fx = host.fxColors();
            const cx = root.innerWidth / 2;
            const cy = root.innerHeight * 0.42;
            host.particles.ring(cx, cy, { color: fx.ring, size: Math.min(root.innerWidth, root.innerHeight) * 0.48, life: 0.9, width: 3 });
            host.particles.burst(cx, cy, { colors: fx.colors, count: 24 + r.stars * 8, speed: [120, 420], life: [0.55, 1.2], size: [2.5, 6.5], grav: 80 });
          }
          renderDone(r);
          renderHintBox(null);
          setCoach(t('sort.coach.win', { stars: r.stars }), 'good');
          host.announce(t('sort.tts.win', { seq: r.answer.map((ch) => host.speechOf(ch)).join(', '), stars: r.stars }));
        }
      }
      renderHead();
      renderBoard();
      if (st.S && !st.S.hintTileId && !res.events.some((e) => e.kind === 'hint')) renderHintBox(null);
      if (res.events.some((e) => e.kind === 'checked')) {
        $$('.so-slot.wrong', el.slots).forEach((btn) => restartAnim(btn, 'shake-it'));
      }
    }

    function runAction(action) {
      if (!st.active || !st.S) return null;
      host.unlockAudio();
      const res = bridge.step(action);
      if (res && res.ok) {
        st.S = bridge.state();
        handleEvents(res);
      }
      return res;
    }

    // -------------------------------------------------------------------------
    // Pointer drag-and-drop (tray <-> slots, slot <-> slot swap) + tap fallback
    // -------------------------------------------------------------------------
    function dropTargetAt(x, y) {
      const hit = document.elementFromPoint(x, y);
      if (!(hit instanceof Element)) return null;
      const slotEl = hit.closest('.so-slot');
      if (slotEl && el.slots && el.slots.contains(slotEl)) {
        const idx = Number(slotEl.dataset.slot);
        if (st.S && st.S.slots[idx] && !st.S.slots[idx].locked) return { kind: 'slot', slot: idx, el: slotEl };
      }
      const trayEl = hit.closest('#sort-tray-wrap');
      if (trayEl) return { kind: 'tray', el: trayEl };
      return null;
    }
    function clearDropHover() {
      $$('.drop-hover', sec).forEach((n) => n.classList.remove('drop-hover'));
    }
    function onBoardPointerDown(ev) {
      if (!st.active || !st.S || st.S.finished || host.modalOpen()) return;
      if (ev.pointerType === 'mouse' && ev.button !== 0) return;
      if (st.drag) return; // single-pointer drag (palm rejection)
      const tileEl = ev.target instanceof Element ? ev.target.closest('.so-tile') : null;
      const slotEl = ev.target instanceof Element ? ev.target.closest('.so-slot') : null;
      let tileId = null;
      let fromSlot = -1;
      if (tileEl && el.tray && el.tray.contains(tileEl)) {
        tileId = tileEl.dataset.tile;
      } else if (slotEl && el.slots && el.slots.contains(slotEl)) {
        const idx = Number(slotEl.dataset.slot);
        const sl = st.S.slots[idx];
        if (!sl || sl.locked || !sl.tileId) return;
        tileId = sl.tileId;
        fromSlot = idx;
      } else return;
      const tile = tileById(tileId);
      if (!tile) return;
      host.unlockAudio();
      if (host.audio && typeof host.audio.sortTouch === 'function') host.audio.sortTouch();
      st.drag = {
        pointerId: ev.pointerId,
        tileId,
        ch: tile.ch,
        fromSlot,
        sx: ev.clientX,
        sy: ev.clientY,
        moved: false,
      };
    }
    function onWindowPointerMove(ev) {
      const d = st.drag;
      if (!d || ev.pointerId !== d.pointerId) return;
      const dist = Math.hypot(ev.clientX - d.sx, ev.clientY - d.sy);
      if (!d.moved && dist > 8) {
        d.moved = true;
        if (el.ghost) {
          el.ghost.textContent = d.ch;
          el.ghost.hidden = false;
        }
      }
      if (d.moved) {
        if (ev.cancelable) ev.preventDefault();
        if (el.ghost) {
          el.ghost.style.left = ev.clientX + 'px';
          el.ghost.style.top = ev.clientY + 'px';
        }
        clearDropHover();
        const tgt = dropTargetAt(ev.clientX, ev.clientY);
        if (tgt && tgt.el) tgt.el.classList.add('drop-hover');
      }
    }
    function onWindowPointerUp(ev) {
      const d = st.drag;
      if (!d || ev.pointerId !== d.pointerId) return;
      st.drag = null;
      if (el.ghost) el.ghost.hidden = true;
      clearDropHover();
      if (!st.active || !st.S || st.S.finished) return;
      if (!d.moved) {
        // Simple tap/click: tray -> next empty slot; placed slot -> back to tray.
        if (d.fromSlot < 0) runAction({ type: 'pick', tileId: d.tileId });
        else runAction({ type: 'unplace', slot: d.fromSlot });
        return;
      }
      const tgt = dropTargetAt(ev.clientX, ev.clientY);
      if (!tgt) return;
      if (tgt.kind === 'slot') {
        runAction({ type: 'place', tileId: d.tileId, slot: tgt.slot });
      } else if (tgt.kind === 'tray' && d.fromSlot >= 0) {
        runAction({ type: 'unplace', slot: d.fromSlot });
      }
    }
    function onWindowPointerCancel(ev) {
      if (st.drag && ev.pointerId === st.drag.pointerId) {
        st.drag = null;
        if (el.ghost) el.ghost.hidden = true;
        clearDropHover();
      }
    }

    // -------------------------------------------------------------------------
    // Enter / leave / locale / keyboard
    // -------------------------------------------------------------------------
    function enter(desc) {
      st.active = true;
      const d = desc || {};
      newRound({ setId: d.setId || st.setId, count: d.count || st.count, seed: d.seed });
    }
    function leave() {
      st.active = false;
      st.drag = null;
      if (el.ghost) el.ghost.hidden = true;
      clearDropHover();
      host.cancelSpeech();
      hideDone();
    }
    function onLocale() {
      if (!el.setTitle) return;
      renderAll(false);
      if (st.S && st.S.finished && st.S.result && el.done && !el.done.hidden) renderDone(st.S.result);
      else if (st.S) setCoach(t('sort.coach.start', { n: st.S.count }), st.coachTone);
    }
    function onKey(ev) {
      if (!st.active || host.modalOpen()) return false;
      const k = ev.key;
      if (k === 'Escape') {
        ev.preventDefault();
        host.goHome();
        return true;
      }
      if (k === 'h' || k === 'H') {
        ev.preventDefault();
        runAction({ type: 'hint' });
        return true;
      }
      if (k === 'n' || k === 'N') {
        ev.preventDefault();
        host.audio.click();
        newRound();
        return true;
      }
      if (k === 'c' || k === 'C') {
        if (st.S && R.helpers.allFilled(st.S) && !st.S.finished) {
          ev.preventDefault();
          runAction({ type: 'check' });
          return true;
        }
      }
      if (k === 'r' || k === 'R') {
        ev.preventDefault();
        host.replaySpeech();
        return true;
      }
      if (k === 'm' || k === 'M') {
        ev.preventDefault();
        host.toggleSound();
        return true;
      }
      return false;
    }

    function bind() {
      if (!sec) return;
      on($('#btn-sort-back'), 'click', (ev) => {
        ripple(ev.currentTarget, ev);
        host.audio.back();
        host.goHome();
      });
      on($('#btn-sort-locale'), 'click', (ev) => {
        ripple(ev.currentTarget, ev);
        host.audio.click();
        host.cycleLocale();
      });
      on($('#btn-sort-a11y'), 'click', (ev) => {
        ripple(ev.currentTarget, ev);
        host.audio.click();
        host.openA11y();
      });
      on($('#btn-sort-sound'), 'click', (ev) => {
        ripple(ev.currentTarget, ev);
        host.unlockAudio();
        host.toggleSound();
      });
      on(el.setChips, 'click', (ev) => {
        const b = ev.target instanceof Element ? ev.target.closest('[data-sort-set]') : null;
        if (!b) return;
        ripple(b, ev);
        host.unlockAudio();
        host.audio.click();
        newRound({ setId: b.dataset.sortSet });
      });
      on(el.countChips, 'click', (ev) => {
        const b = ev.target instanceof Element ? ev.target.closest('[data-sort-count]') : null;
        if (!b) return;
        ripple(b, ev);
        host.unlockAudio();
        host.audio.click();
        newRound({ count: Number(b.dataset.sortCount) });
      });
      on(el.checkBtn, 'click', (ev) => {
        ripple(ev.currentTarget, ev);
        runAction({ type: 'check' });
      });
      on(el.hintBtn, 'click', (ev) => {
        ripple(ev.currentTarget, ev);
        runAction({ type: 'hint' });
      });
      on(el.shuffleBtn, 'click', (ev) => {
        ripple(ev.currentTarget, ev);
        runAction({ type: 'shuffle' });
      });
      on(el.resetBtn, 'click', (ev) => {
        ripple(ev.currentTarget, ev);
        runAction({ type: 'reset' });
      });
      on(el.newBtn, 'click', (ev) => {
        ripple(ev.currentTarget, ev);
        host.unlockAudio();
        host.audio.click();
        newRound();
      });
      on(el.done, 'click', (ev) => {
        const b = ev.target instanceof Element ? ev.target.closest('[data-so-done]') : null;
        if (!b) return;
        ripple(b, ev);
        host.audio.click();
        if (b.dataset.soDone === 'home') host.goHome();
        else newRound();
      });
      // Prevent default double-handling with click when pointer handles tap/drag.
      if (el.slots) {
        el.slots.addEventListener('pointerdown', onBoardPointerDown);
        el.slots.addEventListener('click', (ev) => {
          // Allow keyboard Enter/Space activation (ev.detail === 0).
          if (ev.detail !== 0) return;
          const b = ev.target instanceof Element ? ev.target.closest('[data-slot]') : null;
          if (b) runAction({ type: 'unplace', slot: Number(b.dataset.slot) });
        });
      }
      if (el.tray) {
        el.tray.addEventListener('pointerdown', onBoardPointerDown);
        el.tray.addEventListener('click', (ev) => {
          if (ev.detail !== 0) return;
          const b = ev.target instanceof Element ? ev.target.closest('[data-tile]') : null;
          if (b) runAction({ type: 'pick', tileId: b.dataset.tile });
        });
      }
      root.addEventListener('pointermove', onWindowPointerMove, { passive: false });
      root.addEventListener('pointerup', onWindowPointerUp);
      root.addEventListener('pointercancel', onWindowPointerCancel);
    }

    function init() {
      if (!sec) return;
      bind();
      st.seed = nextSeed();
      bridge.reset({ seed: st.seed, setId: st.setId, count: st.count });
      st.S = bridge.state();
      root.__GA_SORT__ = bridge;
      root.__SORT_VIEW__ = { state: () => st, newRound, summary };
      root.__GA_SORT_READY__ = true;
    }

    return {
      init,
      enter,
      leave,
      onLocale,
      onKey,
      summary,
      theme: currentTheme,
      isActive: () => st.active,
      newRound,
    };
  }

  root.GarakSortView = { create: createSortView };
})(typeof window !== 'undefined' ? window : globalThis);
