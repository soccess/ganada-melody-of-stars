// 가락 엔진 — Chrome TTS narrator (Web Speech API) for special-education support.
// Wraps window.speechSynthesis with Chrome-friendly voice selection, sentence
// chunking (Chrome cuts off long utterances), pause/resume and a small history
// so hints and guidance can be heard as well as read.
(function (root) {
  'use strict';
  const Garak = (root.Garak = root.Garak || {});
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  // Split long text into sentence-sized chunks so Chrome never truncates it.
  function splitForSpeech(text) {
    const clean = String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
    if (!clean) return [];
    const raw = clean.match(/[^.!?。！？\n]+[.!?。！？]?/g) || [clean];
    const out = [];
    const limit = 110;
    let buf = '';
    for (const piece of raw) {
      const s = piece.trim();
      if (!s) continue;
      if ((buf + ' ' + s).trim().length <= limit) {
        buf = (buf ? buf + ' ' : '') + s;
      } else {
        if (buf) out.push(buf);
        if (s.length <= limit) {
          buf = s;
        } else {
          let rest = s;
          while (rest.length > limit) {
            let cut = rest.lastIndexOf(' ', limit);
            if (cut < 30) cut = limit;
            out.push(rest.slice(0, cut).trim());
            rest = rest.slice(cut).trim();
          }
          buf = rest;
        }
      }
    }
    if (buf) out.push(buf);
    return out;
  }

  function voiceScore(v, langPrefix, preferredURI) {
    if (!v) return -1;
    const lang = String(v.lang || '').replace('_', '-').toLowerCase();
    const want = String(langPrefix || '').toLowerCase();
    let score = 0;
    if (lang === want) score += 100;
    else if (lang.split('-')[0] === want.split('-')[0]) score += 60;
    else return -1;
    if (preferredURI && (v.voiceURI === preferredURI || v.name === preferredURI)) score += 200;
    const name = String(v.name || '');
    if (/google/i.test(name)) score += 30; // Chrome's Google voices sound clearest
    if (/premium|enhanced|neural/i.test(name)) score += 10;
    if (v.localService === false) score += 4;
    if (v.default) score += 2;
    return score;
  }

  class Narrator {
    constructor(opts) {
      const o = opts || {};
      const win = o.window || (typeof window !== 'undefined' ? window : null);
      this.win = win;
      this.synth = win && win.speechSynthesis ? win.speechSynthesis : null;
      this.Utter = win && typeof win.SpeechSynthesisUtterance === 'function' ? win.SpeechSynthesisUtterance : null;
      this.supported = !!(this.synth && this.Utter && typeof this.synth.speak === 'function');
      this.enabled = o.enabled !== false;
      this.rate = clamp(o.rate == null ? 0.9 : Number(o.rate), 0.5, 1.8);
      this.pitch = clamp(o.pitch == null ? 1 : Number(o.pitch), 0, 2);
      this.volume = clamp(o.volume == null ? 1 : Number(o.volume), 0, 1);
      this.lang = o.lang || 'ko-KR';
      this.voiceURI = o.voiceURI || null;
      this.voices = [];
      this.history = [];
      this.last = null;
      this.speaking = false;
      this._seq = 0;
      this._listeners = new Set();
      if (this.supported) this._watchVoices();
    }

    _watchVoices() {
      const refresh = () => this.refreshVoices();
      try {
        if (typeof this.synth.addEventListener === 'function') this.synth.addEventListener('voiceschanged', refresh);
        else this.synth.onvoiceschanged = refresh;
      } catch (err) {
        /* ignore */
      }
      refresh();
      // Chrome sometimes fills getVoices() asynchronously without firing the event.
      [0, 120, 400, 1000].forEach((ms) => {
        const id = setTimeout(() => refresh(), ms);
        if (id && typeof id.unref === 'function') id.unref();
      });
    }

    refreshVoices() {
      if (!this.supported) return [];
      let list = [];
      try {
        list = this.synth.getVoices() || [];
      } catch (err) {
        list = [];
      }
      this.voices = Array.prototype.slice.call(list);
      this.emit({ type: 'voices', count: this.voices.length });
      return this.voices;
    }

    on(fn) {
      this._listeners.add(fn);
      return () => this._listeners.delete(fn);
    }

    emit(evt) {
      for (const fn of Array.from(this._listeners)) {
        try {
          fn(evt);
        } catch (err) {
          /* ignore listener errors */
        }
      }
    }

    setEnabled(on) {
      this.enabled = !!on;
      if (!this.enabled) this.cancel();
    }

    setRate(rate) {
      this.rate = clamp(Number(rate) || 0.9, 0.5, 1.8);
    }

    setLang(lang) {
      this.lang = lang || 'ko-KR';
    }

    setVoice(uri) {
      this.voiceURI = uri || null;
    }

    voicesFor(lang) {
      const want = String(lang || this.lang || 'ko-KR');
      return this.voices
        .filter((v) => voiceScore(v, want, null) >= 0)
        .sort((a, b) => voiceScore(b, want, null) - voiceScore(a, want, null));
    }

    pickVoice(lang) {
      const want = String(lang || this.lang || 'ko-KR');
      const all = this.voices.slice().sort((a, b) => voiceScore(b, want, this.voiceURI) - voiceScore(a, want, this.voiceURI));
      const chosen = all.find((v) => voiceScore(v, want, this.voiceURI) >= 0);
      // If no matching voice exists yet, let Chrome use its default voice for `lang`.
      return chosen || null;
    }

    cancel() {
      this._seq++;
      if (this.supported) {
        try {
          this.synth.cancel();
        } catch (err) {
          /* ignore */
        }
      }
      this.speaking = false;
      this.emit({ type: 'cancel' });
    }

    pause() {
      if (!this.supported) return;
      try {
        if (typeof this.synth.pause === 'function') this.synth.pause();
      } catch (err) {
        /* ignore */
      }
      this.emit({ type: 'pause' });
    }

    resume() {
      if (!this.supported) return;
      try {
        if (typeof this.synth.resume === 'function') this.synth.resume();
      } catch (err) {
        /* ignore */
      }
      this.emit({ type: 'resume' });
    }

    speak(text, opts) {
      const o = opts || {};
      const clean = String(text == null ? '' : text).trim();
      if (!clean) return false;
      if (!this.supported) {
        this.emit({ type: 'unsupported' });
        return false;
      }
      if (!this.enabled && !o.force) return false;
      const lang = o.lang || this.lang || 'ko-KR';
      const rate = clamp(o.rate == null ? this.rate : Number(o.rate), 0.5, 1.8);
      const chunks = splitForSpeech(clean);
      if (!chunks.length) return false;
      const seq = ++this._seq;
      if (o.interrupt !== false) {
        try {
          this.synth.cancel();
        } catch (err) {
          /* ignore */
        }
      }
      const voice = this.pickVoice(lang);
      this.last = { text: clean, lang, rate, voice: voice ? voice.name : null, seq, at: Date.now() };
      this.history.push({ text: clean, lang, rate, voice: voice ? voice.name : null });
      if (this.history.length > 30) this.history.shift();
      this.speaking = true;
      this.emit({ type: 'speak', text: clean, lang, rate, voice: voice ? voice.name : null });

      const speakChunk = (idx) => {
        if (seq !== this._seq) return;
        if (idx >= chunks.length) {
          this.speaking = false;
          this.emit({ type: 'end', text: clean });
          return;
        }
        let utter;
        try {
          utter = new this.Utter(chunks[idx]);
        } catch (err) {
          this.emit({ type: 'error', error: String(err) });
          this.speaking = false;
          return;
        }
        try {
          utter.lang = lang;
          utter.rate = rate;
          utter.pitch = this.pitch;
          utter.volume = this.volume;
          if (voice) utter.voice = voice;
        } catch (err) {
          /* ignore property assignment issues */
        }
        let advanced = false;
        const next = () => {
          if (advanced || seq !== this._seq) return;
          advanced = true;
          speakChunk(idx + 1);
        };
        utter.onend = next;
        utter.onerror = (ev) => {
          if (seq !== this._seq) return;
          this.emit({ type: 'error', error: ev && ev.error ? ev.error : 'speech-error' });
          next();
        };
        try {
          this.synth.speak(utter);
        } catch (err) {
          this.emit({ type: 'error', error: String(err) });
          this.speaking = false;
        }
      };
      speakChunk(0);
      return true;
    }
  }

  Garak.TTS = Narrator;
  Garak.ttsSplit = splitForSpeech;
  Garak.ttsVoiceScore = voiceScore;
})(typeof window !== 'undefined' ? window : globalThis);
