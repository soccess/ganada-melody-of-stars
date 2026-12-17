import { describe, test, expect } from 'bun:test';
import '../engine/garak-tts.js';

const { TTS, ttsSplit } = globalThis.Garak;

function fakeWindow(voices, opts) {
  const o = opts || {};
  class FakeUtterance {
    constructor(text) {
      this.text = text;
      this.lang = '';
      this.rate = 1;
    }
  }
  const synth = {
    spoken: [],
    cancelled: 0,
    paused: 0,
    resumed: 0,
    getVoices() {
      return voices;
    },
    addEventListener() {},
    cancel() {
      this.cancelled++;
    },
    speak(u) {
      this.spoken.push(u);
      if (o.autoEnd) {
        if (typeof u.onend === 'function') u.onend();
      }
    },
    pause() {
      this.paused++;
    },
    resume() {
      this.resumed++;
    },
  };
  return { speechSynthesis: synth, SpeechSynthesisUtterance: FakeUtterance };
}

const VOICES = [
  { name: 'Microsoft Heami - Korean (Korea)', lang: 'ko-KR', voiceURI: 'ms-heami', localService: true, default: false },
  { name: 'Google 한국의', lang: 'ko-KR', voiceURI: 'google-ko', localService: false, default: true },
  { name: 'Google US English', lang: 'en-US', voiceURI: 'google-en', localService: false, default: false },
  { name: 'Samantha', lang: 'en-US', voiceURI: 'samantha', localService: true, default: true },
];

describe('Chrome TTS narrator', () => {
  test('splits long guidance into speakable chunks and keeps text intact', () => {
    const chunks = ttsSplit('첫 문장이에요. 두 번째 문장은 조금 더 길어요! 마지막 문장입니다.');
    expect(chunks.length).toBeGreaterThanOrEqual(1);
    expect(chunks.join(' ')).toContain('첫 문장이에요.');
    expect(chunks.join(' ')).toContain('마지막 문장입니다.');
    const long = '가나다라마바사아자차카타파하 '.repeat(12).trim();
    const parts = ttsSplit(long);
    expect(parts.length).toBeGreaterThan(1);
    for (const p of parts) expect(p.length).toBeLessThanOrEqual(120);
  });

  test('supports detection, voice listing and Chrome Google voice preference', () => {
    const win = fakeWindow(VOICES);
    const tts = new TTS({ window: win, lang: 'ko-KR' });
    expect(tts.supported).toBe(true);
    const ko = tts.voicesFor('ko-KR');
    expect(ko.length).toBe(2);
    expect(ko[0].name).toContain('Google');
    expect(tts.pickVoice('ko-KR').name).toContain('Google');
    // English locale never picks a Korean voice, even if one is saved.
    tts.setVoice('ms-heami');
    tts.setLang('en-US');
    expect(tts.pickVoice('en-US').lang).toBe('en-US');
    // Saved Korean voice is honoured again when Korean is active.
    tts.setLang('ko-KR');
    expect(tts.pickVoice('ko-KR').name).toContain('Heami');
  });

  test('speak sets language, rate, voice and chunks sequentially', () => {
    const win = fakeWindow(VOICES, { autoEnd: true });
    const tts = new TTS({ window: win, lang: 'ko-KR', rate: 0.7 });
    const text = '첫 번째 문장입니다. ' + '가나다라마바사아자차카타파하 '.repeat(8).trim() + '. 끝.';
    expect(tts.speak(text)).toBe(true);
    const spoken = win.speechSynthesis.spoken;
    expect(spoken.length).toBeGreaterThan(1);
    for (const u of spoken) {
      expect(u.lang).toBe('ko-KR');
      expect(u.rate).toBe(0.7);
      expect(u.voice.name).toContain('Google');
    }
    expect(spoken.map((u) => u.text).join(' ')).toContain('끝.');
    expect(tts.last.text).toBe(text);
    expect(tts.history.length).toBe(1);
    expect(tts.speaking).toBe(false);
  });

  test('disabled narrator stays silent unless forced; unsupported narrator reports cleanly', () => {
    const win = fakeWindow(VOICES, { autoEnd: true });
    const tts = new TTS({ window: win, lang: 'ko-KR', enabled: false });
    expect(tts.speak('안녕')).toBe(false);
    expect(win.speechSynthesis.spoken.length).toBe(0);
    expect(tts.speak('안녕', { force: true })).toBe(true);
    expect(win.speechSynthesis.spoken.length).toBe(1);

    const none = new TTS({ window: {} });
    expect(none.supported).toBe(false);
    const events = [];
    none.on((e) => events.push(e.type));
    expect(none.speak('안녕')).toBe(false);
    expect(events).toContain('unsupported');
    expect(none.speak('')).toBe(false);
  });

  test('cancel stops queued chunks and pause/resume delegate to speechSynthesis', () => {
    const win = fakeWindow(VOICES, { autoEnd: false });
    const tts = new TTS({ window: win, lang: 'ko-KR' });
    const text = '첫 번째 문장입니다. ' + '가나다라마바사아자차카타파하 '.repeat(8).trim() + '. 끝.';
    expect(tts.speak(text)).toBe(true);
    expect(win.speechSynthesis.spoken.length).toBe(1);
    // Ending a cancelled utterance must not queue the remaining chunks.
    tts.cancel();
    const first = win.speechSynthesis.spoken[0];
    first.onend();
    expect(win.speechSynthesis.spoken.length).toBe(1);
    expect(win.speechSynthesis.cancelled).toBeGreaterThanOrEqual(1);
    tts.pause();
    tts.resume();
    expect(win.speechSynthesis.paused).toBe(1);
    expect(win.speechSynthesis.resumed).toBe(1);
  });
});
