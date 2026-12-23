// 한글 자모 자료 — canonical order of modern Hangul (Hangeul Matchumbeop / Unicode order).
// 19 consonants (닿소리), 21 vowels (홀소리), 14 syllables (가~하), practice sets, story acts.
(function (root) {
  'use strict';

  // `spoken` is the form Chrome TTS reads aloud naturally (consonant names, vowel
  // sounds, syllables as written) so screen readers and speechSynthesis never have
  // to guess how to pronounce a lone compatibility jamo.
  const CONSONANTS = [
    { ch: 'ㄱ', id: 'giyeok', name: '기역', spoken: '기역', roman: 'g', kind: 'plain' },
    { ch: 'ㄲ', id: 'ssanggiyeok', name: '쌍기역', spoken: '쌍기역', roman: 'kk', kind: 'double', from: ['ㄱ', 'ㄱ'] },
    { ch: 'ㄴ', id: 'nieun', name: '니은', spoken: '니은', roman: 'n', kind: 'plain' },
    { ch: 'ㄷ', id: 'digeut', name: '디귿', spoken: '디귿', roman: 'd', kind: 'plain' },
    { ch: 'ㄸ', id: 'ssangdigeut', name: '쌍디귿', spoken: '쌍디귿', roman: 'tt', kind: 'double', from: ['ㄷ', 'ㄷ'] },
    { ch: 'ㄹ', id: 'rieul', name: '리을', spoken: '리을', roman: 'r', kind: 'plain' },
    { ch: 'ㅁ', id: 'mieum', name: '미음', spoken: '미음', roman: 'm', kind: 'plain' },
    { ch: 'ㅂ', id: 'bieup', name: '비읍', spoken: '비읍', roman: 'b', kind: 'plain' },
    { ch: 'ㅃ', id: 'ssangbieup', name: '쌍비읍', spoken: '쌍비읍', roman: 'pp', kind: 'double', from: ['ㅂ', 'ㅂ'] },
    { ch: 'ㅅ', id: 'siot', name: '시옷', spoken: '시옷', roman: 's', kind: 'plain' },
    { ch: 'ㅆ', id: 'ssangsiot', name: '쌍시옷', spoken: '쌍시옷', roman: 'ss', kind: 'double', from: ['ㅅ', 'ㅅ'] },
    { ch: 'ㅇ', id: 'ieung', name: '이응', spoken: '이응', roman: 'ng', kind: 'plain' },
    { ch: 'ㅈ', id: 'jieut', name: '지읒', spoken: '지읒', roman: 'j', kind: 'plain' },
    { ch: 'ㅉ', id: 'ssangjieut', name: '쌍지읒', spoken: '쌍지읒', roman: 'jj', kind: 'double', from: ['ㅈ', 'ㅈ'] },
    { ch: 'ㅊ', id: 'chieut', name: '치읓', spoken: '치읓', roman: 'ch', kind: 'plain' },
    { ch: 'ㅋ', id: 'kieuk', name: '키읔', spoken: '키읔', roman: 'k', kind: 'plain' },
    { ch: 'ㅌ', id: 'tieut', name: '티읕', spoken: '티읕', roman: 't', kind: 'plain' },
    { ch: 'ㅍ', id: 'pieup', name: '피읖', spoken: '피읖', roman: 'p', kind: 'plain' },
    { ch: 'ㅎ', id: 'hieut', name: '히읗', spoken: '히읗', roman: 'h', kind: 'plain' },
  ];

  const VOWELS = [
    { ch: 'ㅏ', id: 'a', spoken: '아', roman: 'a', kind: 'plain' },
    { ch: 'ㅐ', id: 'ae', spoken: '애', roman: 'ae', kind: 'compound', from: ['ㅏ', 'ㅣ'] },
    { ch: 'ㅑ', id: 'ya', spoken: '야', roman: 'ya', kind: 'plain' },
    { ch: 'ㅒ', id: 'yae', spoken: '얘', roman: 'yae', kind: 'compound', from: ['ㅑ', 'ㅣ'] },
    { ch: 'ㅓ', id: 'eo', spoken: '어', roman: 'eo', kind: 'plain' },
    { ch: 'ㅔ', id: 'e', spoken: '에', roman: 'e', kind: 'compound', from: ['ㅓ', 'ㅣ'] },
    { ch: 'ㅕ', id: 'yeo', spoken: '여', roman: 'yeo', kind: 'plain' },
    { ch: 'ㅖ', id: 'ye', spoken: '예', roman: 'ye', kind: 'compound', from: ['ㅕ', 'ㅣ'] },
    { ch: 'ㅗ', id: 'o', spoken: '오', roman: 'o', kind: 'plain' },
    { ch: 'ㅘ', id: 'wa', spoken: '와', roman: 'wa', kind: 'compound', from: ['ㅗ', 'ㅏ'] },
    { ch: 'ㅙ', id: 'wae', spoken: '왜', roman: 'wae', kind: 'compound', from: ['ㅗ', 'ㅐ'] },
    { ch: 'ㅚ', id: 'oe', spoken: '외', roman: 'oe', kind: 'compound', from: ['ㅗ', 'ㅣ'] },
    { ch: 'ㅛ', id: 'yo', spoken: '요', roman: 'yo', kind: 'plain' },
    { ch: 'ㅜ', id: 'u', spoken: '우', roman: 'u', kind: 'plain' },
    { ch: 'ㅝ', id: 'wo', spoken: '워', roman: 'wo', kind: 'compound', from: ['ㅜ', 'ㅓ'] },
    { ch: 'ㅞ', id: 'we', spoken: '웨', roman: 'we', kind: 'compound', from: ['ㅜ', 'ㅔ'] },
    { ch: 'ㅟ', id: 'wi', spoken: '위', roman: 'wi', kind: 'compound', from: ['ㅜ', 'ㅣ'] },
    { ch: 'ㅠ', id: 'yu', spoken: '유', roman: 'yu', kind: 'plain' },
    { ch: 'ㅡ', id: 'eu', spoken: '으', roman: 'eu', kind: 'plain' },
    { ch: 'ㅢ', id: 'ui', spoken: '의', roman: 'ui', kind: 'compound', from: ['ㅡ', 'ㅣ'] },
    { ch: 'ㅣ', id: 'i', spoken: '이', roman: 'i', kind: 'plain' },
  ];

  // Korean names for the 14 syllables (TTS reads the syllable itself correctly).
  const SYLLABLES = [
    { ch: '가', id: 'ga', spoken: '가', roman: 'ga', kind: 'syllable' },
    { ch: '나', id: 'na', spoken: '나', roman: 'na', kind: 'syllable' },
    { ch: '다', id: 'da', spoken: '다', roman: 'da', kind: 'syllable' },
    { ch: '라', id: 'ra', spoken: '라', roman: 'ra', kind: 'syllable' },
    { ch: '마', id: 'ma', spoken: '마', roman: 'ma', kind: 'syllable' },
    { ch: '바', id: 'ba', spoken: '바', roman: 'ba', kind: 'syllable' },
    { ch: '사', id: 'sa', spoken: '사', roman: 'sa', kind: 'syllable' },
    { ch: '아', id: 'a', spoken: '아', roman: 'a', kind: 'syllable' },
    { ch: '자', id: 'ja', spoken: '자', roman: 'ja', kind: 'syllable' },
    { ch: '차', id: 'cha', spoken: '차', roman: 'cha', kind: 'syllable' },
    { ch: '카', id: 'ka', spoken: '카', roman: 'ka', kind: 'syllable' },
    { ch: '타', id: 'ta', spoken: '타', roman: 'ta', kind: 'syllable' },
    { ch: '파', id: 'pa', spoken: '파', roman: 'pa', kind: 'syllable' },
    { ch: '하', id: 'ha', spoken: '하', roman: 'ha', kind: 'syllable' },
  ];

  const plainCons = CONSONANTS.filter((c) => c.kind === 'plain');
  const doubleCons = CONSONANTS.filter((c) => c.kind === 'double');
  const plainVowels = VOWELS.filter((v) => v.kind === 'plain');
  const compoundVowels = VOWELS.filter((v) => v.kind === 'compound');

  const SETS = {
    'cons-plain': {
      id: 'cons-plain', group: 'consonant', i18n: 'sets.cons-plain', items: plainCons, chars: plainCons.map((c) => c.ch),
    },
    'vowels-plain': {
      id: 'vowels-plain', group: 'vowel', i18n: 'sets.vowels-plain', items: plainVowels, chars: plainVowels.map((c) => c.ch),
    },
    'cons-all': {
      id: 'cons-all', group: 'consonant', i18n: 'sets.cons-all', items: CONSONANTS, chars: CONSONANTS.map((c) => c.ch),
    },
    'vowels-all': {
      id: 'vowels-all', group: 'vowel', i18n: 'sets.vowels-all', items: VOWELS, chars: VOWELS.map((c) => c.ch),
    },
    'jamo-40': {
      id: 'jamo-40', group: 'jamo', i18n: 'sets.jamo-40',
      items: CONSONANTS.concat(VOWELS),
      chars: CONSONANTS.map((c) => c.ch).concat(VOWELS.map((v) => v.ch)),
      groups: [
        { id: 'cons', setId: 'cons-all', labelKey: 'group.cons', start: 0, end: CONSONANTS.length, count: CONSONANTS.length },
        { id: 'vowels', setId: 'vowels-all', labelKey: 'group.vowels', start: CONSONANTS.length, end: CONSONANTS.length + VOWELS.length, count: VOWELS.length },
      ],
    },
    syllables: {
      id: 'syllables', group: 'syllable', i18n: 'sets.syllables', items: SYLLABLES, chars: SYLLABLES.map((s) => s.ch),
    },
  };

  // Practice / selection order on the practice screen.
  const SET_ORDER = ['cons-plain', 'vowels-plain', 'cons-all', 'vowels-all', 'jamo-40', 'syllables'];

  // Story: six acts, each with one to three verses (waves).
  // `anchors` = number of seed stars given at the start; `rule: 'plain'` seeds every plain letter.
  const ACTS = [
    { id: 1, set: 'cons-plain', theme: 'dawn', waves: [{ anchors: 6 }, { anchors: 3 }, { anchors: 2 }] },
    { id: 2, set: 'vowels-plain', theme: 'jade', waves: [{ anchors: 5 }, { anchors: 3 }, { anchors: 2 }] },
    { id: 3, set: 'cons-all', theme: 'violet', waves: [{ anchors: 14, rule: 'plain' }, { anchors: 6 }, { anchors: 3 }] },
    { id: 4, set: 'vowels-all', theme: 'sunset', waves: [{ anchors: 10, rule: 'plain' }, { anchors: 7 }, { anchors: 4 }] },
    { id: 5, set: 'jamo-40', theme: 'aurora', waves: [{ anchors: 10 }] },
    { id: 6, set: 'syllables', theme: 'gold', waves: [{ anchors: 3 }] },
  ];

  const DAILY_VERSES = [
    { setId: 'cons-all', anchors: 6 },
    { setId: 'vowels-all', anchors: 7 },
    { setId: 'syllables', anchors: 3 },
  ];

  const ENDLESS = {
    hearts: 3,
    sets: [
      { setId: 'cons-plain', weight: 2 },
      { setId: 'vowels-plain', weight: 2 },
      { setId: 'cons-all', weight: 2 },
      { setId: 'vowels-all', weight: 2.5 },
      { setId: 'syllables', weight: 1.5 },
      { setId: 'jamo-40', weight: 0.8 },
    ],
    anchorRates: [0.35, 0.25, 0.18, 0.12, 0.08],
  };

  // Lookup tables
  const INDEX = {};
  CONSONANTS.forEach((c, i) => {
    INDEX[c.ch] = { ch: c.ch, group: 'consonant', index: i + 1, kind: c.kind, roman: c.roman, name: c.name, spoken: c.spoken, from: c.from || null };
  });
  VOWELS.forEach((v, i) => {
    INDEX[v.ch] = { ch: v.ch, group: 'vowel', index: i + 1, kind: v.kind, roman: v.roman, name: null, spoken: v.spoken, from: v.from || null };
  });
  SYLLABLES.forEach((s, i) => {
    INDEX[s.ch] = { ch: s.ch, group: 'syllable', index: i + 1, kind: s.kind, roman: s.roman, name: null, spoken: s.spoken, from: null };
  });

  function lookup(ch) {
    return INDEX[ch] || null;
  }
  function ordinalOf(ch) {
    const info = INDEX[ch];
    return info ? { group: info.group, index: info.index } : null;
  }
  function charsOf(setId) {
    return SETS[setId] ? SETS[setId].chars : [];
  }
  function hashCode(str) {
    let h = 2166136261 >>> 0;
    const s = String(str);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function dailySeed(dateKey) {
    return (hashCode('ganada-daily:' + String(dateKey)) >>> 0) || 1;
  }

  // Syllable composition/decomposition helpers (modern KS X 1001 / Unicode 가나다순).
  // Order is strictly initial(19) -> medial(21) -> final(28), matching code points.
  const CHO_LIST = CONSONANTS.map((c) => c.ch);
  const JUNG_LIST = VOWELS.map((v) => v.ch);
  const JONG_LIST = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
  const COMMON_JONG = [1, 4, 7, 8, 16, 17, 19, 21, 22, 23, 24, 25, 26, 27];

  function composeSyllable(cho, jung, jong) {
    const c = Math.max(0, Math.min(18, Number(cho) || 0));
    const j = Math.max(0, Math.min(20, Number(jung) || 0));
    const f = Math.max(0, Math.min(27, Number(jong) || 0));
    return String.fromCharCode(0xac00 + (c * 21 + j) * 28 + f);
  }
  function decomposeSyllable(ch) {
    if (!ch || typeof ch !== 'string') return null;
    const code = ch.charCodeAt(0) - 0xac00;
    if (code < 0 || code >= 11172) return null;
    const jong = code % 28;
    const jung = Math.floor(code / 28) % 21;
    const cho = Math.floor(code / (28 * 21));
    return { cho, jung, jong };
  }

  // Visually / phonetically similar sibling glyphs shown alongside hint targets.
  const SIMILAR_MAP = {
    'ㄱ': ['ㄲ', 'ㅋ', 'ㄴ'],
    'ㄲ': ['ㄱ', 'ㅋ', 'ㄸ'],
    'ㄴ': ['ㄷ', 'ㄹ', 'ㅌ'],
    'ㄷ': ['ㄸ', 'ㅌ', 'ㄴ', 'ㄹ'],
    'ㄸ': ['ㄷ', 'ㅌ', 'ㅃ'],
    'ㄹ': ['ㄷ', 'ㅌ', 'ㄴ'],
    'ㅁ': ['ㅂ', 'ㅍ', 'ㅃ'],
    'ㅂ': ['ㅃ', 'ㅍ', 'ㅁ'],
    'ㅃ': ['ㅂ', 'ㅍ', 'ㅁ'],
    'ㅅ': ['ㅆ', 'ㅈ', 'ㅊ'],
    'ㅆ': ['ㅅ', 'ㅉ', 'ㅈ'],
    'ㅇ': ['ㅎ', 'ㅁ'],
    'ㅈ': ['ㅉ', 'ㅊ', 'ㅅ'],
    'ㅉ': ['ㅈ', 'ㅊ', 'ㅆ'],
    'ㅊ': ['ㅈ', 'ㅉ', 'ㅅ'],
    'ㅋ': ['ㄱ', 'ㄲ', 'ㅌ'],
    'ㅌ': ['ㄷ', 'ㄸ', 'ㄹ', 'ㅋ'],
    'ㅍ': ['ㅂ', 'ㅃ', 'ㅁ'],
    'ㅎ': ['ㅇ', 'ㅊ', 'ㅋ'],
    'ㅏ': ['ㅐ', 'ㅑ', 'ㅓ'],
    'ㅐ': ['ㅏ', 'ㅔ', 'ㅒ'],
    'ㅑ': ['ㅏ', 'ㅒ', 'ㅕ'],
    'ㅒ': ['ㅑ', 'ㅐ', 'ㅖ'],
    'ㅓ': ['ㅔ', 'ㅕ', 'ㅏ'],
    'ㅔ': ['ㅓ', 'ㅐ', 'ㅖ'],
    'ㅕ': ['ㅓ', 'ㅖ', 'ㅑ'],
    'ㅖ': ['ㅕ', 'ㅔ', 'ㅒ'],
    'ㅗ': ['ㅘ', 'ㅙ', 'ㅚ', 'ㅛ'],
    'ㅘ': ['ㅗ', 'ㅙ', 'ㅚ', 'ㅝ'],
    'ㅙ': ['ㅗ', 'ㅘ', 'ㅚ', 'ㅞ'],
    'ㅚ': ['ㅗ', 'ㅘ', 'ㅙ', 'ㅟ'],
    'ㅛ': ['ㅗ', 'ㅠ'],
    'ㅜ': ['ㅝ', 'ㅞ', 'ㅟ', 'ㅠ'],
    'ㅝ': ['ㅜ', 'ㅞ', 'ㅟ', 'ㅘ'],
    'ㅞ': ['ㅜ', 'ㅝ', 'ㅟ', 'ㅙ'],
    'ㅟ': ['ㅜ', 'ㅝ', 'ㅞ', 'ㅚ'],
    'ㅠ': ['ㅜ', 'ㅛ'],
    'ㅡ': ['ㅢ', 'ㅣ', 'ㅗ'],
    'ㅢ': ['ㅡ', 'ㅣ'],
    'ㅣ': ['ㅡ', 'ㅢ', 'ㅏ'],
  };

  function similarOf(ch, opts) {
    if (!ch) return [];
    if (SIMILAR_MAP[ch]) return SIMILAR_MAP[ch].slice();
    const parts = decomposeSyllable(ch);
    if (!parts) return [];
    const axis = (opts && opts.axis) || 'cho';
    if (axis === 'jung') {
      const base = JUNG_LIST[parts.jung];
      return (SIMILAR_MAP[base] || []).map((v) => composeSyllable(parts.cho, JUNG_LIST.indexOf(v), parts.jong));
    }
    if (axis === 'jong') {
      const base = JONG_LIST[parts.jong];
      const peers = base ? (SIMILAR_MAP[base] || []).filter((c) => JONG_LIST.indexOf(c) > 0) : ['ㄱ', 'ㄴ', 'ㅁ'];
      return peers.map((c) => composeSyllable(parts.cho, parts.jung, JONG_LIST.indexOf(c)));
    }
    const base = CHO_LIST[parts.cho];
    return (SIMILAR_MAP[base] || []).map((c) => composeSyllable(CHO_LIST.indexOf(c), parts.jung, parts.jong));
  }

  root.HANGUL = {
    CONSONANTS,
    VOWELS,
    SYLLABLES,
    PLAIN_CONSONANTS: plainCons,
    DOUBLE_CONSONANTS: doubleCons,
    PLAIN_VOWELS: plainVowels,
    COMPOUND_VOWELS: compoundVowels,
    CHO_LIST,
    JUNG_LIST,
    JONG_LIST,
    COMMON_JONG,
    SIMILAR_MAP,
    SETS,
    SET_ORDER,
    ACTS,
    DAILY_VERSES,
    ENDLESS,
    lookup,
    ordinalOf,
    charsOf,
    dailySeed,
    composeSyllable,
    decomposeSyllable,
    similarOf,
    count: { consonants: CONSONANTS.length, vowels: VOWELS.length, syllables: SYLLABLES.length, jamo: CONSONANTS.length + VOWELS.length },
  };
})(typeof window !== 'undefined' ? window : globalThis);
