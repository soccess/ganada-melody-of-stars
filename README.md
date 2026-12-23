# 가나다: 별의 가락 · GANADA: Melody of the Stars

> 흩어진 한글 자모 마흔 개를 제 별자리로 되돌리는 소리의 퍼즐. 그 위에, 손끝으로 자모의 필순을 따라 그리며 별자리를 깨우는 기초단계 게임 **별길 따라쓰기**를 더했습니다.
> **가락 엔진(Garak Engine) v1.0.0** 위에서 돌아가며, 홍콩대학교 HKUDS의 **Game-Anything** 패키지 규율(순수 규칙 · 지식 지도 · `window.__GA__` v1 · 에이전트 기준선)에 맞춰 빚었습니다.
> 모두가 쉽게 따라올 수 있도록 **크롬 TTS 읽어주기**, **`?` 버튼의 다섯 단계 쉬운 힌트(글자 조각 몇 개 → 전체 순서 → 정답 자리)**, 따라쓰기의 **별의 속삭임·시범 보기**, 고대비·글자 크기·차분한 화면을 갖췄습니다. 무작위 **글쇠 줄세우기**(자모·가~하·초성/중성/종성/종합 음절 정렬)도 더했습니다. **교사 옵션**에서 같은 글자를 **3·5·10회 또는 계속 반복 따라쓰기**, 획 두께, 시범·속삭임 허용, 힌트 최대 단계, 코스 순서 잠금, 진행 초기화를 조절하며, 트리플 A 비주얼 패스로 하늘·유리 UI·따라쓰기 관측 창 캔버스를 새로 빚었습니다. → [읽기·화면 지원 안내](docs/special-education.md) · [따라쓰기 설계](docs/tracing.md) · [교사 옵션 안내](docs/teacher-options.md) · [작업 기록](WORK_LOG.txt)

**▶ 바로 플레이: <https://soccess.github.io/ganada-melody-of-stars/>**
**▶ 별길 따라쓰기 바로가기: <https://soccess.github.io/ganada-melody-of-stars/game/index.html?screen=trace>**

![가나다: 별의 가락 — 홈 화면](docs/screenshots/home-desktop.png)

| 이야기 · 제1막 | 마흔 개의 별 (40자) | 결과 |
| --- | --- | --- |
| ![play](docs/screenshots/play-dawn-act1.png) | ![forty stars](docs/screenshots/play-forty-stars.png) | ![result](docs/screenshots/result-story.png) |

| `?` 단계별 힌트 (2단계) | 읽어주기 · 접근성 설정 | 일시정지 메뉴 (읽어주기 토글) |
| --- | --- | --- |
| ![hint ladder](docs/screenshots/hint-ladder.png) | ![accessibility settings](docs/screenshots/a11y-settings.png) | ![pause](docs/screenshots/pause.png) |

| 별길 따라쓰기 · ㅎ (두 획 완성 + 동그란 획 반쯤) | 별자리 완성 (★ 3) | 코스 축하 (새벽 홀소리 30 / 30) |
| --- | --- | --- |
| ![trace desktop](docs/screenshots/trace-desktop.png) | ![trace done](docs/screenshots/trace-done.png) | ![trace celebration](docs/screenshots/trace-celebration.png) |

| 태블릿 세로 (820×1180, 손가락 터치) | 휴대폰 (390×844, 손가락 터치) | English · 고대비 + 큰 글자 |
| --- | --- | --- |
| ![trace tablet](docs/screenshots/trace-tablet.png) | ![trace phone](docs/screenshots/trace-phone.png) | ![trace english](docs/screenshots/trace-en.png) ![trace contrast](docs/screenshots/trace-contrast.png) |

---

## 1. 어떤 게임인가

해 질 녘 하늘에 한글 자모가 별이 되어 흩어졌습니다. 손에 든 **떨어진 별**(글자)을 **빈자리**에 놓아, 닿소리 ㄱ→ㅎ과 홀소리 ㅏ→ㅣ, 쌍자음과 겹모음이 제자리를 찾는 별자리를 완성합니다.

- **퀴즈가 아니라 게임입니다.** 문제를 내고 외우게 하지 않습니다. 양옆에 이미 놓인 별을 알려 주는 **이웃의 소리**를 읽고, 순서를 떠올려 자리를 고르는 긴장감 속에서 규칙이 몸에 붙습니다.
- **여섯 개의 하늘, 여섯 개의 가락.** 막마다 팔레트·음계·별자리 배치가 달라지고, 홈·이야기·연습 화면도 글자 묶음에 맞는 하늘로 물듭니다.
- **밤하늘은 코드가 그립니다.** 캔버스 2장(하늘·입자)과 Web Audio만으로 은하수, 오로라, 혼천의 고리, 산등성이, 유성, 별가루, 그리고 계면조/오음계 생성 음악과 가야금 같은 타격음·종소리를 실시간 합성합니다. 외부 게임 엔진도, 이미지·음원 파일도 없습니다.
- **배우는 길을 조절합니다.** `?` 힌트는 아주 쉬운 글자 조각 힌트에서 시작해 조각을 더 펼치고, 전체 자음·모음 순서를 보여 준 뒤, 정답 자리까지 다섯 단계로 안내합니다. 크롬 TTS가 힌트와 안내를 읽어 줍니다. 글자 크기·고대비·차분한 화면·자동 읽어주기는 기기에 저장됩니다. 설계는 [docs/special-education.md](docs/special-education.md)에 정리했습니다.
- **기초단계, 별길 따라쓰기.** 마흔 자모의 필순을 손가락으로 따라 그리는 새 모드가 홈 메뉴에 있습니다. 점선 별길을 따라가면 획마다 오음계 가락이 울리고 별가루가 흩날리며, 별자리가 깨어나면 별 등급·정확도·별빛 점수·연속 별빛이 쌓입니다. → [2. 별길 따라쓰기](#2-별길-따라쓰기-기초단계--한글-자모-필순-따라쓰기) · [docs/tracing.md](docs/tracing.md)

### 스크린숏

| | |
| --- | --- |
| ![story map](docs/screenshots/story-map.png) **이야기 — 별자리 지도** | ![act modal](docs/screenshots/act-modal.png) **막 선택 — 가락 목록** |
| ![practice](docs/screenshots/practice.png) **연습의 뜰** | ![practice guide](docs/screenshots/practice-guide.png) **순서 미리보기를 켠 연습** |
| ![order codex](docs/screenshots/order-codex.png) **순서 도감** | ![daily result](docs/screenshots/result-daily.png) **오늘의 별 — 결과** |
| ![phone](docs/screenshots/play-phone-forty-stars.png) **휴대폰 — 마흔 개의 별** | ![phone home](docs/screenshots/home-phone.png) **휴대폰 — 홈 (별길 따라쓰기 카드 포함)** |
| ![trace tablet](docs/screenshots/trace-tablet.png) **태블릿 세로 — 손가락으로 ㄹ 따라쓰기** | ![trace contrast](docs/screenshots/trace-contrast.png) **고대비 + 큰 글자 — ㅎ 쓰는 순서** |

---

## 2. 별길 따라쓰기 (기초단계) — 한글 자모 필순 따라쓰기

> 손끝으로 별길을 그으면, 자모의 획마다 가락이 울린다. 자세한 설계·필순 근거·기준선은 [docs/tracing.md](docs/tracing.md).

- **마흔 자모, 네 코스.** `새벽 홀소리`(ㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣ, jade) → `여명의 닿소리`(ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ, dawn) → `쌍둥이 닿소리`(ㄲㄸㅃㅆㅉ, violet) → `겹빛 홀소리`(ㅐㅒㅔㅖㅘㅙㅚㅝㅞㅟㅢ, sunset). 코스는 처음부터 모두 열려 있고, 코스를 다 그리면 축하 화면이 열립니다.
- **한 획의 여정.** 반짝이는 **시작 별**(번호 배지)에 손가락을 대고 점선 **별길**을 필순·방향대로 따라가면 지나간 길이 별가루 잉크와 혜성 꼬리로 빛납니다. 별길을 살짝 벗어나도 진행은 되돌아가지 않고 부드러운 안내가 돌아옵니다.
- **획마다 울리는 가락.** 획을 끝낼 때마다 현재 하늘의 오음계에서 다음 음이 종소리로 울립니다. 자모마다 코스에서의 자리가 달라 각 글자가 제 선율 조각을 노래합니다.
- **별자리 완성 의식.** 마지막 획이 끝나면 별가루가 터지고 완성 카드가 열립니다 — ★ 1~3등급, 정확도, 별빛 점수, `새 기록!` 배지, `시범 보기 도움` 표시, 결과 크롬 TTS 낭독. 이어서 `다음 글자`로 코스를 채워 갑니다.
- **재미 요소.** 시범 없이 ★★★를 이으면 **연속 별빛**이 쌓이고, 코스를 다 쓰면 **코스 축하 카드**(모은 별·글자 타일·`다음 코스로`), 40자를 다 쓰면 **"마흔 별의 필경사!"**가 열립니다. 홈 카드에는 `새 별 · 첫걸음` 깃발과 모은 별 배지(★ n/120)가 붙습니다.
- **혼자 쓰기.** `안내 별길` 스위치를 끄면 점선이 사라지고 흐린 윤곽과 시작 별만 남아 기억으로 쓰게 됩니다(설정 저장).
- **반복 따라쓰기.** 오른쪽 `반복 따라쓰기` 스위치를 켜고 `3회 · 5회 · 10회 · 계속` 중에서 고르면 같은 글자를 정한 횟수만큼 되풀이해 씁니다. 완성 카드의 `같은 글자 또 쓰기 (2/3)` 또는 캔버스에서 `Space`·`Enter`로 다음 반복을 이어 가고, 진행 칩이 `반복 2 / 3`처럼 남은 횟수를 보여 줍니다. 교사 옵션에서도 같은 설정을 바꿀 수 있으며 `?repeat=3`·`?repeat=0` 딥링크로도 열 수 있습니다.
- **교사 옵션.** 홈의 `교사 옵션` 카드나 일시정지 메뉴에서 반복 횟수, 따라쓰기 획 두께(보통·굵게·아주 굵게), 안내 별길 기본값, 시범 보기·별의 속삭임 허용, 퍼즐 힌트 최대 단계(1~4단계), 코스 순서 잠금, 학습 진행 요약, 따라쓰기 진행 초기화·교사 설정 기본값 복원을 설정합니다. 모든 설정은 기기에 저장되고 즉시 적용됩니다. → [docs/teacher-options.md](docs/teacher-options.md)
- **특수교육 지원.** `별의 속삭임`(`H`)이 지금 글자의 획 이름·방향을 코치 줄·점선 강조·크롬 TTS로 알려 주고, `시범 보기`(`Space`)는 시범 혜성이 지금 획을 그어 보여 줍니다(별 2개 상한, 모두 시범이면 1개 — 최소 촉진 발판). 실패·시간 제한은 없습니다. 3단계 글자 크기, 고대비, 차분한 화면, 44px 이상 터치 목표, 스크린리더용 캔버스 설명과 `aria-live` 코치가 모두 적용됩니다.
- **입력.** 태블릿·휴대폰 **손가락 드래그**(Pointer Events + 포인터 캡처 + `touch-action: none` + 병합 이벤트 + 첫 포인터만 추적하는 팜 리젝션), 펜, 마우스. `← →` 이전·다음 글자, `Enter`/`Space` 시범 보기(캔버스 포커스), `Esc` 취소·홈, `H` 속삭임, `R` 다시 듣기, `M` 음소거. 헤더 `EN/한`으로 진행을 유지한 채 실시간 언어 전환.
- **딥링크.** `?screen=trace` · `?start=trace:vowel-first:0` · `?start=trace:cons-first:3` · `?start=trace:ㅎ` · `?screen=trace&course=vowel-twins&index=5`.

| 항목 | 규칙 |
| --- | --- |
| 별 등급 | 정확도 ≥ 0.74 → ★★★ · ≥ 0.46 → ★★☆ · 그 외 → ★☆☆ (정확도 = 완료 획 품질 평균, 시범 획은 0.55) |
| 시범 보기 상한 | 한 획이라도 시범을 쓰면 최대 ★★☆, 모든 획을 시범으로 채우면 ★☆☆ |
| 별빛 점수 | `round(정확도 × 1000) + 별 × 100` (글자별 최고 기록 저장) |
| 연속 별빛 | 시범 없이 ★★★ 완성 시 +1, 아니면 0 (최고 기록 저장) |
| 코스 완성 | 코스의 모든 글자가 ★ 1개 이상이면 축하 · 40자 모두 ★ 1개 이상이면 "마흔 별의 필경사!" |
| 안내 별길 | 켜기(점선 별길) / 끄기(혼자 쓰기) — `garak.save.v1.settings.traceGuide` |
| 진행 저장 | `garak.save.v1.trace.glyphs[자모] = { stars, best, bestAcc, plays }` |

---

## 3. 놀이 방식

1. 손 가운데 **떨어진 별**(지금 놓을 글자)을 빈자리로 **끌어다 놓거나**, 빈자리를 **눌러서** 놓습니다.
2. 양옆 패널 **이웃의 소리**는 지금 글자가 들어갈 자리의 좌우에 이미 놓인 별(또는 `처음`·`끝`)을 보여 줍니다. 씨앗 별과 손에 든 별, 이웃의 소리만으로 정답 자리가 유일하게 정해집니다.
3. 맞히면 연달아 **조화**가 쌓여 더 많은 **빛**을 얻고, 틀리면 조화가 끊기며 이웃의 소리와 코치가 다시 살펴보라고 알려 줍니다.
4. 한 가락을 다 채우면 **별(★)** 을 받습니다. **무한의 가락**에서는 틀릴 때마다 생명 별을 하나 잃고, 가락을 완성하면 하나 되살아납니다.

### 점수와 별

| 항목 | 규칙 |
| --- | --- |
| 자리 배치 | `100 × (1 + 0.25 × min(조화, 12))` — 첫 배치 ×1.00, 연속 최대 ×4.00 |
| 실수 | 조화 0으로 초기화, 별 등급 하락 (무한의 가락은 생명 별 −1) |
| 힌트(?) 단계별 속삭임 | 단계마다 빛 −150 (0 미만으로 내려가지 않음). 1~4단계는 정답 자리를 밝히지 않고 글자 조각 3개 → 조각 5개 → 전체 순서 → 빈자리 범위만 알려 주며, 5단계에서 정답 자리를 표시. 무결·고요 보너스 상실 |
| 가락 완성 보너스 | 무결(실수 0) **+300**, 고요(힌트 0) **+100** |
| 별 등급 | 실수 0·힌트 0 → ★★★ · 실수 ≤1·힌트 ≤1 → ★★☆ · 그 외 → ★☆☆ |

### 모드

| 모드 | 내용 |
| --- | --- |
| **이야기** | 6막 · 총 14가락. 제1막 여명의 자음(홑닿소리 14, 3가락) → 제2막 바람의 모음(홑홀소리 10, 3가락) → 제3막 쌍성의 자음(닿소리 19, 첫 가락은 홑소리 14자를 씨앗 별로) → 제4막 겹빛의 모음(홀소리 21, 첫 가락은 홑모음 10자를 씨앗 별로) → 제5막 마흔 개의 별(닿소리 19 + 홀소리 21) → 제6막 가나다의 노래(음절 가~하 14). 막을 모두 완성하면 다음 별자리가 열립니다. 최대 별 42개. |
| **무한의 가락** | 생명 별 3개. 글자 묶음과 씨앗 별의 수가 점점 까다로워지는 가락이 끝없이 이어집니다. 힌트 무한(별마다 5단계), 최고 기록은 저장됩니다. |
| **오늘의 별** | 날짜로 시드가 고정된 세 가락(자음 19 · 모음 21 · 음절 14). 생명 별 없이 실수해도 이어지며, 가락마다 힌트 5번, 결과를 텍스트로 나눌 수 있습니다. |
| **연습의 뜰** | 6가지 글자 묶음 × 3난이도(넉넉히·보통·씨앗 둘), 힌트 무한(별마다 5단계), **순서 미리보기** 켜고 끄기. 완성하면 다음 가락이 자동으로 이어집니다. |
| **순서 도감** | 닿소리 19·홀소리 21·음절 14의 전체 순서, 쌍소리·겹소리의 어원 표기(ㄱ+ㄱ, ㅗ+ㅐ …), 노래 암기법. |
| **별길 따라쓰기** | 기초단계. 자모 40자를 네 코스(새벽 홀소리 10 · 여명의 닿소리 14 · 쌍둥이 닿소리 5 · 겹빛 홀소리 11)로 필순대로 따라 쓰기. 별 등급(★ 1~3)·정확도·별빛 점수·연속 별빛·코스 축하·홈 배지 저장. → [2. 별길 따라쓰기](#2-별길-따라쓰기-기초단계--한글-자모-필순-따라쓰기) |

### 조작

- **마우스/터치**: 떨어진 별 끌어다 놓기, 빈자리 누르기. `?` 버튼을 누르면 아주 쉬운 글자 조각 힌트부터 한 단계씩 자세해지고(다섯 번째에 정답 자리 표시), HUD의 다시 듣기·접근성 버튼과 일시정지 메뉴의 `별의 속삭임` 토글로 읽어주기와 화면 설정을 조절합니다.
- **따라쓰기(태블릿·휴대폰 터치)**: 시작 별에 손가락을 대고 점선 별길을 드래그. `별의 속삭임`·`시범 보기`·`다시 쓰기`·`이전/다음 글자`, `안내 별길` 토글, 헤더 `EN/한` 언어 전환. 키보드는 `Space`/`Enter` 시범 보기(캔버스 포커스), `Esc` 취소·홈, `H` 속삭임, `← →` 글자 이동, `R` 다시 듣기, `M` 음소거.
- **키보드**: `← → ↑ ↓` 빈자리 이동 · `Enter`/`Space` 놓기 · `H` 힌트(다음 단계) · `R` 마지막 안내 다시 듣기 · `P`/`Esc` 일시정지 · `M` 음소거.
- **일시정지 메뉴**: 계속하기, 이 가락 다시 부르기, 음악·효과음·읽어주기 전환, **읽어주기 · 접근성 설정**, **한국어 ⇄ English 실시간 전환**(진행 상태 유지), 노는 법, 그만두기.
- 탭이 뒤로 가면 자동으로 일시정지합니다.

---

## 4. 읽기·화면 지원 — Chrome TTS · 단계별 쉬운 힌트

자세한 배경과 설계는 [docs/special-education.md](docs/special-education.md)에 있습니다.

### `?` 버튼: 아주 쉬운 힌트 → 정답 자리 (least-to-most prompting)

| 단계 | 이름 | 안내 내용 | 카드 그림 / 보드 위 단서 | 정답 자리 |
| --- | --- | --- | --- | --- |
| 1 | 아주 쉬운 힌트 | 짧은 글자 조각 3글자와 ★ (예: `ㄷ · ★ · ㅁ`) | 카드에 3글자 조각, ★ 표시 / 보드의 해당 글자 점선 강조 | 공개 안 함 |
| 2 | 조금 더 보기 | 같은 조각을 5글자로 펼침 (예: `ㄱ · ㄴ · ㄷ · ★ · ㅁ`) | 카드에 5글자 조각 / 보드의 해당 글자 점선 강조 | 공개 안 함 |
| 3 | 전체 순서 보기 | 현재 묶음의 모든 자음·모음 순서(마흔 글자는 두 줄)와 ★ | 카드에 전체 순서 줄 | 공개 안 함 |
| 4 | 거의 다 왔어요 | 왼쪽·오른쪽 이웃 별과 빈자리 (예: "점선 안을 보세요. 왼쪽은 ㅋ, 오른쪽은 ㅍ.") | 빈자리 구간 전체에 점선 강조 | 공개 안 함 |
| 5 | 정답 자리 | 정확한 자리 번호 (예: "여기에 놓으세요! 정답은 12번 자리예요.") | 정답 자리 하나에 금빛 테두리·✦ | 공개 |

- 단계마다 빛 −150, 별마다 다섯 단계까지이며, 다음 별을 놓으면 다시 1단계부터 시작합니다.
- 이야기·오늘의 별은 가락마다 5번, 연습의 뜰·무한의 가락은 무제한(별마다 5단계)입니다.
- 힌트 카드는 `aria-live="polite"`로 낭독되고, 같은 문장을 크롬 TTS가 소리로도 읽어 줍니다.

### Chrome TTS 읽어주기 (`engine/garak-tts.js`)

- Web Speech API(`window.speechSynthesis` + `SpeechSynthesisUtterance`)만 사용합니다. 외부 라이브러리·음원 파일이 없습니다.
- Chrome의 `Google 한국의` 등 Google 음성을 우선 선택하고, `voiceschanged`와 지연 재조회로 비동기 음성 목록을 반영합니다. 목소리를 직접 고를 수도 있습니다.
- Chrome이 긴 문장을 끊지 않도록 문장부호·길이 기준으로 나눠 이어 읽고, 일시정지·재개·취소를 게임 상태와 맞춥니다.
- 읽어 주는 대상: `?` 힌트 각 단계, 자동 읽어주기(새 별·시작 안내·오답 안내·결과), 미리 듣기, 다시 듣기(`R`). 따라쓰기에서는 시작 안내·글자 이름·`별의 속삭임`·`시범 보기` 획 설명·완성 결과·코스 축하를 읽어 줍니다.
- 자모 발음은 `spoken` 값(ㄲ → 쌍기역, ㅘ → 와, ㅢ → 의)으로, 영어 로케일에서는 로마자로 읽습니다. 따라쓰기의 별 등급·코스 축하·획 이름(`trace.*`)도 같은 내레이터를 씁니다.

### 표시·조작 설정 (홈 「읽어주기 · 접근성」, HUD 아이콘, 일시정지 메뉴)

| 설정 | 선택지 | 효과 |
| --- | --- | --- |
| 읽어주기 | 켜기 / 끄기 (기본 켜기) | 크롬 TTS 사용 |
| 자동 읽어주기 | 켜기 / 끄기 | 새 별·안내·결과를 자동으로 읽음 |
| 읽기 속도 | 느리게 0.7 / 보통 0.9 / 빠르게 1.1 | 발화 속도 |
| 목소리 | 자동 / Chrome 음성 목록 | 선호 음성 저장 |
| 글자 크기 | 보통 100% / 크게 125% / 아주 크게 150% | 힌트 카드·코치·모달·메뉴·HUD 글자 확대 |
| 고대비 화면 | 켜기 / 끄기 | 불투명 어두운 표면, 흰 테두리, 노란 강조, 점선/실선/✦로 모양 구분 |
| 차분한 화면 | 켜기 / 끄기 | 입자·번쩍임·흔들림·전환 최소화 |

- 새 조작부는 44×44 CSS px 이상이며, 설정은 `localStorage["garak.save.v1"].settings`에 저장되어 새로고침 후에도 유지됩니다.
- 모든 설정은 한국어·English 화면에서 즉시 반영되고, 모달을 다시 열어도 유지됩니다.

### 교사 옵션 (`교사 옵션` 카드 · 일시정지 메뉴)

| 설정 | 선택지 | 효과 |
| --- | --- | --- |
| 반복 따라쓰기 | 켜기 / 끄기 + 3회·5회·10회·계속 | 완성 후 같은 글자를 이어서 반복(순수 규칙 `repeat` 행동, `repeatTarget`/`repeatDone`/`iteration` 관찰) |
| 획 두께 | 보통 / 굵게(×1.18) / 아주 굵게(×1.36) | 따라쓰기 안내 별길·완성 획·시작 별·혜성의 시각 두께 |
| 안내 별길 보여 주기 | 켜기 / 끄기 | 점선 별길 기본 표시 또는 ‘혼자 쓰기’ |
| 시범 보기 허용 | 켜기 / 끄기 | 끄면 시범 보기 버튼·`Space`가 잠김 |
| 별의 속삭임 허용 | 켜기 / 끄기 | 끄면 속삭임 버튼·`H`가 잠김 |
| 퍼즐 힌트 최대 단계 | 1 / 2 / 3 / 4단계 | `?` 힌트 상한. 4단계는 정답 자리, 1~3단계는 규칙·어원·범위까지만 |
| 코스 순서 잠금 | 켜기 / 끄기 | 앞 코스를 모두 완성해야 다음 따라쓰기 코스가 열림 |
| 학습 진행 | 요약 표시 | 따라쓰기 완성 자수·별·연습 횟수·이야기 별 |
| 진행 초기화 | 두 번 눌러 확인 | 따라쓰기 기록만 초기화(이야기·오늘의 별·설정 유지) |
| 교사 설정 기본값 | 버튼 | 교사 옵션 항목만 기본값으로 복원 |

- 모든 교사 옵션은 `localStorage["garak.save.v1"].settings`에 저장되며 44px 이상 조작 영역, 키보드 포커스, `aria-checked`/`aria-live` 안내, 고대비·글자 크기 확대를 지원합니다.
- 자세한 설계와 검증은 [docs/teacher-options.md](docs/teacher-options.md)에 있습니다.

---

## 5. 한글 자모 순서 (게임에 담긴 규범)

```
닿소리 19  ㄱ ㄲ ㄴ ㄷ ㄸ ㄹ ㅁ ㅂ ㅃ ㅅ ㅆ ㅇ ㅈ ㅉ ㅊ ㅋ ㅌ ㅍ ㅎ
  홑소리 14  ㄱ    ㄴ ㄷ    ㄹ ㅁ ㅂ    ㅅ    ㅇ ㅈ    ㅊ ㅋ ㅌ ㅍ ㅎ
  쌍소리  5     ㄲ       ㄸ       ㅃ    ㅆ       ㅉ            (제 홑소리 바로 뒤)

홀소리 21  ㅏ ㅐ ㅑ ㅒ ㅓ ㅔ ㅕ ㅖ ㅗ ㅘ ㅙ ㅚ ㅛ ㅜ ㅝ ㅞ ㅟ ㅠ ㅡ ㅢ ㅣ
  홑소리 10  ㅏ    ㅑ    ㅓ    ㅕ    ㅗ          ㅛ ㅜ          ㅠ ㅡ    ㅣ
  겹소리 11    ㅐ    ㅒ    ㅔ    ㅖ    ㅘ ㅙ ㅚ       ㅝ ㅞ ㅟ       ㅢ   (뿌리 홑모음 곁)

음절 14    가 나 다 라 마 바 사 아 자 차 카 타 파 하
```

근거: 훈민정음 해례본(1446)의 자모 배열, 한글 맞춤법의 자모 순서, Unicode Hangul Compatibility Jamo(U+3131–U+318E)의 현대 한글 배열. 게임에 나오는 40자는 모두 현대 한글 자모이며 옛 자모(ㆁ·ㆆ·ㆍ 등)는 쓰지 않습니다. 자세한 규칙 지도는 [`design/knowledge.json`](design/knowledge.json)(K1~K6)에 있습니다.

**필순(K6, 따라쓰기).** 위에서 아래로, 왼쪽에서 오른쪽으로. 꺾어 쓸 수 있는 곳은 한 획(ㄱ·ㄴ). 1획 `ㄱ ㄴ ㅇ ㅡ ㅣ` · 2획 `ㄷ ㅅ ㅈ ㅋ ㅏ ㅓ ㅗ ㅜ` · 3획 `ㄹ ㅁ ㅊ ㅌ ㅎ ㅑ ㅕ ㅛ ㅠ` · 4획 `ㅂ ㅍ`. ㅇ은 맨 위에서 시계 반대 방향, ㄹ은 ㄱ→가운데 획→ㄴ의 세 획, ㅁ은 왼쪽 세로획→위·오른쪽 획→아래 획, ㅂ은 두 세로획→가운데→아래 획, ㅈ·ㅊ은 교과서 손글씨 2·3획(꼭지가 첫 획). 쌍자음·겹모음은 왼쪽 글자 다음 오른쪽 글자. 출처: 마이 가나다 「가나다 획순」, Cerebite 「한글 따라쓰기」(2026-12-17 확인) — 자세한 표와 경계는 [docs/tracing.md](docs/tracing.md).

---

## 6. 가락 엔진 (Garak Engine) v1.0.0

순수 클래식 스크립트(전역 `window.Garak`), 런타임 의존성 0, `file://`에서도 동작. 게임 규칙은 DOM·시계·난수를 모르는 순수 함수 묶음이고, 화면은 상태에서만 그립니다.

| 모듈 | 역할 |
| --- | --- |
| `engine/garak-core.js` | 수학·이징(`Ease`), 색 변환, 이벤트 이미터, 시드 고정 RNG(`Rng`, mulberry32), `Engine`(rAF 루프·타이머·트윈·일시정지) |
| `engine/garak-dom.js` | 선택자, 요소 생성기 `h()`, 아이콘 SVG 모음(`quill`·`undo` 포함), 플로팅 텍스트, 리플, 애니메이션 재시작 |
| `engine/garak-i18n.js` | 점 표기 키, `{변수}` 보간, 폴백, 로케일 전환 이벤트, `data-i18n*` 일괄 적용 |
| `engine/garak-save.js` | localStorage 래퍼(실패 시 메모리 폴백) |
| `engine/garak-canvas.js` | `Stage`(DPR 대응 캔버스), `ParticleField`(스파크·링·파편·발광 입자) |
| `engine/garak-sky.js` | `SkyPainter`: 하늘 그라디언트, 성운, 반짝이는 별밭, 유성, 오로라 커튼, 혼천의 고리, 겹산, 부유하는 별가루, 테마 교차 전환 |
| `engine/garak-audio.js` | `AudioDirector`: 오음계 생성 음악(패드·드론·플럭·맥박·벨, 조화 단계에 따라 레이어 증가), 리버브, 자모 순서에 따라 음높이가 오르는 배치 종소리와 효과음, 따라쓰기 `traceStart`·`traceNote`(획마다 오르는 음)·`traceDone`·`traceNudge` |
| `engine/garak-pointer.js` | `DragHelper`: 포인터 캡처 기반 드래그·탭 판별(마우스·터치·펜) |
| `engine/garak-tts.js` | `TTS` (Narrator): 크롬 `speechSynthesis` 래퍼 — Google 한국어 음성 우선 선택, 비동기 음성 목록, 문장 분할, 일시정지·재개·취소, 미리듣기·다시듣기 기록 |
| `engine/garak-ga-bridge.js` | `createBridge(def)`: Game-Anything `window.__GA__` v1 규약을 순수 규칙 정의 위에 노출 |

### 게임 규칙 (`game/rules.js`)

- 상태 `S`는 JSON 평문이며 난수기 `S._rng`가 상태 안에 들어 있어 **같은 시드 + 같은 행동 → 항상 같은 상태**입니다.
- `window.GAME_RULES = { init, actions, apply, status, progress, tags, env, helpers, build }`
- 액션: `place:<자리번호>`, `hint`(누를 때마다 1→2→3→4→5단계로 상승하는 단계별 힌트), `wait`(idle). 배치·힌트·실수·가락 완성·진행 이벤트를 `S.events`에 남겨 화면이 연출에 사용합니다. 힌트 이벤트에는 `level`, `maxLevel`, `reveal`이 들어가고, 정답 자리(`hintIndex`)는 5단계에서만 설정됩니다.
- `helpers.hintFor(S, level)`은 글자 종류·어원(`from`)·앞뒤 차례(`prev`/`next`)·양옆 이웃(`left`/`right`)·빈자리 구간(`zone`, `zoneSize`)·글자 조각(`chunk`, 1~2단계)·전체 순서(`full`, `ranges`, 3단계)·표시 자리(`seat`)를 담은 구조화된 힌트 설명을 돌려줍니다. 문장은 화면/i18n이 만들고 규칙은 글을 모릅니다.
- `window.__GA__`(v1): `version, reset, state, status, legalActions, step, progress, snapshot, restore, actionTags, phase` + 화면용 `spec, task, on`.
- 헤드리스 `env` 훅: `observe`(미래 순서를 숨긴 좌석 시점 + `hintLevel`/`hintsMaxLevel`), `toText`, `legal`, `task`, `setup`, `verify`, `counterfactual`(미래 순서·난수만 바꾼 두 변형), `reward`.
- 기본 제공 시나리오: `story(act,wave)`, `practice(setId,level)`, `daily(date)`, `endless`, `mixed(difficulty 1~4)`.

### 따라쓰기 규칙 (`game/trace-rules.js` · `game/data/jamo-strokes.js`)

- `jamo-strokes.js`: 40자 각각의 획 목록 `{ kind, pts: [[x,y], …] }`(100×100 정규화 상자 중심선, 필순 그대로), 쌍자음은 같은 글자를 좌우로 한 번 더, 겹모음은 왼쪽 모음 다음 오른쪽 모음. 4코스와 테마(`vowel-first` jade · `cons-first` dawn · `cons-twins` violet · `vowel-twins` sunset).
- `trace-rules.js`는 DOM·타이머·난수 없이 순수 함수만 씁니다. 상태는 JSON 평문이고 액션은 `{type:'trace', event:'down'|'move'|'up', x, y}`(글자 상자 0..100), `demo`, `retry`, `tip`, `wait`.
- 채점: 획을 93% 이상 따라가면 완성. 평균 편차(내성 반경 = 획 두께 + 4.5)와 경로 이탈 비율(4배 가중), 시작 별 재시작(−0.12)으로 획 품질을 내고, 글자 정확도 = 획 품질 평균. 정확도 0.74/0.46에서 ★3/★2, `시범 보기`(품질 0.55)는 상한 ★2(모두 시범이면 ★1). 점수 = `round(정확도×1000) + 별×100`.
- `window.__GA_TRACE__`(v1): `version, reset, state, status, legalActions, step, progress, snapshot, restore, actionTags, phase, spec, task, on`. `actionTags`: 시작 별·별길 안쪽 → `K6:follow`, 잘못된 시작·이탈 → `K6:violate`.
- `TRACE_RULES.env`: `task`(`course`·`mixed`, 난이도 1~4는 획수로 글자 풀 결정), `setup, observe, legal, legalFor, verify, counterfactual, reward`.
- 화면(`game/trace.js`): Pointer Events + 포인터 캡처 + `touch-action:none` + 병합 이벤트 + 첫 포인터만 추적(팜 리젝션). 캔버스 2D에 별길·별가루·혜성을 그리고, DOM 오버레이로 진행 칩·코치(`aria-live`)·완성 카드·축하 카드를 얹습니다.

### 화면 (`game/main.js`, `game/trace.js`, `game/style.css`, `game/index.html`)

- 테마 6종: `dawn`(홑닿소리) · `jade`(홑홀소리) · `violet`(쌍자음) · `sunset`(겹모음) · `aurora`(마흔 글자) · `gold`(음절). `setId`만 보고 하늘·UI 강조색·음악이 함께 바뀝니다.
- 캔버스 하늘·입자 위에 유리 질감 DOM UI를 얹고, 자리 타일은 CSS 그리드로 반응형 재배치합니다(와이드: 닿소리 10열/홀소리 11열, 휴대폰: 7열, 타일 크기는 뷰포트에 맞춰 자동 계산).
- 저장: `localStorage["garak.save.v1"]` — 막·가락별 최고 별/점수, 무한 최고 기록, 날짜별 오늘의 별, 설정(언어·음악·효과음·음소거·순서 미리보기·읽어주기·자동 읽어주기·읽기 속도·목소리·글자 크기·고대비·차분한 화면).
- 접근성(특수교육 지원): 자리·버튼 `aria-label`, `aria-live` 코치·힌트 카드·토스트, 포커스 링, 44px 이상 터치 타깃, `prefers-reduced-motion`과 차분한 화면, 키보드만으로 전체 플레이, 크롬 TTS 읽어주기, 3단계 글자 크기, 고대비 화면, 점선/실선/✦로 색과 무관한 힌트 단서.

### 딥링크 / 테스트용 쿼리

| 쿼리 | 예 | 뜻 |
| --- | --- | --- |
| `lang` | `?lang=en` | 언어 강제(`ko`/`en`) |
| `screen` | `?screen=story` · `?screen=trace` · `?screen=trace&ch=ㅙ` | 홈 대신 이야기/연습/따라쓰기 화면으로 시작 |
| `start` | `?start=story:4:1` · `practice:vowels-all:hard` · `daily:2026-12-17` · `endless` · `trace:cons-first:3` · `trace:ㅎ` | 바로 그 모드·글자로 진입(퍼즐은 인트로 모달 표시) |
| `go=1` | `?start=story:5:0&go=1` | 인트로를 건너뛰고 즉시 플레이 |
| `seed` | `?seed=7` | 시드 고정 |
| `fast=1` | `?fast=1` | 애니메이션·대기 시간 단축 |

루트 `index.html`은 `game/index.html`로 쿼리·해시를 유지한 채 이동합니다.

---

## 7. Game-Anything과의 연결

HKUDS(홍콩대학교 데이터 인텔리전스 연구실)의 **[Game-Anything](https://github.com/HKUDS/Game-Anything)**(MIT)을 2026-12-17에 `vendor/Game-Anything`으로 실제 내려받았습니다(커밋 `0e13dda66d07930737231707b5ca2a9b7841c6f1`, sparse checkout: `modes/guided/skills`, `harness/core/schemas`, `harness/agent-api`, `integrations`). `vendor/`는 `.gitignore`에 있어 저장소에는 포함되지 않으며, [`scripts/vendor-game-anything.sh`](scripts/vendor-game-anything.sh)로 같은 체크아웃을 재현할 수 있습니다.

내려받은 저장소에서 `ga-accessibility/SKILL.md`, `ga-ux-flow/references/accessibility.md`, `ga-input-controls/SKILL.md`, `ga-game-design/SKILL.md`, `game-anything/SKILL.md`, `ga.schema.json`, `requirements.schema.json`, `game-api.md`를 확인해 특수교육 지원과 따라쓰기 기능에 적용했습니다: 44px 터치 목표, 4.5:1 텍스트 대비, 텍스트 배율, 색에만 기대지 않는 단서(점선/실선/✦), `aria-live` 상태 안내, `prefers-reduced-motion`과 차분한 화면, 설정 저장, 포인터 캡처·팜 리젝션·한 행동 경계, 그리고 `env.observationSpace`의 힌트 단계·따라쓰기 진행 공개.

| Game-Anything 규율 | 이 저장소의 구현 |
| --- | --- |
| 패키지 설명 | [`ga.json`](ga.json) v1.5.0 — id, 제목, 버전, 도메인(순서+필순+줄세우기+반복 연습), 지식 목표, 진입점, 뷰포트(데스크톱·태블릿·휴대폰), i18n, 기준선(퍼즐+따라쓰기), `env` 선언(`hintLevel`·`hintsMaxLevel`·`trace*`·`traceRepeatTarget`·`traceRepeatDone`·`traceIteration`·`traceRepeatRemaining` 관찰, `trace`/`demo`/`retry`/`repeat`/`tip` 행동, `sortScenarios`, capability 4종) |
| 사용자 요구 보존 | [`requirements.json`](requirements.json) — 원문 `userWords` + 2026-12-17·2026-12-18 소유자 요청, R1~R24(특수교육·크롬 TTS·단계별 힌트·따라쓰기 기초단계·태블릿 터치 드래그·배포·트리플 A 그래픽·반복 따라쓰기·교사 옵션·작업 기록·글쇠 줄세우기 포함) |
| 규칙 지도 | [`design/knowledge.json`](design/knowledge.json) — K1~K6(규범 순서, 오개념, 출처, 메커니즘, 검증 + K6 자모 필순) |
| 기준선 정책 | [`agents/informed.mjs`](agents/informed.mjs)·[`agents/random.mjs`](agents/random.mjs)(퍼즐), [`agents/trace-informed.mjs`](agents/trace-informed.mjs)·[`agents/trace-random.mjs`](agents/trace-random.mjs)(따라쓰기) |
| 브라우저 API | `window.__GA__` v1(퍼즐) · `window.__GA_TRACE__` v1(따라쓰기), `window.__GA_READY__`, `?seed=`, `?fast=1`, `?repeat=3|5|10|0`, `data-ga-action`(빈자리 `place:<i>`, `hint`), `window.__garakTTS`(테스트·검증용 TTS 내레이터) |
| 헤드리스 환경 | `GAME_RULES.env` + `scripts/benchmark.mjs`(퍼즐) / `TRACE_RULES.env` + `scripts/benchmark-trace.mjs`(따라쓰기). 두 env 모두 과제·관찰·검증·반사실 변형·보상을 제공하며, 따라쓰기 과제는 `repeatTarget`을 spec·관찰·검증 지표에 포함 |
| 지식 태그 | `actionTags`: 퍼즐은 자모 종류에 따라 `K1~K5`, 따라쓰기는 시작 별·별길 안쪽 이동 `K6:follow` / 잘못된 시작·이탈 `K6:violate` |
| 앱 국제화 | `game/i18n/ko.json`·`en.json`(원본, 힌트·TTS·접근성·`trace.*`·`teacher.*`·`sort.*` 604키) → `scripts/build-i18n.mjs`가 `bundle.js` 생성, `?lang=`·헤더 `EN/한` 즉시 전환 |
| 접근성 지침 | `ga-accessibility`·`ga-ux-flow/accessibility`의 44px 목표, 텍스트 확대, 고대비, 차분한 화면, 상태 메시지, 설정 저장을 [특수교육 지원](docs/special-education.md)과 [따라쓰기](docs/tracing.md)에 반영 |

> 참고: 이 환경에는 Bun과 Node.js가 있어 자체 단위·E2E·기준선 검증과 i18n 빌드 검사를 실행했습니다. `ga` CLI 자체 설치는 하지 않았고, 같은 규약을 따르는 자체 테스트로 검증합니다.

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

(무한의 가락은 끝이 없어 '성공' 대신 빛으로 비교합니다: informed 83,383 vs random 17. informed는 모든 과제에서 실수 0·힌트 0으로 완주합니다.)

### 따라쓰기 기준선 비교 (`bun scripts/benchmark-trace.mjs`, 과제별 24시드)

| 과제 | informed 성공 / ★3 / 평균 별 / 정확도 / 안내 넛지 | legal-random 성공 / ★3 / 평균 별 / 정확도 / 넛지 |
| --- | --- | --- |
| 새벽 홀소리 · ㅏ (2획) | 100% / 100% / 3.00 / 1.00 / 0.0 | 100% / 0% / 1.00 / 0.12 / 23.4 |
| 새벽 홀소리 · ㅛ (3획) | 100% / 100% / 3.00 / 1.00 / 0.0 | 100% / 0% / 1.00 / 0.11 / 54.0 |
| 여명의 닿소리 · ㄱ (1획, 꺾임) | 100% / 100% / 3.00 / 1.00 / 0.0 | 100% / 0% / 1.04 / 0.13 / 8.2 |
| 여명의 닿소리 · ㅎ (3획, ㅇ) | 100% / 100% / 3.00 / 1.00 / 0.0 | 100% / 0% / 1.00 / 0.16 / 34.3 |
| 쌍둥이 닿소리 · ㅃ (8획) | 100% / 100% / 3.00 / 1.00 / 0.0 | 75% / 0% / 0.75 / 0.07 / 221.3 |
| 겹빛 홀소리 · ㅞ (5획) | 100% / 100% / 3.00 / 1.00 / 0.0 | 100% / 0% / 1.00 / 0.11 / 107.3 |
| mixed 난이도 1 (≤2획) | 100% / 100% / 3.00 / 1.00 / 0.0 | 100% / 0% / 1.08 / 0.13 / 20.8 |
| mixed 난이도 4 (≥4획) | 100% / 100% / 3.00 / 1.00 / 0.0 | 100% / 0% / 1.00 / 0.10 / 85.0 |

기초단계는 실패 상태가 없어(다시 쓰기·시범 보기) 무작위로도 시간을 들이면 완주는 됩니다. 그러나 **★ 세 개(필순을 따라 반듯하게 쓰기)** 비율은 informed 100% vs random 0%, 평균 정확도 1.00 vs 0.07~0.16, 안내 넛지 0 vs 8~221회로 갈립니다.

---

## 8. 프로젝트 구조

```
game_anything/
├─ index.html                 # 루트 진입 → game/index.html 로 이동
├─ .nojekyll                  # GitHub Pages 그대로 서빙
├─ ga.json / requirements.json / design/knowledge.json
├─ agents/                    # informed · random (퍼즐) · trace-informed · trace-random (따라쓰기)
├─ engine/                    # 가락 엔진 (core, dom, i18n, save, canvas, sky, audio, pointer, tts, ga-bridge)
├─ game/
│  ├─ index.html · style.css · style-trace.css · style-sort.css · themes.js · main.js · rules.js
│  ├─ trace.js · sort.js        # 별길 따라쓰기·글쇠 줄세우기 화면·컨트롤러(캔버스, Pointer Events, TTS, 축하)
│  ├─ trace-rules.js · sort-rules.js # 따라쓰기·줄세우기 순수 규칙·채점·env·__GA_TRACE__/__GA_SORT__ 브리지
│  ├─ data/hangul.js          # 자모 40자·음절 14자·묶음 6종·이야기 6막·무한/오늘 설정·TTS 발음(spoken)
│  ├─ data/jamo-strokes.js    # 자모 40자 필순 획 데이터(중심선 좌표)·4코스·테마
│  └─ i18n/{ko,en}.json + bundle.js
├─ scripts/                   # build-i18n.mjs · serve.mjs · shots.mjs · shots-trace.mjs · benchmark.mjs · benchmark-trace.mjs · vendor-game-anything.sh
├─ tests/                     # data-rules.test.mjs · a11y-tts.test.mjs · i18n-engine.test.mjs · trace-rules.test.mjs · sort-rules.test.mjs · trace-view.test.mjs · e2e.mjs
├─ docs/screenshots/          # README용 스크린숏 (home-*, trace-*, sort-* 포함)
├─ docs/special-education.md  # 특수교육 지원 설계·검증 문서
├─ docs/tracing.md            # 별길 따라쓰기 설계·필순 근거·기준선 문서
├─ docs/teacher-options.md    # 교사 옵션·반복 따라쓰기·그래픽 업그레이드 문서
├─ WORK_LOG.txt               # 작업 완료마다 누적되는 단일 작업 기록
└─ vendor/Game-Anything/      # (미커밋) HKUDS/Game-Anything 스파스 체크아웃 (0e13dda)
```

## 9. 실행과 검증

```bash
bun install                       # playwright-core (개발용, E2E·스크린숏 전용)
bun run serve                     # http://127.0.0.1:4173/game/index.html
bun run build:i18n                # i18n JSON → bundle.js (--check로 최신 여부 확인)
bun test tests/                   # 단위 테스트 73개 (퍼즐 규칙·힌트 사다리·TTS·i18n·엔진 + 따라쓰기·줄세우기 규칙·뷰 i18n)
bun tests/e2e.mjs                 # 실제 Chrome E2E 306개 검사 (서버 실행 중이어야 함)
bun run benchmark                 # 퍼즐 informed vs random 기준선 비교
bun run benchmark:trace           # 따라쓰기 informed vs random 기준선 비교
bun run shots                     # 퍼즐 화면 스크린숏 → shots/ (로컬 Chrome 사용)
bun run shots:trace               # 따라쓰기 스크린숏 → docs/screenshots/ (home-desktop·home-phone 갱신 포함)
bash scripts/vendor-game-anything.sh  # vendor/Game-Anything 다시 내려받기
```

E2E는 이야기 완주·결과·저장, 일시정지·실시간 언어 전환(상태 불변), **다섯 단계 쉬운 힌트 사다리(글자 조각 3개→조각 5개→전체 순서→빈자리→정답)와 단계별 시각 단서**, **크롬 TTS 발화·다시 듣기·미리 듣기**, **접근성 설정(글자 크기·고대비·차분한 화면·속도·자동 읽어주기·목소리)과 새로고침 유지**, 키보드·드래그, 연습 자동 이어가기, 무한 모드 생명 별·최고 기록, 오늘의 별 3가락·공유, 휴대폰(390×844) 넘침 없음·44px 터치 타깃·마흔 글자 완주, 영어 힌트·겹모음 뿌리 강조, 홈 언어 전환·음소거 저장을 확인합니다. 따라쓰기 시나리오(9~12)는 홈 카드 진입·테마 전환, `touch-action:none`·44px 터치 목표, 시작 별 넛지, 마우스 드래그로 ㅏ 3★ 완성·저장·TTS, `시범 보기` 상한 2★와 `다시 쓰기`, `별의 속삭임`, `안내 별길` 토글 저장, 키보드(`Space`/`Esc`/`H`/`←→`/`M`), 실시간 언어 전환(상태 유지), **CDP 터치 드래그**로 태블릿 세로(820×1180)·휴대폰(390×844)에서 ㅏ 3★ 완성, 둘째 손가락 무시(팜 리젝션), 완성 카드 화면 맞춤, 새벽 홀소리 10글자 완주 후 **코스 축하**와 다음 코스(ㄱ) 이동, `window.__GA_TRACE__` v1 스냅숏·관찰, **교사 옵션(홈 카드·모달 화면 맞춤·44px 목표·설정 저장)**, **3회 반복 따라쓰기(완성 카드 ‘또 쓰기’, 반복 칩 1/3→3/3, `plays` 3회 기록)**, 시범 보기 잠금, 코스 순서 잠금, 힌트 최대 2단계 상한(정답 자리 미공개)을 검증합니다.

## 10. 배포

- 저장소: <https://github.com/soccess/ganada-melody-of-stars>
- GitHub Pages: `main` 브랜치 루트 → <https://soccess.github.io/ganada-melody-of-stars/> (`/game/index.html`이 본편, 루트는 리다이렉트). 따라쓰기 바로가기: `/game/index.html?screen=trace`
- 빌드 단계가 없는 정적 사이트입니다. 폰트는 Google Fonts(Noto Serif KR, Noto Sans KR, Cormorant Garamond)에서 불러오며 네트워크가 없어도 시스템 명조/고딕으로 정상 동작합니다. 크롬 읽어주기는 브라우저 내장 음성 합성(Web Speech API)을 사용하므로 별도 서버가 필요 없습니다.

## 11. 라이선스 및 크레딧

- 이 저장소의 코드·문서·스크린숏: **MIT © 2026 soccess** ([`LICENSE`](LICENSE)).
- **Game-Anything** (HKUDS, MIT): `window.__GA__`·`window.__GA_TRACE__` v1 API 규약과 패키지 규율(ga.json, knowledge.json, 기준선 정책), 입력·접근성 지침(ga-input-controls, ga-accessibility)의 참고. 게임 규칙·엔진·아트·음악·획 좌표는 이 저장소에서 독자적으로 작성했습니다.
- **Chrome TTS**: 브라우저 내장 Web Speech API(`speechSynthesis`)를 사용하며 추가 음원·라이브러리는 없습니다.
- **특수교육 지원 설계**: 최소 촉진에서 최대 촉진으로 이어지는 단계별 힌트, 크롬 TTS, 글자 크기·고대비·차분한 화면 — [docs/special-education.md](docs/special-education.md).
- **필순 근거**: 초등 국어 교과서 자음자·모음자 쓰는 순서를 정리한 마이 가나다 「가나다 획순과 가나다 쓰기」(<https://sandpia.com/my-ganada/ko/stroke-order>)와 Cerebite 「한글 따라쓰기」(<https://cerebite.com/ko/language-learning/hangul-writing/>)를 2026-12-17에 확인해 원칙을 대조했습니다. 획 좌표와 코드는 직접 작성했습니다.
- 글꼴: Noto Serif KR · Noto Sans KR · Cormorant Garamond (SIL Open Font License 1.1, Google Fonts 경유).
- 이미지·음원 에셋 없음: 하늘, 별, 입자, 음악, 효과음, 따라쓰기 별길·별가루는 모두 실행 중 코드로 생성됩니다.
