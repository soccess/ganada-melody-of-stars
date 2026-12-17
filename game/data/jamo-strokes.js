// 한글 자모 필순(쓰는 순서)과 별길 획 좌표 — 40 jamo, textbook handwriting order.
//
// Coordinates live in a 100 × 100 glyph box: x grows right, y grows down.
// Every stroke is a centre line `{ kind, pts: [[x, y], ...] }` traced in writing order.
// `kind` names the stroke family so guidance and speech can describe it.
//
// Order source (documented in design/knowledge.json K6):
//   위에서 아래로, 왼쪽에서 오른쪽으로. 꺾어 쓸 수 있는 곳은 한 획(ㄱ·ㄴ).
//   ㅇ은 맨 위에서 시작해 시계 반대 방향으로 한 번에. ㅈ·ㅊ은 교과서 손글씨 획수(2·3획).
//   쌍자음은 왼쪽 글자 다음 오른쪽 글자, 겹모음은 왼쪽 모음 다음 오른쪽 모음.
//   References cross-checked 2026-12-17: 마이 가나다 「가나다 획순」, Cerebite 「한글 따라쓰기」.
(function (root) {
  'use strict';

  const S = (kind, pts) => ({ kind, pts: pts.map((p) => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]) });

  // ㅇ: start at the top, sweep counterclockwise (top → left → bottom → right → top) with a
  // small overlap so the stroke closes visibly, exactly as a hand-drawn circle does.
  function arc(cx, cy, rx, ry, overlap, segs) {
    const n = segs || 44;
    const a0 = -Math.PI / 2;
    const sweep = -Math.PI * 2 * (1 + (overlap == null ? 0.1 : overlap));
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const a = a0 + (sweep * i) / n;
      pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
    }
    return pts;
  }
  function circle(kind, cx, cy, rx, ry, overlap) {
    return S(kind, arc(cx, cy, rx, ry, overlap));
  }
  function mapPts(st, fn) {
    return { kind: st.kind, pts: st.pts.map(([x, y]) => fn(x, y)) };
  }
  // Side-by-side twin letters (ㄲ ㄸ ㅃ ㅆ ㅉ): left glyph, then right glyph.
  function twin(strokes, lx, rx, sx) {
    const k = sx == null ? 0.47 : sx;
    const out = [];
    [lx == null ? 3.5 : lx, rx == null ? 50.5 : rx].forEach((off) => {
      strokes.forEach((st) => out.push(mapPts(st, (x, y) => [off + k * x, y])));
    });
    return out;
  }

  // ---- base consonants (획순: 교과서 자음자 쓰기) --------------------------------
  const GIYEOK = [S('bentRD', [[16, 20], [85, 20], [85, 88]])];
  const NIEUN = [S('bentDR', [[16, 14], [16, 84], [86, 84]])];
  const DIEUT = [
    S('h', [[14, 20], [86, 20]]),
    S('bentDR', [[16, 20], [16, 84], [86, 84]]),
  ];
  const RIEUL = [
    S('bentRD', [[14, 18], [86, 18], [86, 50]]),
    S('midRL', [[86, 50], [14, 50]]),
    S('bentDR', [[14, 50], [14, 84], [86, 84]]),
  ];
  const MIEUM = [
    S('v', [[18, 16], [18, 84]]),
    S('bentRD', [[18, 16], [84, 16], [84, 84]]),
    S('h', [[18, 84], [84, 84]]),
  ];
  const BIEUP = [
    S('v', [[18, 14], [18, 86]]),
    S('v', [[84, 14], [84, 86]]),
    S('h', [[18, 48], [84, 48]]),
    S('h', [[18, 86], [84, 86]]),
  ];
  const SIOT = [
    S('slantL', [[50, 14], [16, 88]]),
    S('slantR', [[40, 44], [86, 88]]),
  ];
  const IEUNG = [circle('circle', 50, 50, 37, 37, 0.1)];
  const JIEUT = [
    S('bentDL', [[14, 20], [82, 20], [22, 88]]),
    S('slantR', [[50, 52], [86, 88]]),
  ];
  const CHIEUT = [
    S('topTick', [[60, 8], [38, 26]]),
    S('bentDL', [[14, 34], [82, 34], [22, 90]]),
    S('slantR', [[52, 58], [86, 90]]),
  ];
  const KIEUK = [
    S('bentRD', [[14, 18], [85, 18], [85, 88]]),
    S('h', [[18, 52], [85, 52]]),
  ];
  const TIEUT = [
    S('h', [[14, 18], [86, 18]]),
    S('h', [[14, 48], [86, 48]]),
    S('bentDR', [[16, 48], [16, 84], [86, 84]]),
  ];
  const PIEUP = [
    S('h', [[12, 20], [88, 20]]),
    S('v', [[27, 20], [27, 86]]),
    S('v', [[73, 20], [73, 86]]),
    S('h', [[14, 86], [86, 86]]),
  ];
  const HIEUT = [
    S('topTick', [[60, 8], [38, 24]]),
    S('h', [[14, 34], [86, 34]]),
    circle('circle', 50, 64, 28, 26, 0.1),
  ];

  // ---- base vowels (획순: 교과서 모음자 쓰기) -----------------------------------
  const A = [
    S('v', [[38, 10], [38, 90]]),
    S('tickR', [[38, 52], [84, 52]]),
  ];
  const YA = [
    S('v', [[34, 10], [34, 90]]),
    S('tickR', [[34, 38], [80, 38]]),
    S('tickR', [[34, 64], [80, 64]]),
  ];
  const EO = [
    S('tickL', [[16, 52], [62, 52]]),
    S('v', [[62, 10], [62, 90]]),
  ];
  const YEO = [
    S('tickL', [[18, 38], [66, 38]]),
    S('tickL', [[18, 64], [66, 64]]),
    S('v', [[66, 10], [66, 90]]),
  ];
  const O = [
    S('tickU', [[50, 14], [50, 50]]),
    S('h', [[12, 50], [88, 50]]),
  ];
  const YO = [
    S('tickU', [[36, 14], [36, 50]]),
    S('tickU', [[64, 14], [64, 50]]),
    S('h', [[10, 50], [90, 50]]),
  ];
  const U = [
    S('h', [[12, 48], [88, 48]]),
    S('tickD', [[50, 48], [50, 88]]),
  ];
  const YU = [
    S('h', [[10, 46], [90, 46]]),
    S('tickD', [[36, 46], [36, 86]]),
    S('tickD', [[64, 46], [64, 86]]),
  ];
  const EU = [S('h', [[10, 50], [90, 50]])];
  const I = [S('v', [[50, 10], [50, 90]])];

  // ---- compound vowels: left component fully, then right component -------------
  const AE = [
    S('v', [[34, 10], [34, 90]]),
    S('tickR', [[34, 52], [82, 52]]),
    S('v', [[82, 10], [82, 90]]),
  ];
  const YAE = [
    S('v', [[28, 10], [28, 90]]),
    S('tickR', [[28, 38], [82, 38]]),
    S('tickR', [[28, 64], [82, 64]]),
    S('v', [[82, 10], [82, 90]]),
  ];
  const E = [
    S('tickL', [[14, 52], [50, 52]]),
    S('v', [[50, 10], [50, 90]]),
    S('v', [[82, 10], [82, 90]]),
  ];
  const YE = [
    S('tickL', [[14, 38], [48, 38]]),
    S('tickL', [[14, 64], [48, 64]]),
    S('v', [[48, 10], [48, 90]]),
    S('v', [[82, 10], [82, 90]]),
  ];
  const WA = [
    S('tickU', [[30, 14], [30, 52]]),
    S('h', [[8, 52], [68, 52]]),
    S('v', [[68, 10], [68, 90]]),
    S('tickR', [[68, 52], [93, 52]]),
  ];
  const WAE = [
    S('tickU', [[24, 14], [24, 52]]),
    S('h', [[8, 52], [50, 52]]),
    S('v', [[50, 10], [50, 90]]),
    S('tickR', [[50, 52], [82, 52]]),
    S('v', [[82, 10], [82, 90]]),
  ];
  const OE = [
    S('tickU', [[32, 14], [32, 52]]),
    S('h', [[8, 52], [70, 52]]),
    S('v', [[70, 10], [70, 90]]),
  ];
  const WO = [
    S('h', [[8, 38], [92, 38]]),
    S('tickD', [[46, 38], [46, 58]]),
    S('tickL', [[14, 68], [68, 68]]),
    S('v', [[68, 38], [68, 92]]),
  ];
  const WE = [
    S('h', [[8, 38], [92, 38]]),
    S('tickD', [[42, 38], [42, 58]]),
    S('tickL', [[12, 68], [52, 68]]),
    S('v', [[52, 38], [52, 92]]),
    S('v', [[82, 10], [82, 92]]),
  ];
  const WI = [
    S('h', [[8, 44], [72, 44]]),
    S('tickD', [[44, 44], [44, 64]]),
    S('v', [[72, 10], [72, 92]]),
  ];
  const UI = [
    S('h', [[10, 64], [90, 64]]),
    S('v', [[50, 10], [50, 90]]),
  ];

  const DEFS = {
    'ㄱ': { id: 'giyeok', sw: 11, strokes: GIYEOK },
    'ㄴ': { id: 'nieun', sw: 11, strokes: NIEUN },
    'ㄷ': { id: 'digeut', sw: 11, strokes: DIEUT },
    'ㄹ': { id: 'rieul', sw: 11, strokes: RIEUL },
    'ㅁ': { id: 'mieum', sw: 11, strokes: MIEUM },
    'ㅂ': { id: 'bieup', sw: 11, strokes: BIEUP },
    'ㅅ': { id: 'siot', sw: 11, strokes: SIOT },
    'ㅇ': { id: 'ieung', sw: 11.5, strokes: IEUNG },
    'ㅈ': { id: 'jieut', sw: 11, strokes: JIEUT },
    'ㅊ': { id: 'chieut', sw: 10.5, strokes: CHIEUT },
    'ㅋ': { id: 'kieuk', sw: 11, strokes: KIEUK },
    'ㅌ': { id: 'tieut', sw: 11, strokes: TIEUT },
    'ㅍ': { id: 'pieup', sw: 10.5, strokes: PIEUP },
    'ㅎ': { id: 'hieut', sw: 10.5, strokes: HIEUT },
    'ㄲ': { id: 'ssanggiyeok', sw: 8.2, strokes: twin(GIYEOK, 3.5, 50.5) },
    'ㄸ': { id: 'ssangdigeut', sw: 8.2, strokes: twin(DIEUT, 4.5, 51.5) },
    'ㅃ': { id: 'ssangbieup', sw: 8.2, strokes: twin(BIEUP, 5.5, 52.5) },
    'ㅆ': { id: 'ssangsiot', sw: 8.2, strokes: twin(SIOT, 3.5, 50.5) },
    'ㅉ': { id: 'ssangjieut', sw: 8.2, strokes: twin(JIEUT, 4.5, 51.5) },
    'ㅏ': { id: 'a', sw: 11, strokes: A },
    'ㅑ': { id: 'ya', sw: 11, strokes: YA },
    'ㅓ': { id: 'eo', sw: 11, strokes: EO },
    'ㅕ': { id: 'yeo', sw: 11, strokes: YEO },
    'ㅗ': { id: 'o', sw: 11, strokes: O },
    'ㅛ': { id: 'yo', sw: 11, strokes: YO },
    'ㅜ': { id: 'u', sw: 11, strokes: U },
    'ㅠ': { id: 'yu', sw: 11, strokes: YU },
    'ㅡ': { id: 'eu', sw: 11, strokes: EU },
    'ㅣ': { id: 'i', sw: 11, strokes: I },
    'ㅐ': { id: 'ae', sw: 9, strokes: AE },
    'ㅒ': { id: 'yae', sw: 8.4, strokes: YAE },
    'ㅔ': { id: 'e', sw: 9, strokes: E },
    'ㅖ': { id: 'ye', sw: 8.4, strokes: YE },
    'ㅘ': { id: 'wa', sw: 9, strokes: WA },
    'ㅙ': { id: 'wae', sw: 8.4, strokes: WAE },
    'ㅚ': { id: 'oe', sw: 9.2, strokes: OE },
    'ㅝ': { id: 'wo', sw: 9, strokes: WO },
    'ㅞ': { id: 'we', sw: 8.4, strokes: WE },
    'ㅟ': { id: 'wi', sw: 9.2, strokes: WI },
    'ㅢ': { id: 'ui', sw: 9.6, strokes: UI },
  };

  // Courses: the basics ladder — vowels first (simplest lines), then consonants,
  // then twin consonants and compound vowels. Themes reuse the app's sky palette.
  const COURSES = [
    {
      id: 'vowel-first',
      theme: 'jade',
      group: 'vowel',
      kind: 'plain',
      i18n: 'trace.course.vowel-first',
      chars: ['ㅏ', 'ㅑ', 'ㅓ', 'ㅕ', 'ㅗ', 'ㅛ', 'ㅜ', 'ㅠ', 'ㅡ', 'ㅣ'],
    },
    {
      id: 'cons-first',
      theme: 'dawn',
      group: 'consonant',
      kind: 'plain',
      i18n: 'trace.course.cons-first',
      chars: ['ㄱ', 'ㄴ', 'ㄷ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅅ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'],
    },
    {
      id: 'cons-twins',
      theme: 'violet',
      group: 'consonant',
      kind: 'double',
      i18n: 'trace.course.cons-twins',
      chars: ['ㄲ', 'ㄸ', 'ㅃ', 'ㅆ', 'ㅉ'],
    },
    {
      id: 'vowel-twins',
      theme: 'sunset',
      group: 'vowel',
      kind: 'compound',
      i18n: 'trace.course.vowel-twins',
      chars: ['ㅐ', 'ㅒ', 'ㅔ', 'ㅖ', 'ㅘ', 'ㅙ', 'ㅚ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅢ'],
    },
  ];

  const GLYPHS = {};
  const ORDER = [];
  const COURSE_OF = {};
  COURSES.forEach((course) => {
    course.chars.forEach((ch) => {
      const def = DEFS[ch];
      if (!def) throw new Error('missing stroke data for ' + ch);
      GLYPHS[ch] = {
        ch,
        id: def.id,
        sw: def.sw,
        course: course.id,
        group: course.group,
        kind: course.kind,
        theme: course.theme,
        strokes: def.strokes,
      };
      COURSE_OF[ch] = course.id;
      ORDER.push(ch);
    });
  });

  function glyph(ch) {
    return GLYPHS[ch] || null;
  }
  function course(id) {
    return COURSES.find((c) => c.id === id) || COURSES[0];
  }
  function courseOf(ch) {
    return course(COURSE_OF[ch]);
  }
  function courseIndex(ch) {
    return COURSE_OF[ch] ? course(COURSE_OF[ch]).chars.indexOf(ch) : -1;
  }
  function flatIndex(ch) {
    return ORDER.indexOf(ch);
  }
  function allChars() {
    return ORDER.slice();
  }

  root.JAMO_STROKES = {
    version: 1,
    box: 100,
    COURSES,
    GLYPHS,
    ORDER,
    glyph,
    course,
    courseOf,
    courseIndex,
    flatIndex,
    allChars,
    total: ORDER.length,
  };
})(typeof window !== 'undefined' ? window : globalThis);
