// 가락 엔진 — procedural AudioDirector: generative pentatonic music + pentatonic SFX chimes.
// Pure Web Audio, zero audio files. Every method is safe to call before the AudioContext exists.
(function (root) {
  'use strict';
  const Garak = (root.Garak = root.Garak || {});
  const { Rng, clamp } = Garak.core;

  const MUSIC = {
    dawn: { root: 62, mode: 'major', bpm: 76, pad: 0.05, pluck: 0.05 },
    jade: { root: 64, mode: 'major', bpm: 80, pad: 0.048, pluck: 0.052 },
    violet: { root: 61, mode: 'minor', bpm: 72, pad: 0.052, pluck: 0.048 },
    sunset: { root: 65, mode: 'minor', bpm: 78, pad: 0.05, pluck: 0.05 },
    aurora: { root: 57, mode: 'minor', bpm: 70, pad: 0.055, pluck: 0.046 },
    gold: { root: 67, mode: 'major', bpm: 84, pad: 0.05, pluck: 0.054 },
  };
  const SCALES = {
    major: [0, 2, 4, 5, 7, 9, 11],
    minor: [0, 2, 3, 5, 7, 8, 10],
  };
  const PENTA = {
    major: [0, 2, 4, 7, 9],
    minor: [0, 3, 5, 7, 10],
  };
  const PROGRESSION = {
    major: [0, 5, 3, 4],
    minor: [0, 5, 2, 6],
  };
  const ARP_PATTERNS = {
    1: [0, 6, 10, 14],
    2: [0, 2, 4, 6, 8, 10, 12, 14],
    3: [0, 1, 2, 4, 5, 6, 8, 9, 10, 12, 13, 14],
  };

  const midiToFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);

  class AudioDirector {
    constructor(options) {
      const o = options || {};
      this.ctx = null;
      this.master = null;
      this.musicBus = null;
      this.sfxBus = null;
      this.reverbIn = null;
      this.noiseBuffer = null;
      this.muted = !!o.muted;
      this.musicOn = o.musicOn !== false;
      this.sfxOn = o.sfxOn !== false;
      this.vol = { master: 0.85, music: 0.62, sfx: 0.9 };
      this.themeId = 'dawn';
      this.intensity = 1;
      this.playing = false;
      this._timer = null;
      this._step = 0;
      this._bar = 0;
      this._nextTime = 0;
      this._drone = [];
      this._rng = new Rng(777);
      this._duck = 1;
    }

    ensure() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') {
          try {
            this.ctx.resume();
          } catch (err) {
            /* ignore */
          }
        }
        return this.ctx;
      }
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      try {
        this.ctx = new AC();
        this._buildGraph();
      } catch (err) {
        this.ctx = null;
      }
      return this.ctx;
    }

    _buildGraph() {
      const ctx = this.ctx;
      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : this.vol.master;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.knee.value = 22;
      comp.ratio.value = 3;
      comp.attack.value = 0.01;
      comp.release.value = 0.28;
      master.connect(comp);
      comp.connect(ctx.destination);
      this.master = master;

      const musicBus = ctx.createGain();
      musicBus.gain.value = 0;
      musicBus.connect(master);
      this.musicBus = musicBus;

      const sfxBus = ctx.createGain();
      sfxBus.gain.value = this.sfxOn ? 1 : 0;
      sfxBus.connect(master);
      this.sfxBus = sfxBus;

      // reverb send
      const convolver = ctx.createConvolver();
      convolver.buffer = this._makeImpulse(2.8, 2.6);
      const wet = ctx.createGain();
      wet.gain.value = 0.32;
      const reverbIn = ctx.createGain();
      reverbIn.gain.value = 1;
      reverbIn.connect(convolver);
      convolver.connect(wet);
      wet.connect(master);
      this.reverbIn = reverbIn;

      const mSend = ctx.createGain();
      mSend.gain.value = 0.55;
      musicBus.connect(mSend);
      mSend.connect(reverbIn);
      const sSend = ctx.createGain();
      sSend.gain.value = 0.22;
      sfxBus.connect(sSend);
      sSend.connect(reverbIn);

      // reusable noise buffer
      const len = Math.floor(ctx.sampleRate * 1.2);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;
    }

    _makeImpulse(seconds, decay) {
      const ctx = this.ctx;
      const rate = ctx.sampleRate;
      const len = Math.floor(rate * seconds);
      const buf = ctx.createBuffer(2, len, rate);
      for (let ch = 0; ch < 2; ch++) {
        const data = buf.getChannelData(ch);
        for (let i = 0; i < len; i++) {
          const t = i / len;
          data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay) * (i < rate * 0.01 ? i / (rate * 0.01) : 1);
        }
      }
      return buf;
    }

    _now() {
      return this.ctx ? this.ctx.currentTime : 0;
    }

    setMuted(muted) {
      this.muted = !!muted;
      if (this.master) {
        try {
          this.master.gain.setTargetAtTime(this.muted ? 0 : this.vol.master, this._now(), 0.05);
        } catch (err) {
          this.master.gain.value = this.muted ? 0 : this.vol.master;
        }
      }
    }
    setMusicOn(on) {
      this.musicOn = !!on;
      if (!this.musicOn) this._fadeMusic(0, 0.2);
      else if (this.playing && this.musicBus) this._fadeMusic(this._musicLevel(), 0.5);
    }
    setSfxOn(on) {
      this.sfxOn = !!on;
      if (this.sfxBus) this.sfxBus.gain.setTargetAtTime(this.sfxOn ? 1 : 0, this._now(), 0.03);
    }
    _musicLevel() {
      return this.playing && this.musicOn ? this.vol.music * 0.78 * this._duck : 0;
    }
    _fadeMusic(level, time) {
      if (!this.musicBus) return;
      try {
        const g = this.musicBus.gain;
        const now = this._now();
        g.cancelScheduledValues(now);
        g.setValueAtTime(Math.max(0.0001, g.value), now);
        g.linearRampToValueAtTime(Math.max(0.0001, level), now + Math.max(0.05, time));
        if (level <= 0.0001) g.setValueAtTime(0, now + Math.max(0.05, time) + 0.01);
      } catch (err) {
        /* ignore */
      }
    }
    setIntensity(level) {
      const lvl = clamp(Math.round(level), 1, 3);
      this.intensity = lvl;
    }

    // ---- music -------------------------------------------------------------
    setTheme(themeId) {
      if (!MUSIC[themeId]) return;
      if (this.themeId === themeId) return;
      this.themeId = themeId;
      if (this.playing) this.startMusic(themeId, true);
    }
    startMusic(themeId, restart) {
      if (themeId && MUSIC[themeId]) this.themeId = themeId;
      const ctx = this.ensure();
      if (!ctx) return;
      if (this._timer) {
        clearInterval(this._timer);
        this._timer = null;
      }
      this._stopDrone(restart ? 0.15 : 0.4);
      this.playing = true;
      this._step = 0;
      this._bar = 0;
      this._nextTime = ctx.currentTime + 0.12;
      this._startDrone();
      this._fadeMusic(this._musicLevel(), 0.9);
      this._timer = setInterval(() => this._tick(), 60);
      this._tick();
    }
    stopMusic() {
      this.playing = false;
      if (this._timer) {
        clearInterval(this._timer);
        this._timer = null;
      }
      this._fadeMusic(0, 0.4);
      this._stopDrone(0.5);
    }
    pauseMusic() {
      this._fadeMusic(0, 0.25);
    }
    resumeMusic() {
      if (this.playing) {
        this.ensure();
        if (this.ctx) this._nextTime = Math.max(this._nextTime, this.ctx.currentTime + 0.1);
        this._fadeMusic(this._musicLevel(), 0.45);
      }
    }
    _tick() {
      const ctx = this.ctx;
      if (!ctx || !this.playing) return;
      try {
        const cfg = MUSIC[this.themeId] || MUSIC.dawn;
        const stepDur = 60 / cfg.bpm / 2; // eighth notes
        let guard = 0;
        while (this._nextTime < ctx.currentTime + 0.3 && guard < 16) {
          this._scheduleStep(this._step, this._nextTime, stepDur, cfg);
          this._nextTime += stepDur;
          this._step = (this._step + 1) % 16;
          if (this._step === 0) this._bar = (this._bar + 1) % 64;
          guard++;
        }
      } catch (err) {
        /* keep the scheduler alive */
      }
    }
    _startDrone() {
      const ctx = this.ctx;
      if (!ctx) return;
      const cfg = MUSIC[this.themeId] || MUSIC.dawn;
      const now = ctx.currentTime;
      const freqs = [midiToFreq(cfg.root - 24), midiToFreq(cfg.root - 24 + 7)];
      freqs.forEach((f, i) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = f;
        const g = ctx.createGain();
        g.gain.value = 0;
        g.gain.setTargetAtTime(i === 0 ? 0.11 : 0.05, now, 0.8);
        osc.connect(g);
        g.connect(this.musicBus);
        osc.start(now);
        this._drone.push({ osc, g });
      });
    }
    _stopDrone(after) {
      const ctx = this.ctx;
      if (!ctx) return;
      const now = ctx.currentTime;
      const nodes = this._drone;
      this._drone = [];
      for (const n of nodes) {
        try {
          n.g.gain.setTargetAtTime(0, now, 0.12);
          n.osc.stop(now + Math.max(0.4, after + 0.5));
        } catch (err) {
          /* ignore */
        }
      }
    }
    _scheduleStep(step, time, stepDur, cfg) {
      const rng = this._rng;
      const scale = SCALES[cfg.mode];
      const prog = PROGRESSION[cfg.mode];
      const chordDeg = prog[this._bar % prog.length];
      const barDur = stepDur * 16;
      const chordTones = [chordDeg, chordDeg + 2, chordDeg + 4];

      if (step === 0) {
        for (let i = 0; i < chordTones.length; i++) {
          const deg = chordTones[i];
          const midi = cfg.root - 12 + scale[((deg % 7) + 7) % 7] + 12 * Math.floor(deg / 7);
          this._pad(midiToFreq(midi), time, barDur, cfg.pad * (i === 0 ? 1.25 : 0.9), i);
        }
      }

      const lvl = this.intensity;
      const pattern = ARP_PATTERNS[lvl];
      if (pattern.indexOf(step) !== -1) {
        const restChance = lvl === 1 ? 0.22 : lvl === 2 ? 0.12 : 0.05;
        if (!rng.chance(restChance) || step === 0) {
          const pickIndex = Math.floor(rng.next() * 4);
          const offsets = [0, 2, 4, 7];
          const deg = chordDeg + offsets[pickIndex];
          const oct = rng.chance(0.25) ? 2 : 1;
          const midi = cfg.root + scale[((deg % 7) + 7) % 7] + 12 * (oct + Math.floor(deg / 7));
          const accent = step % 8 === 0 ? 1.15 : step % 2 === 0 ? 1 : 0.82;
          this._pluck(midiToFreq(midi), time + rng.next() * 0.008, cfg.pluck * accent, rng.next(), false);
          if (lvl >= 3 && rng.chance(0.3)) {
            const deg2 = chordDeg + 2 + 7 * Math.floor(rng.next() * 2);
            const midi2 = cfg.root + scale[((deg2 % 7) + 7) % 7] + 12 * (oct + Math.floor(deg2 / 7));
            this._pluck(midiToFreq(midi2), time + stepDur * 0.5, cfg.pluck * 0.7, rng.next(), true);
          }
        }
      }
      if (lvl >= 2 && (step === 0 || step === 8)) {
        this._thump(time, step === 0 ? 0.13 : 0.085);
      }
      if (lvl >= 2 && (step === 4 || step === 12) && rng.chance(0.6)) {
        this._noise(time, 0.018, 0.06, 6000, 'highpass');
      }
      if (lvl >= 3 && (step === 4 || step === 12) && rng.chance(0.7)) {
        const deg = chordDeg + [4, 6, 8][Math.floor(rng.next() * 3)];
        const midi = cfg.root + 12 + scale[((deg % 7) + 7) % 7] + 12 * Math.floor(deg / 7);
        this._bell(midiToFreq(midi), time, 0.05, 1.8, this.musicBus);
      }
    }

    // ---- synth voices ------------------------------------------------------
    _pad(freq, time, dur, vol, index) {
      const ctx = this.ctx;
      const out = ctx.createGain();
      out.gain.setValueAtTime(0, time);
      out.gain.linearRampToValueAtTime(vol, time + 1.3);
      out.gain.setValueAtTime(vol, time + Math.max(1.4, dur * 0.85));
      out.gain.linearRampToValueAtTime(0, time + dur + 2.2);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 760;
      filter.Q.value = 0.5;
      out.connect(filter);
      filter.connect(this.musicBus);
      const detunes = index === 1 ? [-5, 6] : index === 2 ? [4, -3] : [-3, 5];
      detunes.forEach((d, i) => {
        const osc = ctx.createOscillator();
        osc.type = i === 0 ? 'triangle' : 'sine';
        osc.frequency.value = freq;
        osc.detune.value = d;
        const g = ctx.createGain();
        g.gain.value = i === 0 ? 0.6 : 0.4;
        osc.connect(g);
        g.connect(out);
        osc.start(time);
        osc.stop(time + dur + 2.4);
      });
    }
    _pluck(freq, time, vol, pan, bright) {
      const ctx = this.ctx;
      const out = ctx.createGain();
      out.gain.setValueAtTime(0.0001, time);
      out.gain.linearRampToValueAtTime(vol, time + 0.008);
      out.gain.exponentialRampToValueAtTime(0.0001, time + (bright ? 0.6 : 0.95));
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(bright ? 3400 : 2600, time);
      filter.frequency.exponentialRampToValueAtTime(700, time + 0.8);
      filter.Q.value = 1.2;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      osc.detune.setValueAtTime(16, time);
      osc.detune.linearRampToValueAtTime(0, time + 0.085);
      const osc2 = ctx.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.value = freq * 2.002;
      const g2 = ctx.createGain();
      g2.gain.value = 0.16;
      osc.connect(filter);
      osc2.connect(g2);
      g2.connect(filter);
      filter.connect(out);
      let tail = out;
      if (ctx.createStereoPanner) {
        const p = ctx.createStereoPanner();
        p.pan.value = (pan || 0.5) * 1.3 - 0.65;
        out.connect(p);
        tail = p;
      }
      tail.connect(this.musicBus);
      osc.start(time);
      osc2.start(time);
      osc.stop(time + 1.05);
      osc2.stop(time + 1.05);
    }
    _bell(freq, time, vol, decay, destination) {
      const ctx = this.ctx;
      const dest = destination || this.sfxBus;
      const partials = [
        { m: 1, a: 1, d: 1 },
        { m: 2.005, a: 0.32, d: 0.62 },
        { m: 3.01, a: 0.16, d: 0.42 },
        { m: 4.22, a: 0.07, d: 0.28 },
      ];
      for (const p of partials) {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq * p.m;
        const g = ctx.createGain();
        const life = decay * p.d;
        g.gain.setValueAtTime(0.0001, time);
        g.gain.linearRampToValueAtTime(vol * p.a, time + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, time + life);
        osc.connect(g);
        g.connect(dest);
        osc.start(time);
        osc.stop(time + life + 0.05);
      }
    }
    _thump(time, vol) {
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(128, time);
      osc.frequency.exponentialRampToValueAtTime(46, time + 0.22);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(vol, time + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, time + 0.34);
      osc.connect(g);
      g.connect(this.musicBus);
      osc.start(time);
      osc.stop(time + 0.4);
    }
    _noise(time, vol, dur, freq, type, destination) {
      const ctx = this.ctx;
      if (!this.noiseBuffer) return;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = type || 'bandpass';
      filter.frequency.value = freq || 1200;
      filter.Q.value = 0.8;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(vol, time + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(destination || this.sfxBus);
      src.start(time, Math.random() * 0.4);
      src.stop(time + dur + 0.05);
    }
    _noiseSweep(time, vol, dur, fStart, fEnd, type, q, attack, destination) {
      const ctx = this.ctx;
      if (!this.noiseBuffer) return;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = type || 'bandpass';
      const sFreq = Math.max(80, fStart || 1600);
      const eFreq = Math.max(80, fEnd || sFreq);
      filter.frequency.setValueAtTime(sFreq, time);
      filter.frequency.exponentialRampToValueAtTime(eFreq, time + Math.max(0.015, dur));
      filter.Q.value = q == null ? 1.4 : q;
      const g = ctx.createGain();
      const atk = Math.min(dur * 0.45, Math.max(0.003, attack == null ? 0.008 : attack));
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(Math.max(0.0002, vol), time + atk);
      g.gain.exponentialRampToValueAtTime(0.0001, time + Math.max(atk + 0.01, dur));
      src.connect(filter);
      filter.connect(g);
      g.connect(destination || this.sfxBus);
      src.start(time, Math.random() * 0.65);
      src.stop(time + dur + 0.05);
    }

    // ---- SFX ---------------------------------------------------------------
    _ordinalMidi(ordinal) {
      const cfg = MUSIC[this.themeId] || MUSIC.dawn;
      const penta = PENTA[cfg.mode];
      const idx = clamp(Math.floor(ordinal || 0), 0, 19);
      const oct = Math.min(3, Math.floor(idx / 5));
      const semi = penta[idx % 5] + 12 * oct;
      return cfg.root + 12 + semi;
    }
    _sfxReady() {
      const ctx = this.ctx;
      return ctx && this.sfxOn && this.sfxBus ? ctx : null;
    }
    _sfxTone(midi, when, vol, decay, type, slideTo) {
      const ctx = this._sfxReady();
      if (!ctx) return;
      try {
        const t = ctx.currentTime + (when || 0);
        const osc = ctx.createOscillator();
        osc.type = type || 'sine';
        const f = midiToFreq(midi);
        osc.frequency.setValueAtTime(f, t);
        if (slideTo) osc.frequency.exponentialRampToValueAtTime(midiToFreq(slideTo), t + decay);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
        osc.connect(g);
        g.connect(this.sfxBus);
        osc.start(t);
        osc.stop(t + decay + 0.05);
      } catch (err) {
        /* ignore */
      }
    }
    sfx(name, data) {
      const ctx = this._sfxReady();
      if (!ctx) return;
      const d = data || {};
      const now = ctx.currentTime;
      try {
        switch (name) {
          case 'place': {
            const midi = this._ordinalMidi(d.ordinal || 0);
            this._bell(midiToFreq(midi), now, 0.16 + Math.min(12, d.combo || 0) * 0.008, 1.15, this.sfxBus);
            if ((d.combo || 0) >= 3) this._bell(midiToFreq(midi + 12), now + 0.02, 0.05, 0.8, this.sfxBus);
            this._noise(now, 0.02, 0.12, 5200, 'highpass');
            break;
          }
          case 'miss': {
            this._sfxTone(52, 0, 0.2, 0.32, 'sine', 34);
            this._sfxTone(39, 0, 0.12, 0.24, 'triangle', 30);
            this._noise(now, 0.09, 0.2, 380, 'lowpass');
            break;
          }
          case 'hint': {
            const cfg = MUSIC[this.themeId] || MUSIC.dawn;
            const root = cfg.root + 24;
            this._bell(midiToFreq(root + 9), now, 0.09, 1.5, this.sfxBus);
            this._bell(midiToFreq(root + 14), now + 0.1, 0.08, 1.6, this.sfxBus);
            break;
          }
          case 'ui': {
            this._bell(midiToFreq(84), now, 0.045, 0.25, this.sfxBus);
            break;
          }
          case 'back': {
            this._bell(midiToFreq(72), now, 0.05, 0.3, this.sfxBus);
            break;
          }
          case 'hover': {
            this._noise(now, 0.012, 0.05, 4200, 'bandpass');
            break;
          }
          case 'star': {
            const cfg = MUSIC[this.themeId] || MUSIC.dawn;
            const penta = PENTA[cfg.mode];
            const i = clamp(d.i || 0, 0, 8);
            const midi = cfg.root + 24 + penta[i % 5] + 12 * Math.floor(i / 5);
            this._bell(midiToFreq(midi), now, 0.14, 1.5, this.sfxBus);
            break;
          }
          case 'start': {
            const cfg = MUSIC[this.themeId] || MUSIC.dawn;
            const root = cfg.root + 12;
            this._bell(midiToFreq(root), now, 0.1, 1.1, this.sfxBus);
            this._bell(midiToFreq(root + 7), now + 0.12, 0.09, 1.3, this.sfxBus);
            break;
          }
          case 'clear': {
            const cfg = MUSIC[this.themeId] || MUSIC.dawn;
            const penta = PENTA[cfg.mode];
            const steps = d.big ? 10 : 7;
            for (let i = 0; i < steps; i++) {
              const idx = i;
              const midi = cfg.root + 12 + penta[idx % 5] + 12 * Math.floor(idx / 5);
              const t = now + i * 0.075;
              this._bell(midiToFreq(midi), t, 0.12, 1.3, this.sfxBus);
              this._bell(midiToFreq(midi + 12), t, 0.035, 0.8, this.sfxBus);
            }
            this._sfxTone(cfg.root - 12, 0, 0.1, 2.2, 'sine');
            this._noise(now, 0.025, 0.9, 6500, 'highpass');
            break;
          }
          case 'win': {
            const cfg = MUSIC[this.themeId] || MUSIC.dawn;
            const scale = SCALES[cfg.mode];
            const penta = PENTA[cfg.mode];
            for (let i = 0; i < 12; i++) {
              const midi = cfg.root + 12 + penta[i % 5] + 12 * Math.floor(i / 5);
              this._bell(midiToFreq(midi), now + i * 0.085, 0.11, 1.8, this.sfxBus);
            }
            [0, 2, 4, 7].forEach((deg, i) => {
              const midi = cfg.root - 12 + scale[deg % 7] + 12 * Math.floor(deg / 7);
              this._sfxTone(midi, 0.05 + i * 0.04, 0.06, 3.2, 'triangle');
            });
            this._bell(midiToFreq(cfg.root + 36), now + 1.05, 0.12, 2.8, this.sfxBus);
            this._noise(now, 0.03, 1.4, 7000, 'highpass');
            break;
          }
          case 'lose': {
            const cfg = MUSIC[this.themeId] || MUSIC.dawn;
            const scale = SCALES[cfg.mode];
            [7, 4, 2, 0].forEach((deg, i) => {
              const midi = cfg.root - 2 + scale[deg % 7] + 12 * Math.floor(deg / 7);
              this._bell(midiToFreq(midi), now + i * 0.16, 0.11, 1.7, this.sfxBus);
            });
            this._sfxTone(cfg.root - 24, 0.1, 0.12, 1.6, 'sine');
            break;
          }
          case 'deny': {
            this._sfxTone(48, 0, 0.08, 0.12, 'triangle');
            this._sfxTone(45, 0.1, 0.07, 0.16, 'triangle');
            break;
          }
          // 별길 따라쓰기: every finished stroke plays the next note of the theme's scale.
          case 'trace': {
            const cfg = MUSIC[this.themeId] || MUSIC.dawn;
            const penta = PENTA[cfg.mode];
            const kind = d.kind || 'stroke';
            if (kind === 'stroke') {
              const i = clamp(d.ordinal || 0, 0, 12);
              const midi = cfg.root + 12 + penta[i % 5] + 12 * Math.floor(i / 5);
              this._bell(midiToFreq(midi), now, 0.16, 1.5, this.sfxBus);
              this._bell(midiToFreq(midi + 12), now, 0.035, 0.9, this.sfxBus);
              this._noise(now, 0.03, 0.16, 6400, 'highpass');
            } else if (kind === 'spark') {
              const i = clamp(d.ordinal || 0, 0, 8);
              const midi = cfg.root + 24 + penta[i % 5] + 12 * Math.floor(i / 5);
              this._bell(midiToFreq(midi), now, 0.056, 0.26, this.sfxBus);
              this._noiseSweep(now, 0.018, 0.05, 3400 + i * 240, 2600 + i * 200, 'bandpass', 1.6, 0.006);
            } else if (kind === 'start') {
              // Tactile pen/brush touchdown on hanji paper + warm celestial resonance.
              this._sfxTone(cfg.root + 12, 0, 0.145, 0.072, 'sine', cfg.root - 2);
              this._noiseSweep(now, 0.14, 0.068, 2850, 1050, 'bandpass', 1.45, 0.004);
              this._noiseSweep(now + 0.006, 0.055, 0.05, 5200, 3200, 'highpass', 0.9, 0.004);
              this._bell(midiToFreq(cfg.root + 19), now + 0.005, 0.068, 0.34, this.sfxBus);
            } else if (kind === 'touch') {
              // Instant gentle felt-tip paper contact when the finger lands outside the start star.
              this._sfxTone(cfg.root + 7, 0, 0.05, 0.055, 'sine', cfg.root - 3);
              this._noiseSweep(now, 0.085, 0.048, 2100, 920, 'bandpass', 1.35, 0.004);
            } else if (kind === 'write') {
              // Speed- & progress-responsive hanji paper/brush drag friction grain.
              const sp = clamp(d.speed == null ? 0.45 : d.speed, 0, 1);
              const pr = clamp(d.prog == null ? 0.3 : d.prog, 0, 1);
              const dur = 0.052 + sp * 0.036;
              const f0 = 1480 + sp * 1350 + pr * 680;
              const f1 = f0 * (0.76 + sp * 0.18);
              this._noiseSweep(now, 0.052 + sp * 0.065, dur, f0, f1, 'bandpass', 1.8 + sp * 0.7, 0.01);
              this._noiseSweep(now, 0.02 + sp * 0.024, dur * 0.85, 4500 + sp * 1400, 3600 + sp * 1000, 'highpass', 0.8, 0.009);
            } else if (kind === 'lift') {
              // Delicate airy brush lift off the paper mid-stroke.
              this._noiseSweep(now, 0.042, 0.052, 3400, 5400, 'highpass', 0.8, 0.005);
            } else if (kind === 'nudge') {
              // Soft, low and never harsh: a gentle "over here" cue, not a buzzer.
              this._sfxTone(cfg.root - 5, 0.045, 0.06, 0.2, 'triangle');
              this._sfxTone(cfg.root - 8, 0.155, 0.05, 0.24, 'triangle');
            } else if (kind === 'mid') {
              const midi = cfg.root + 19;
              this._bell(midiToFreq(midi), now, 0.1, 0.65, this.sfxBus);
            } else if (kind === 'off') {
              // Very gentle muted tap so drifting off-path is audible without startling.
              this._sfxTone(cfg.root - 10, 0, 0.042, 0.1, 'sine');
              this._noise(now, 0.018, 0.055, 620, 'lowpass');
            } else if (kind === 'done') {
              const stars = clamp(d.stars || 1, 1, 3);
              const notes = 3 + stars * 2;
              for (let i = 0; i < notes; i++) {
                const midi = cfg.root + 12 + penta[i % 5] + 12 * Math.floor(i / 5);
                const at = now + i * 0.085;
                this._bell(midiToFreq(midi), at, 0.13, 1.7, this.sfxBus);
                if (stars === 3 && i === notes - 1) this._bell(midiToFreq(midi + 12), at, 0.08, 2.6, this.sfxBus);
              }
              this._sfxTone(cfg.root - 12, 0.04, 0.09, 2.4, 'sine');
              if (stars >= 2) this._sfxTone(cfg.root, 0.04, 0.05, 3.2, 'triangle');
              this._noise(now, 0.03, 0.95, 7000, 'highpass');
            }
            break;
          }
          default:
            break;
        }
      } catch (err) {
        /* ignore sfx errors */
      }
    }
    place(ordinal, combo) {
      this.sfx('place', { ordinal, combo });
    }
    miss() {
      this.sfx('miss');
    }
    hint() {
      this.sfx('hint');
    }
    clear(big) {
      this.sfx('clear', { big: !!big });
    }
    win() {
      this.sfx('win');
    }
    lose() {
      this.sfx('lose');
    }
    star(i) {
      this.sfx('star', { i });
    }
    click() {
      this.sfx('ui');
    }
    back() {
      this.sfx('back');
    }
    start() {
      this.sfx('start');
    }
    deny() {
      this.sfx('deny');
    }
    traceStart() {
      this.sfx('trace', { kind: 'start' });
    }
    traceTouch() {
      this.sfx('trace', { kind: 'touch' });
    }
    traceWrite(speed, prog) {
      this.sfx('trace', { kind: 'write', speed, prog });
    }
    traceLift() {
      this.sfx('trace', { kind: 'lift' });
    }
    traceNote(ordinal) {
      this.sfx('trace', { kind: 'stroke', ordinal });
    }
    traceSpark(i) {
      this.sfx('trace', { kind: 'spark', ordinal: i });
    }
    traceMid() {
      this.sfx('trace', { kind: 'mid' });
    }
    traceOff() {
      this.sfx('trace', { kind: 'off' });
    }
    sortTouch() {
      const ctx = this._sfxReady();
      if (!ctx) return;
      const now = ctx.currentTime;
      this._sfxTone(76, 0, 0.048, 0.05, 'sine', 64);
      this._noiseSweep(now, 0.04, 0.036, 2600, 1400, 'bandpass', 1.5, 0.003);
    }
    sortPick(i) {
      this.sfx('place', { ordinal: i, combo: 0 });
    }
    sortReturn() {
      this.sfx('back');
    }
    sortCheck(ok) {
      if (ok) this.sfx('clear', { big: true });
      else this.sfx('trace', { kind: 'nudge' });
    }
    traceNudge() {
      this.sfx('trace', { kind: 'nudge' });
    }
    traceDone(stars) {
      this.sfx('trace', { kind: 'done', stars });
    }
  }

  Garak.AudioDirector = AudioDirector;
  Garak.musicThemes = Object.keys(MUSIC);
})(typeof window !== 'undefined' ? window : globalThis);
