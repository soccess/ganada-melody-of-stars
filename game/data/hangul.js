// 한글 자모 자료 — canonical order of modern Hangul (Hangeul Matchumbeop / Unicode order).
// 19 consonants (닿소리), 21 vowels (홀소리), 14 syllables (가~하), practice sets, story acts.
(function (root) {
  'use strict';

  const CONSONANTS = [
    { ch: 'ㄱ', id: 'giyeok', name: '기역', roman: 'g', kind: 'plain' },
    { ch: 'ㄲ', id: 'ssanggiyeok', name: '쌍기역', roman: 'kk', kind: 'double', from: ['ㄱ', 'ㄱ'] },
    { ch: 'ㄴ', id: 'nieun', name: '니은', roman: 'n', kind: 'plain' },
    { ch: 'ㄷ', id: 'digeut', name: '디귿', roman: 'd', kind: 'plain' },
    { ch: 'ㄸ', id: 'ssangdigeut', name: '쌍디귿', roman: 'tt', kind: 'double', from: ['ㄷ', 'ㄷ'] },
    { ch: 'ㄹ', id: 'rieul', name: '리을', roman: 'r', kind: 'plain' },
    { ch: 'ㅁ', id: 'mieum', name: '미음', roman: 'm', kind: 'plain' },
    { ch: 'ㅂ', id: 'bieup', name: '비읍', roman: 'b', kind: 'plain' },
    { ch: 'ㅃ', id: 'ssangbieup', name: '쌍비읍', roman: 'pp', kind: 'double', from: ['ㅂ', 'ㅂ'] },
    { ch: 'ㅅ', id: 'siot', name: '시옷', roman: 's', kind: 'plain' },
    { ch: 'ㅆ', id: 'ssangsiot', name: '쌍시옷', roman: 'ss', kind: 'double', from: ['ㅅ', 'ㅅ'] },
    { ch: 'ㅇ', id: 'ieung', name: '이응', roman: 'ng', kind: 'plain' },
    { ch: 'ㅈ', id: 'jieut', name: '지읒', roman: 'j', kind: 'plain' },
    { ch: 'ㅉ', id: 'ssangjieut', name: '쌍지읒', roman: 'jj', kind: 'double', from: ['ㅈ', 'ㅈ'] },
    { ch: 'ㅊ', id: 'chieut', name: '치읓', roman: 'ch', kind: 'plain' },
    { ch: 'ㅋ', id: 'kieuk', name: '키읔', roman: 'k', kind: 'plain' },
    { ch: 'ㅌ', id: 'tieut', name: '티읕', roman: 't', kind: 'plain' },
    { ch: 'ㅍ', id: 'pieup', name: '피읖', roman: 'p', kind: 'plain' },
    { ch: 'ㅎ', id: 'hieut', name: '히읗', roman: 'h', kind: 'plain' },
  ];

  const VOWELS = [
    { ch: 'ㅏ', id: 'a', roman: 'a', kind: 'plain' },
    { ch: 'ㅐ', id: 'ae', roman: 'ae', kind: 'compound', from: ['ㅏ', 'ㅣ'] },
    { ch: 'ㅑ', id: 'ya', roman: 'ya', kind: 'plain' },
    { ch: 'ㅒ', id: 'yae', roman: 'yae', kind: 'compound', from: ['ㅑ', 'ㅣ'] },
    { ch: 'ㅓ', id: 'eo', roman: 'eo', kind: 'plain' },
    { ch: 'ㅔ', id: 'e', roman: 'e', kind: 'compound', from: ['ㅓ', 'ㅣ'] },
    { ch: 'ㅕ', id: 'yeo', roman: 'yeo', kind: 'plain' },
    { ch: 'ㅖ', id: 'ye', roman: 'ye', kind: 'compound', from: ['ㅕ', 'ㅣ'] },
    { ch: 'ㅗ', id: 'o', roman: 'o', kind: 'plain' },
    { ch: 'ㅘ', id: 'wa', roman: 'wa', kind: 'compound', from: ['ㅗ', 'ㅏ'] },
    { ch: 'ㅙ', id: 'wae', roman: 'wae', kind: 'compound', from: ['ㅗ', 'ㅐ'] },
    { ch: 'ㅚ', id: 'oe', roman: 'oe', kind: 'compound', from: ['ㅗ', 'ㅣ'] },
    { ch: 'ㅛ', id: 'yo', roman: 'yo', kind: 'plain' },
    { ch: 'ㅜ', id: 'u', roman: 'u', kind: 'plain' },
    { ch: 'ㅝ', id: 'wo', roman: 'wo', kind: 'compound', from: ['ㅜ', 'ㅓ'] },
    { ch: 'ㅞ', id: 'we', roman: 'we', kind: 'compound', from: ['ㅜ', 'ㅔ'] },
    { ch: 'ㅟ', id: 'wi', roman: 'wi', kind: 'compound', from: ['ㅜ', 'ㅣ'] },
    { ch: 'ㅠ', id: 'yu', roman: 'yu', kind: 'plain' },
    { ch: 'ㅡ', id: 'eu', roman: 'eu', kind: 'plain' },
    { ch: 'ㅢ', id: 'ui', roman: 'ui', kind: 'compound', from: ['ㅡ', 'ㅣ'] },
    { ch: 'ㅣ', id: 'i', roman: 'i', kind: 'plain' },
  ];

  const SYLLABLES = [
    { ch: '가', id: 'ga', roman: 'ga', kind: 'syllable' },
    { ch: '나', id: 'na', roman: 'na', kind: 'syllable' },
    { ch: '다', id: 'da', roman: 'da', kind: 'syllable' },
    { ch: '라', id: 'ra', roman: 'ra', kind: 'syllable' },
    { ch: '마', id: 'ma', roman: 'ma', kind: 'syllable' },
    { ch: '바', id: 'ba', roman: 'ba', kind: 'syllable' },
    { ch: '사', id: 'sa', roman: 'sa', kind: 'syllable' },
    { ch: '아', id: 'a', roman: 'a', kind: 'syllable' },
    { ch: '자', id: 'ja', roman: 'ja', kind: 'syllable' },
    { ch: '차', id: 'cha', roman: 'cha', kind: 'syllable' },
    { ch: '카', id: 'ka', roman: 'ka', kind: 'syllable' },
    { ch: '타', id: 'ta', roman: 'ta', kind: 'syllable' },
    { ch: '파', id: 'pa', roman: 'pa', kind: 'syllable' },
    { ch: '하', id: 'ha', roman: 'ha', kind: 'syllable' },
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
    INDEX[c.ch] = { ch: c.ch, group: 'consonant', index: i + 1, kind: c.kind, roman: c.roman, name: c.name, from: c.from || null };
  });
  VOWELS.forEach((v, i) => {
    INDEX[v.ch] = { ch: v.ch, group: 'vowel', index: i + 1, kind: v.kind, roman: v.roman, name: null, from: v.from || null };
  });
  SYLLABLES.forEach((s, i) => {
    INDEX[s.ch] = { ch: s.ch, group: 'syllable', index: i + 1, kind: s.kind, roman: s.roman, name: null, from: null };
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

  root.HANGUL = {
    CONSONANTS,
    VOWELS,
    SYLLABLES,
    PLAIN_CONSONANTS: plainCons,
    DOUBLE_CONSONANTS: doubleCons,
    PLAIN_VOWELS: plainVowels,
    COMPOUND_VOWELS: compoundVowels,
    SETS,
    SET_ORDER,
    ACTS,
    DAILY_VERSES,
    ENDLESS,
    lookup,
    ordinalOf,
    charsOf,
    dailySeed,
    count: { consonants: CONSONANTS.length, vowels: VOWELS.length, syllables: SYLLABLES.length, jamo: CONSONANTS.length + VOWELS.length },
  };
})(typeof window !== 'undefined' ? window : globalThis);
