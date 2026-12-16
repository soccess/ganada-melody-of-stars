# 가나다: 별의 가락 · GANADA: Melody of the Stars

> 흩어진 한글 자모 마흔 개를 제 별자리로 되돌리는 소리의 퍼즐.
> **가락 엔진(Garak Engine) v1.0.0** 위에서 돌아가며, 홍콩대학교 HKUDS의 **Game-Anything** 패키지 규율(순수 규칙 · 지식 지도 · `window.__GA__` v1 · 에이전트 기준선)에 맞춰 빚었습니다.

**▶ 바로 플레이: <https://soccess.github.io/ganada-melody-of-stars/>**

![가나다: 별의 가락 — 홈 화면](docs/screenshots/home-desktop.png)

| 이야기 · 제1막 | 마흔 개의 별 (40자) | 결과 |
| --- | --- | --- |
| ![play](docs/screenshots/play-dawn-act1.png) | ![forty stars](docs/screenshots/play-forty-stars.png) | ![result](docs/screenshots/result-story.png) |

---

## 1. 어떤 게임인가

해 질 녘 하늘에 한글 자모가 별이 되어 흩어졌습니다. 손에 든 **떨어진 별**(글자)을 **빈자리**에 놓아, 닿소리 ㄱ→ㅎ과 홀소리 ㅏ→ㅣ, 쌍자음과 겹모음이 제자리를 찾는 별자리를 완성합니다.

- **퀴즈가 아니라 게임입니다.** 문제를 내고 외우게 하지 않습니다. 양옆에 이미 놓인 별을 알려 주는 **이웃의 소리**를 읽고, 순서를 떠올려 자리를 고르는 긴장감 속에서 규칙이 몸에 붙습니다.
- **여섯 개의 하늘, 여섯 개의 가락.** 막마다 팔레트·음계·별자리 배치가 달라지고, 홈·이야기·연습 화면도 글자 묶음에 맞는 하늘로 물듭니다.
- **밤하늘은 코드가 그립니다.** 캔버스 2장(하늘·입자)과 Web Audio만으로 은하수, 오로라, 혼천의 고리, 산등성이, 유성, 별가루, 그리고 계면조/오음계 생성 음악과 가야금 같은 타격음·종소리를 실시간 합성합니다. 외부 게임 엔진도, 이미지·음원 파일도 없습니다.

### 스크린숏

| | |
| --- | --- |
| ![story map](docs/screenshots/story-map.png) **이야기 — 별자리 지도** | ![act modal](docs/screenshots/act-modal.png) **막 선택 — 가락 목록** |
| ![practice](docs/screenshots/practice.png) **연습의 뜰** | ![practice guide](docs/screenshots/practice-guide.png) **순서 미리보기를 켠 연습** |
| ![order codex](docs/screenshots/order-codex.png) **순서 도감** | ![daily result](docs/screenshots/result-daily.png) **오늘의 별 — 결과** |
| ![phone](docs/screenshots/play-phone-forty-stars.png) **휴대폰 — 마흔 개의 별** | ![phone home](docs/screenshots/home-phone.png) **휴대폰 — 홈** |

---

## 2. 놀이 방식

1. 손 가운데 **떨어진 별**(지금 놓을 글자)을 빈자리로 **끌어다 놓거나**, 빈자리를 **눌러서** 놓습니다.
2. 양옆 패널 **이웃의 소리**는 지금 글자가 들어갈 자리의 좌우에 이미 놓인 별(또는 `처음`·`끝`)을 보여 줍니다. 씨앗 별과 손에 든 별, 이웃의 소리만으로 정답 자리가 유일하게 정해집니다.
3. 맞히면 연달아 **조화**가 쌓여 더 많은 **빛**을 얻고, 틀리면 조화가 끊기며 이웃의 소리와 코치가 다시 살펴보라고 알려 줍니다.
4. 한 가락을 다 채우면 **별(★)** 을 받습니다. **무한의 가락**에서는 틀릴 때마다 생명 별을 하나 잃고, 가락을 완성하면 하나 되살아납니다.

### 점수와 별

| 항목 | 규칙 |
| --- | --- |
| 자리 배치 | `100 × (1 + 0.25 × min(조화, 12))` — 첫 배치 ×1.00, 연속 최대 ×4.00 |
| 실수 | 조화 0으로 초기화, 별 등급 하락 (무한의 가락은 생명 별 −1) |
| 별의 속삭임 | 빛 −150 (0 미만으로 내려가지 않음), 정답 자리를 표시, 무결·고요 보너스 상실 |
| 가락 완성 보너스 | 무결(실수 0) **+300**, 고요(속삭임 0) **+100** |
| 별 등급 | 실수 0·속삭임 0 → ★★★ · 실수 ≤1·속삭임 ≤1 → ★★☆ · 그 외 → ★☆☆ |

### 모드

| 모드 | 내용 |
| --- | --- |
| **이야기** | 6막 · 총 14가락. 제1막 여명의 자음(홑닿소리 14, 3가락) → 제2막 바람의 모음(홑홀소리 10, 3가락) → 제3막 쌍성의 자음(닿소리 19, 첫 가락은 홑소리 14자를 씨앗 별로) → 제4막 겹빛의 모음(홀소리 21, 첫 가락은 홑모음 10자를 씨앗 별로) → 제5막 마흔 개의 별(닿소리 19 + 홀소리 21) → 제6막 가나다의 노래(음절 가~하 14). 막을 모두 완성하면 다음 별자리가 열립니다. 최대 별 42개. |
| **무한의 가락** | 생명 별 3개. 글자 묶음과 씨앗 별의 수가 점점 까다로워지는 가락이 끝없이 이어집니다. 최고 기록은 저장됩니다. |
| **오늘의 별** | 날짜로 시드가 고정된 세 가락(자음 19 · 모음 21 · 음절 14). 생명 별 없이 실수해도 이어지며, 결과를 텍스트로 나눌 수 있습니다. |
| **연습의 뜰** | 6가지 글자 묶음 × 3난이도(넉넉히·보통·씨앗 둘), 속삭임 무한, **순서 미리보기** 켜고 끄기. 완성하면 다음 가락이 자동으로 이어집니다. |
| **순서 도감** | 닿소리 19·홀소리 21·음절 14의 전체 순서, 쌍소리·겹소리의 어원 표기(ㄱ+ㄱ, ㅗ+ㅐ …), 노래 암기법. |

### 조작

- **마우스/터치**: 떨어진 별 끌어다 놓기, 빈자리 누르기, `?`를 누르면 정답 자리 표시, `별의 속삭임` 버튼.
- **키보드**: `← → ↑ ↓` 빈자리 이동 · `Enter`/`Space` 놓기 · `H` 속삭임 · `P`/`Esc` 일시정지 · `M` 음소거.
- **일시정지 메뉴**: 계속하기, 이 가락 다시 부르기, 음악·효과음 전환, **한국어 ⇄ English 실시간 전환**(진행 상태 유지), 노는 법, 그만두기.
- 탭이 뒤로 가면 자동으로 일시정지합니다.

---

## 3. 한글 자모 순서 (게임에 담긴 규범)

```
닿소리 19  ㄱ ㄲ ㄴ ㄷ ㄸ ㄹ ㅁ ㅂ ㅃ ㅅ ㅆ ㅇ ㅈ ㅉ ㅊ ㅋ ㅌ ㅍ ㅎ
  홑소리 14  ㄱ    ㄴ ㄷ    ㄹ ㅁ ㅂ    ㅅ    ㅇ ㅈ    ㅊ ㅋ ㅌ ㅍ ㅎ
  쌍소리  5     ㄲ       ㄸ       ㅃ    ㅆ       ㅉ            (제 홑소리 바로 뒤)

홀소리 21  ㅏ ㅐ ㅑ ㅒ ㅓ ㅔ ㅕ ㅖ ㅗ ㅘ ㅙ ㅚ ㅛ ㅜ ㅝ ㅞ ㅟ ㅠ ㅡ ㅢ ㅣ
  홑소리 10  ㅏ    ㅑ    ㅓ    ㅕ    ㅗ          ㅛ ㅜ          ㅠ ㅡ    ㅣ
  겹소리 11    ㅐ    ㅒ    ㅔ    ㅖ    ㅘ ㅙ ㅚ       ㅝ ㅞ ㅟ       ㅢ   (뿌리 홑모음 곁)

음절 14    가 나 다 라 마 바 사 아 자 차 카 타 파 하
```

근거: 훈민정음 해례본(1446)의 자모 배열, 한글 맞춤법의 자모 순서, Unicode Hangul Compatibility Jamo(U+3131–U+318E)의 현대 한글 배열. 게임에 나오는 40자는 모두 현대 한글 자모이며 옛 자모(ㆁ·ㆆ·ㆍ 등)는 쓰지 않습니다. 자세한 규칙 지도는 [`design/knowledge.json`](design/knowledge.json)(K1~K5)에 있습니다.

---

## 4. 가락 엔진 (Garak Engine) v1.0.0

순수 클래식 스크립트(전역 `window.Garak`), 런타임 의존성 0, `file://`에서도 동작. 게임 규칙은 DOM·시계·난수를 모르는 순수 함수 묶음이고, 화면은 상태에서만 그립니다.

| 모듈 | 역할 |
| --- | --- |
| `engine/garak-core.js` | 수학·이징(`Ease`), 색 변환, 이벤트 이미터, 시드 고정 RNG(`Rng`, mulberry32), `Engine`(rAF 루프·타이머·트윈·일시정지) |
| `engine/garak-dom.js` | 선택자, 요소 생성기 `h()`, 아이콘 SVG 모음, 플로팅 텍스트, 리플, 애니메이션 재시작 |
| `engine/garak-i18n.js` | 점 표기 키, `{변수}` 보간, 폴백, 로케일 전환 이벤트, `data-i18n*` 일괄 적용 |
| `engine/garak-save.js` | localStorage 래퍼(실패 시 메모리 폴백) |
| `engine/garak-canvas.js` | `Stage`(DPR 대응 캔버스), `ParticleField`(스파크·링·파편·발광 입자) |
| `engine/garak-sky.js` | `SkyPainter`: 하늘 그라디언트, 성운, 반짝이는 별밭, 유성, 오로라 커튼, 혼천의 고리, 겹산, 부유하는 별가루, 테마 교차 전환 |
| `engine/garak-audio.js` | `AudioDirector`: 오음계 생성 음악(패드·드론·플럭·맥박·벨, 조화 단계에 따라 레이어 증가), 리버브, 자모 순서에 따라 음높이가 오르는 배치 종소리와 효과음 |
| `engine/garak-pointer.js` | `DragHelper`: 포인터 캡처 기반 드래그·탭 판별(마우스·터치·펜) |
| `engine/garak-ga-bridge.js` | `createBridge(def)`: Game-Anything `window.__GA__` v1 규약을 순수 규칙 정의 위에 노출 |

### 게임 규칙 (`game/rules.js`)

- 상태 `S`는 JSON 평문이며 난수기 `S._rng`가 상태 안에 들어 있어 **같은 시드 + 같은 행동 → 항상 같은 상태**입니다.
- `window.GAME_RULES = { init, actions, apply, status, progress, tags, env, helpers, build }`
- 액션: `place:<자리번호>`, `hint`, `wait`(idle). 배치·힌트·실수·가락 완성·진행 이벤트를 `S.events`에 남겨 화면이 연출에 사용합니다.
- `window.__GA__`(v1): `version, reset, state, status, legalActions, step, progress, snapshot, restore, actionTags, phase` + 화면용 `spec, task, on`.
- 헤드리스 `env` 훅: `observe`(미래 순서를 숨긴 좌석 시점), `toText`, `legal`, `task`, `setup`, `verify`, `counterfactual`(미래 순서·난수만 바꾼 두 변형), `reward`.
- 기본 제공 시나리오: `story(act,wave)`, `practice(setId,level)`, `daily(date)`, `endless`, `mixed(difficulty 1~4)`.

### 화면 (`game/main.js`, `game/style.css`, `game/index.html`)

- 테마 6종: `dawn`(홑닿소리) · `jade`(홑홀소리) · `violet`(쌍자음) · `sunset`(겹모음) · `aurora`(마흔 글자) · `gold`(음절). `setId`만 보고 하늘·UI 강조색·음악이 함께 바뀝니다.
- 캔버스 하늘·입자 위에 유리 질감 DOM UI를 얹고, 자리 타일은 CSS 그리드로 반응형 재배치합니다(와이드: 닿소리 10열/홀소리 11열, 휴대폰: 7열, 타일 크기는 뷰포트에 맞춰 자동 계산).
- 저장: `localStorage["garak.save.v1"]` — 막·가락별 최고 별/점수, 무한 최고 기록, 날짜별 오늘의 별, 설정(언어·음악·효과음·음소거·순서 미리보기).
- 접근성: 자리·버튼 `aria-label`, `aria-live` 코치/토스트, 포커스 링, 44px 이상 터치 타깃(휴대폰 47px), `prefers-reduced-motion` 존중, 키보드만으로 전체 플레이 가능.

### 딥링크 / 테스트용 쿼리

| 쿼리 | 예 | 뜻 |
| --- | --- | --- |
| `lang` | `?lang=en` | 언어 강제(`ko`/`en`) |
| `screen` | `?screen=story` | 홈 대신 이야기/연습 화면으로 시작 |
| `start` | `?start=story:4:1` · `practice:vowels-all:hard` · `daily:2026-12-17` · `endless` | 바로 그 모드로 진입(인트로 모달 표시) |
| `go=1` | `?start=story:5:0&go=1` | 인트로를 건너뛰고 즉시 플레이 |
| `seed` | `?seed=7` | 시드 고정 |
| `fast=1` | `?fast=1` | 애니메이션·대기 시간 단축 |

루트 `index.html`은 `game/index.html`로 쿼리·해시를 유지한 채 이동합니다.

---

## 5. Game-Anything과의 연결

HKUDS(홍콩대학교 데이터 인텔리전스 연구실)의 **[Game-Anything](https://github.com/HKUDS/Game-Anything)**(MIT)을 `vendor/Game-Anything`에 얕은 스파스 클론으로 내려받아(커밋 `0e13dda`) 그 규율을 읽고 따랐습니다. `vendor/`는 `.gitignore`에 있어 이 저장소에는 포함되지 않습니다.

| Game-Anything 규율 | 이 저장소의 구현 |
| --- | --- |
| 패키지 설명 | [`ga.json`](ga.json) — id, 제목, 도메인, 지식 목표, 진입점, 뷰포트, i18n, 기준선, `env` 선언 |
| 사용자 요구 보존 | [`requirements.json`](requirements.json) — 원문 `userWords`(frozen)와 R1~R5 |
| 규칙 지도 | [`design/knowledge.json`](design/knowledge.json) — K1~K5(규범 순서, 오개념, 출처, 메커니즘, 검증) |
| 기준선 정책 | [`agents/informed.mjs`](agents/informed.mjs)(정답 순서를 아는 기준선), [`agents/random.mjs`](agents/random.mjs) |
| 브라우저 API | `window.__GA__` v1, `window.__GA_READY__`, `?seed=`, `?fast=1`, `data-ga-action`(빈자리 `place:<i>`, `hint`) |
| 헤드리스 환경 | `GAME_RULES.env` 훅 + `scripts/benchmark.mjs`로 기준선 비교 |
| 지식 태그 | `actionTags`: 자모 종류에 따라 `K1~K5`의 `:follow`/`:violate` |
| 앱 국제화 | `game/i18n/ko.json`·`en.json`(원본) → `scripts/build-i18n.mjs`가 `bundle.js` 생성, `?lang=` 즉시 전환 |

> 참고: 이 환경에는 Node.js가 없어 `ga` CLI 검증 자체는 실행하지 않았고, 대신 같은 규약을 따르는 자체 단위·E2E·기준선 검증을 갖췄습니다.

### 기준선 비교 (`bun scripts/benchmark.mjs`, 과제별 24시드)

| 과제 | informed 성공률 / 평균 빛 / 평균 실수 | legal-random 성공률 / 평균 빛 / 평균 실수 |
| --- | --- | --- |
| 이야기 1막 첫 가락 (홑닿소리) | 100% / 1,900 / 0.0 | 100% / 992 / 27.1 |
| 이야기 3막 첫 가락 (쌍자음만 배치) | 100% / 1,150 / 0.0 | 100% / 664 / 10.2 |
| 이야기 4막 첫 가락 (겹모음만 배치) | 100% / 2,875 / 0.0 | 100% / 1,309 / 45.0 |
| 이야기 5막 (마흔 글자) | 100% / 10,450 / 0.0 | **0%** / 770 / 192.4 |
| 이야기 6막 (음절) | 100% / 2,875 / 0.0 | 100% / 1,330 / 46.0 |
| mixed 난이도 3 | 100% / 4,192 / 0.0 | 96% / 1,594 / 99.8 |
| mixed 난이도 4 | 100% / 6,033 / 0.0 | **58%** / 1,340 / 137.6 |
| 연습 자음 19 보통 | 100% / 4,050 / 0.0 | 100% / 1,583 / 97.0 |

(무한의 가락은 끝이 없어 '성공' 대신 빛으로 비교합니다: informed 83,383 vs random 17. informed는 모든 과제에서 실수 0·속삭임 0으로 완주합니다.)

---

## 6. 프로젝트 구조

```
game_anything/
├─ index.html                 # 루트 진입 → game/index.html 로 이동
├─ .nojekyll                  # GitHub Pages 그대로 서빙
├─ ga.json / requirements.json / design/knowledge.json
├─ agents/informed.mjs · random.mjs
├─ engine/                    # 가락 엔진 (core, dom, i18n, save, canvas, sky, audio, pointer, ga-bridge)
├─ game/
│  ├─ index.html · style.css · main.js · rules.js
│  ├─ data/hangul.js          # 자모 40자·음절 14자·묶음 6종·이야기 6막·무한/오늘 설정
│  └─ i18n/{ko,en}.json + bundle.js
├─ scripts/                   # build-i18n.mjs · serve.mjs · shots.mjs · benchmark.mjs
├─ tests/                     # data-rules.test.mjs · i18n-engine.test.mjs · e2e.mjs
├─ docs/screenshots/          # README용 스크린숏
└─ vendor/Game-Anything/      # (미커밋) 참고용 HKUDS/Game-Anything
```

## 7. 실행과 검증

```bash
bun install                       # playwright-core (개발용, E2E·스크린숏 전용)
bun run serve                     # http://127.0.0.1:4173/game/index.html
bun run build:i18n                # i18n JSON → bundle.js (--check로 최신 여부 확인)
bun test tests/                   # 단위 테스트 34개 (데이터·규칙·브리지·i18n·엔진 유틸)
bun tests/e2e.mjs                 # 실제 Chrome E2E 83개 검사 (서버 실행 중이어야 함)
bun scripts/benchmark.mjs         # informed vs random 기준선 비교
bun run shots                     # 주요 화면 스크린숏 → shots/ (로컬 Chrome 사용)
```

E2E는 이야기 완주·결과·저장, 일시정지·실시간 언어 전환(상태 불변), 힌트·키보드·드래그, 연습 자동 이어가기, 무한 모드 생명 별·최고 기록, 오늘의 별 3가락·공유, 휴대폰(390×844) 넘침 없음·44px 터치 타깃·마흔 글자 완주, 홈 언어 전환·음소거 저장을 확인합니다.

## 8. 배포

- 저장소: <https://github.com/soccess/ganada-melody-of-stars>
- GitHub Pages: `main` 브랜치 루트 → <https://soccess.github.io/ganada-melody-of-stars/> (`/game/index.html`이 본편, 루트는 리다이렉트)
- 빌드 단계가 없는 정적 사이트입니다. 폰트는 Google Fonts(Noto Serif KR, Noto Sans KR, Cormorant Garamond)에서 불러오며 네트워크가 없어도 시스템 명조/고딕으로 정상 동작합니다.

## 9. 라이선스 및 크레딧

- 이 저장소의 코드·문서·스크린숏: **MIT © 2026 soccess** ([`LICENSE`](LICENSE)).
- **Game-Anything** (HKUDS, MIT): `window.__GA__` v1 API 규약과 패키지 규율(ga.json, knowledge.json, 기준선 정책)의 참고. 게임 규칙·엔진·아트·음악은 이 저장소에서 독자적으로 작성했습니다.
- 글꼴: Noto Serif KR · Noto Sans KR · Cormorant Garamond (SIL Open Font License 1.1, Google Fonts 경유).
- 이미지·음원 에셋 없음: 하늘, 별, 입자, 음악, 효과음은 모두 실행 중 코드로 생성됩니다.
