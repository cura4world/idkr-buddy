# 10. 화면 주소를 Cloudflare 로 옮기기 — 1.0.13 설계

작성: 2026-12-01 · 브랜치 `prep/1.0.13-cloudflare`(로컬, push 하지 않음) · 근거: HQ `decisions/2026-12-01-public-repo-shutter.md`("덧붙임" 절 포함, Arga 승인)

## 0. 요약

1. 스토어 앱 1.0.13 은 화면 주소를 `https://cura4world.github.io/idkr-buddy/` 에서 Cloudflare(추천 `https://kata.naruve.app/idkr-buddy/`)로 바꾼다. 관리자판·회원판 APK 와 업데이트하지 않은 1.0.12 는 옛 주소 그대로 쓴다.
2. 기기 저장분은 출처(주소)마다 따로라 그대로면 기록이 사라져 보인다. 1.0.13 이 처음 켜질 때 **네이티브가 옛 주소의 저장분을 묶어 새 주소에 넣고 나서** 앱 화면을 연다.
3. HQ 의 기본 생각(옛 주소를 열어 기존 백업 묶음을 만들고 새 주소에서 되돌리기)을 한 가지 고쳤다 — 옛 주소·새 주소 모두 **APK 안에 담은 작은 페이지**를 네이티브가 가로채 돌려준다. 인터넷도, 옛 주소의 서버(GitHub Pages)도 필요 없고, 앱 코드가 새 주소의 저장소를 건드리기 전에 끝난다.
4. 넣는 방식은 "그대로 옮기기"(열쇠 기준 덮어쓰기)라 두 번 돌아도 두 배가 되지 않는다. 로그인 세션·결제 확인 대기·훈장 날짜별 점수·기기 번호까지 그대로 따라가 다시 로그인할 필요가 없다. 새 주소를 이미 쓴 뒤라면 기존 되돌리기(합치기)로 넣는다.
5. 옛 주소 저장분은 읽기만 하고 지우지 않는다. 웹 쪽(묶기·넣기·합치기·끝남 표시·작은 페이지 빌드)과 시험은 이 브랜치에 있고, 서버·Cloudflare 설정은 이 문서에 목록으로만 적었다.
6. **2단계(2026-12-01, Arga 승인 뒤)**: 네이티브(`build-store.yml` 의 MainActivity)에 옮김 장치와 내부 시험용 "실패 흉내" 스위치를 넣었다(5-2). 로컬 Android 빌드와 에뮬레이터에서 옛 앱(1.0.12 코드) → 새 앱 순서로 실제로 옮겨지는 것을 확인했다(9-3).

## 1. 스토어 앱이 화면 주소를 정하는 곳

| 곳 | 지금 값 | 1.0.13 |
|---|---|---|
| `.github/workflows/build-store.yml` `MainActivity.APP_BASE` (325행) | `https://cura4world.github.io/idkr-buddy/` | 새 주소. `loadUrl(APP_BASE)` 두 곳(첫 화면·다시 시도)과 `isInAppUrl`(앱 안에서 열 주소 판단)이 모두 이 값 하나를 쓴다 |
| `build-store.yml` 매니페스트 | 주소 없음(딥링크·App Links 없음) | 그대로 |
| `.github/workflows/build-preview.yml` `WEB_BASE` (372행) | `https://cura4world.github.io/idkr-buddy/` | 미리보기 APK 는 화면을 APK 안(`appassets.androidplatform.net`)에서 연다. `WEB_BASE` 는 정책 페이지 등 바깥으로 넘길 때만 쓴다 → 새 주소로 바꾸는 것이 맞지만 급하지 않음 |
| `.github/workflows/build-apk.yml` (324·395행) | 같은 옛 주소 | **바꾸지 않음**(관리자판·회원판은 옛 주소 유지, HQ 결정) |
| 웹 코드 | 출처를 적어 둔 곳 없음. 경로 `/idkr-buddy` 만 `vite.config.ts` base·`App.tsx` basename·`ErrorBoundary.tsx`·`aiProxy.ts` 에 있음 | 새 주소도 `/idkr-buddy/` 경로를 쓰면 **웹 코드 변경 없음**(7장 추천 이유) |

## 2. 주소가 바뀌면 함께 바뀌어야 하는 것

| # | 항목 | 지금 | 1.0.13 에 필요한 것 | 누가 | 언제 |
|---|---|---|---|---|---|
| 1 | **kata-public Worker CORS** `APP_ORIGINS`(`workers/kata-public/worker.js` 27행)·시험(`test.mjs` 9행) | `https://cura4world.github.io` 만 | 새 출처를 **더한다**(옛 출처는 1.0.12·관리자판 때문에 남김). 안 하면 새 주소에서 로그인·`/me`·AI·구독 검증·신고·카드가 모두 막힘 | Claude Code 가 고치고 Arga 승인 뒤 `wrangler deploy` | 1.0.13 출시 **전** 맨 먼저 |
| 2 | Google 로그인 | 네이티브 Credential Manager + 서버 클라이언트 ID(`STORE_WEB_CLIENT_ID`). 웹의 Google 로그인 스크립트는 쓰지 않음 | **변경 없음** — 패키지 이름·서명 지문에 묶여 있고 웹 주소와 무관. OAuth 동의 화면의 "승인된 자바스크립트 출처"도 쓰지 않음 | — | 확인만 |
| 3 | Play 결제·검증 | 네이티브 Billing 8 → `/billing/verify` | Worker CORS(1번)만. 구독은 서버가 계정(uid)에 묶어 둠 → 주소와 무관 | — | 1번과 함께 |
| 4 | 오류 신고(텔레그램) | 앱 → `/report` → Worker 가 텔레그램 | Worker CORS(1번)만 | — | 1번과 함께 |
| 5 | 오늘의 카드 `/card/*` | `APP_ORIGINS` + 미리보기 출처(`CARD_EXTRA_ORIGINS`) | 1번에 포함(카드는 `APP_ORIGINS` 도 봄) | — | 1번과 함께 |
| 6 | 회원 서버 kata-sermon Worker(`member.ts`·`medaliSync.ts`·`bibleKo.ts`) | 이 저장소에 코드 없음 | 스토어 앱은 회원키를 쓰지 않아 영향 없음. 단 스토어 앱에서 신앙 화면(관리자 등급)의 성경 받기가 kata-sermon 을 부르면 그 Worker 의 CORS 도 새 출처가 필요 → **Arga 기기에서 확인**할 항목. **3단계 코드 확인(2026-12-02)**: kata-sermon 으로 가는 길은 모두 이 기기의 회원키나 예전 서버 비밀키가 있어야 열리고, 스토어 앱에는 그것을 넣는 화면이 없으며 백업 파일에도 담기지 않는다 — 관리자·Special 등급이어도 스토어 앱은 kata-sermon 을 부르지 않으므로 **새 출처 허용은 필요 없음** | HQ/Arga | 시험 때 |
| 7 | 성경 낭독 R2 | `<audio>` 재생(fetch 아님) | CORS 영향 없음. `AUDIO_BASE` 는 바꾸지 않는다(규칙) | — | — |
| 8 | 정책 문서 | `privacy.html` 국외 이전 표에 "GitHub, Inc. — 앱 화면 파일 제공(GitHub Pages)" (57·122행) | **Cloudflare, Inc. — 앱 화면 파일 제공** 줄을 더한다. 옛 주소가 살아 있는 동안 GitHub 줄은 남김. ①`docs/release/policy-final/privacy.html` ②`public/privacy.html` 같게 → ③ naruve.app 게시는 HQ 가 홈페이지 세션에 지시 | Claude Code(①②) · HQ(③) | 1.0.13 출시 전 |
| 9 | 앱 안 정책 링크 | `naruve.app/apps/kata-kata/...` 절대 주소 | 변경 없음 | — | — |
| 10 | 서비스 워커·캐시 | 출처마다 따로. 범위 `/idkr-buddy/` | 새 주소에서 처음부터 설치(첫 실행은 화면 파일을 받아야 하므로 **인터넷 필요**). 옛 주소의 서비스 워커·캐시는 그대로 남음(지우지 않음, 11장) | — | — |
| 11 | 배포 | `deploy.yml` 이 main push 때 Pages 로 | 같은 `dist/` 를 Cloudflare Pages 에도 올리는 단계 추가(8장). 두 곳이 늘 같은 빌드 | Claude Code(워크플로) · Arga(토큰) | 1.0.13 전 |
| 12 | 검색 막기 | `index.html` 메타 noindex(Pages 는 사이트 맨 위가 아니라 robots.txt 가 듣지 않음) | 새 주소는 맨 위가 우리 것 → `robots.txt`(모두 막기) + `_headers` 의 `X-Robots-Tag: noindex` | Claude Code | 배포 단계와 함께 |
| 13 | SPA 경로 | Pages 는 `404.html` 복사로 처리 | Cloudflare Pages 도 같은 `404.html` 로 처리(`_redirects` 의 SPA 줄은 쓰지 않음 — 이유는 8장 Claude Code 2) | Claude Code | 배포 단계와 함께 |
| 14 | 문서 | `03-architecture.md`(15·70행)·`CLAUDE.md` 배포 URL·`05`·`08` 체크리스트 | 새 주소와 "스토어 앱만" 을 적음 | Claude Code | 출시 때 |
| 15 | 보안 게이트·Play 데이터 보안 | 서명은 동결 기준 소스 지문 | 다시 받음(9장) | HQ·Arga | 출시 전 |
| 16 | 미리보기 APK | 화면이 APK 안 | 옮김 장치 시험용으로 쓰지 않음(출처가 다름). 바꿀 것 없음 | — | — |

## 3. 기기 저장분 분류

"옮김"은 1.0.13 이 옛 출처에서 새 출처로 그대로 옮기는 것, "백업 묶음"은 지금의 `transfer.ts` `collectBundle`(백업 파일은 `withCreations=true`)이 담는지다.
목록은 `src/` 전체의 `localStorage`·`indexedDB.open` 을 스크립트로 뽑은 것과 `localWipe.ts`·`preview.ts` 의 목록을 맞춰 본 것이다(2026-12-01).

### 3-1. localStorage — 전부 옮긴다 (빼는 것 2개)

localStorage 는 한 출처에 5MB 남짓이라 통째로 옮겨도 작다. 하나씩 고르다 빠뜨리는 것보다 전부 옮기고 몇 개만 빼는 쪽이 안전하다.

| 분류 | 키 | 백업 묶음 | 옮김 |
|---|---|---|---|
| 사용자가 만든 것 | `kata-categories`·`kata-words`·`kata-saved`(단어장·단어·다시 외울 표시) | 담음(직접 만든 것만) | 옮김 |
| | `phrase-saved`(저장한 표현)·`dict-search-history`(최근 검색어) | 담음 | 옮김 |
| | `kata-hari-ini`(퍼즐 기록·단계) | **빠짐** | 옮김 |
| | `medali-cache`(훈장 요약 사본) | 빠짐 | 옮김(다시 계산되는 값이라 상관없음) |
| | `private_folder_name`·`medali-my-id`(닉네임) | 담음(비어 있을 때만) | 옮김 |
| 화면 설정 | 글자 크기·넓게 보기·음성·이야기 난이도/주제·퀴즈 말하기·성경 보기·필기 도구 등(`SETTING_KEYS` 19개) | 담음 | 옮김 |
| | `voice-search-lang`·`bible-view-mode`·`arsip-kartu-cat`·`my_wordbook_*`·`cat-words-collapsed:*`·`wb-scroll:*`·`read-return` 등 | 빠짐 | 옮김 |
| 로그인 세션·기기 표식 (판단 필요 → **옮기기로 정함**, 6장) | `kata-public-session`(공개판 로그인) | 빠짐 | 옮김 — 다시 로그인하지 않게 |
| | `kata-billing-verifying`(결제 끝·검증 대기 구매) | 빠짐 | 옮김 — 안 옮기면 "결제했는데 무료"가 남을 수 있음 |
| | `medali-device-id`(훈장 기기 번호) | 빠짐 | 옮김 — 같은 폰이므로 같은 번호 |
| | `kata-member-*`·`geminiApiKey`·`claudeApiKey`·`sermon-*`·`percakapan-*`·`bible-key/base`(관리자판·회원판 값, 스토어 앱엔 보통 없음) | 빠짐 | 옮김(있으면) |
| 다시 받을 수 있는 캐시·표시 | `shared_seed_version`·`dict-corrections(-day)`·`phrase-today-v2`·`phrase-recent`·`story-quota-*`·`kata-backup-*`·`kata-*-purged`·`kata-public-samples-cleared` 등 | 대부분 빠짐 | 옮김(작고, 옮기면 같은 상태가 이어짐) |
| **빼는 것** | `kata-error-reloaded-at`(오류 화면 자동 새로고침 간격) · `kata-origin-move`(이번 끝남 표시 자신) | — | 안 옮김 |

### 3-2. IndexedDB — 사용자 기록과 "다시 만들려면 AI 를 다시 불러야 하는 글"만

| DB | 내용 | 분류 | 백업 묶음 | 옮김 |
|---|---|---|---|---|
| `kata-medali` | `daily` 날짜별 점수·공부 시간 / `words` 확정 단어 / `rounds` 게임 판 | 사용자 기록 | `words`·`rounds` 만(**`daily` 빠짐**) | **세 칸 모두** |
| `kata-stories` | 불러온 이야기 | 사용자가 만든 것 | 백업 파일에만 | 옮김 |
| `kata-percakapan` | 만든 대화·회화집 폴더 | 사용자가 만든 것 | 백업 파일에만 | 옮김 |
| `kata-lookup-words` | 찾아본 단어(게임 출제·목록) | 사용자 기록 | **빠짐** | 옮김 |
| `kata-bible-hl` | 성경 형광펜 | 사용자가 만든 것 | 담음 | 옮김 |
| `kata-prayers` | 저장한 기도문 | 사용자가 만든 것 | 담음 | 옮김 |
| `kata-sermon-ink` | 설교문 필기 | 사용자가 만든 것 | 담음 | 옮김 |
| `kata-devotions` | 묵상 기록 | 판단 필요(관리자 화면) | 빠짐 | 옮김(작은 글) |
| `kata-dict-results` | 사전 결과(최대 5,000) | 캐시지만 다시 찾으면 하루 한도(50)·AI 비용 | 빠짐 | 옮김 — 실패하면 빼고 다시(**lite**) |
| `kata-phrases` | 문장 해설 | 캐시(AI) | 빠짐 | 옮김 — lite 에서 뺌 |
| `kata-map-places` | 지도 지점 설명 | 캐시(AI) | 빠짐 | 옮김 — lite 에서 뺌 |
| `kata-tts-audio`·`kata-percakapan-audio`·`kata-sermon-audio` | 읽기 음성 | 캐시(크다) | 빠짐 | **안 옮김** |
| `kata-daily-card` | 오늘의 카드 글·그림 | 서버에서 다시 받음 | 빠짐 | 안 옮김 |
| `kata-bible-ko`·`kata-sermons`·`kata-materials`·`kata-news` | 서버 자료·뉴스 | 다시 받음 | 빠짐 | 안 옮김 |
| Cache Storage(서비스 워커 화면 파일·글꼴 `kata-fonts`·그림 `kata-illust`) | 화면 파일 | 다시 받음 | — | 안 옮김 |

### 3-3. 백업 묶음과 대조해 보니

`transfer.ts` 의 백업 묶음은 "다른 폰으로 보내기"를 위한 것이라 이번 옮김에 그대로 쓰면 빠지는 것이 있다:
**훈장 날짜별 점수(불꽃·공부 시간 그래프), 퍼즐 기록, 찾아본 단어, 로그인 세션, 결제 검증 대기, 기기 번호.**
그래서 그대로 옮기기는 백업 묶음 대신 저장소를 통째로 읽는 묶음(`MoveDump`)을 쓰고, 백업 묶음의 되돌리기(`applyBundle`)는 "합치기" 길에서만 쓴다(4장).

## 4. 자동 옮김 장치

### 4-1. HQ 기본 생각에서 고친 점과 이유

| HQ 기본 생각 | 고친 설계 | 이유 |
|---|---|---|
| 네이티브가 **옛 주소를 열어** 기존 백업 묶음을 만들게 함 | 옛 출처 이름(`https://cura4world.github.io`) 아래 `/__kata_move/index.html` 요청을 네이티브가 **가로채 APK 안 페이지**를 돌려줌 | 저장소는 "출처"에 묶여 있지 화면 파일이 어디서 왔는지와는 무관하다. 가로채면 (1) 인터넷이 없어도 되고 (2) GitHub Pages 가 내려가도(저장소 비공개 전환 시험 결과와 무관하게) 되고 (3) 그때그때 Pages 에 올라간 앱 판과 무관해진다. 미리보기 APK 가 이미 같은 가로채기(`WebViewAssetLoader`)를 쓰고 있다 |
| 기존 백업 묶음 | 저장소를 통째로 읽는 묶음(`MoveDump`) | 3-3 의 빠지는 것들 |
| 새 주소에서 **되돌리기(합치기)** | 새 주소가 비어 있으면 **그대로 넣기**(같은 열쇠 덮어쓰기). 이미 썼으면 합치기 | 앱 코드는 시작하자마자(`store.ts` 를 불러오는 순간) 기본 단어장을 깔아 새 주소를 "이미 쓴 상태"로 만든다. 앱보다 먼저 작은 페이지에서 그대로 넣으면 합칠 것이 없고, 두 번 넣어도 결과가 같다 |
| 끝났다는 표시 | 네이티브(SharedPreferences) + 새 출처 localStorage `kata-origin-move` 두 곳 | 네이티브는 "다시 할지"를, 웹은 "이 출처에 이미 넣었는지"를 판단 |

경로를 `/__kata_move/` 로 둔 이유: 서비스 워커 범위(`/idkr-buddy/`) 밖이라 서비스 워커가 요청을 가로채지 않는다(가로채면 저장해 둔 `index.html` 을 대신 돌려줄 수 있음). 같은 출처이므로 저장소는 같다.

### 4-2. 흐름

```
1.0.13 첫 실행
 ├─ 네이티브 상태(SharedPreferences kata_origin_move.state)
 │    done            → 바로 APP_BASE(새 주소)
 │    "" · exported · skipped · merge → 옮김 시작
 │
 ├─ ① 내보내기   웹뷰가 https://cura4world.github.io/__kata_move/index.html?m=export 를 엶
 │               → 네이티브가 APK 안 kata_move/index.html 을 돌려줌(인터넷 안 씀)
 │               → 페이지가 옛 출처 저장분을 읽어(읽기만) KataMove.put(i, n, 조각) … finish("export", 지문, 요약)
 │               → 네이티브: 조각을 앱 전용 폴더 files/origin-move/dump.json 에 쓰고(.part → 이름 바꾸기) 지문 확인 → state=exported
 │
 ├─ ② 받아 넣기  웹뷰가 https://kata.naruve.app/__kata_move/index.html?m=import 를 엶 (같은 APK 안 페이지)
 │               → 페이지가 KataMove.chunk(i) 로 묶음을 받아 지문 확인 → planImport
 │                   raw   : "넣는 중" 표시 → IndexedDB → localStorage → "끝남" 표시 → finish(import,{plan:raw})
 │                   done  : 이미 끝남 → finish(import,{plan:done})
 │                   merge : 이미 쓴 출처 → 넣지 않고 finish(import,{plan:merge})
 │               → 네이티브: raw/done 이면 state=done, 묶음 파일 지움 / merge 면 state=merge(파일 남김)
 │
 └─ ③ 앱 열기    APP_BASE 를 엶. state=merge 면 앱(main.tsx)이 KataMove.pending() 을 보고
                 originMoveMerge.ts 로 합친 뒤 finish("merge") → 네이티브 state=done, 파일 지움 → 화면 새로 고침
```

옛 주소를 쓴 적이 없는 새 설치는 ① 의 묶음이 비어 ② 에서 "끝남(empty)"만 남기고 지나간다(1초 안).

### 4-3. 상태표 (네이티브)

| state | 뜻 | 다음 실행 때 |
|---|---|---|
| `""` | 아직 안 함 | 옮김 시작 |
| `exported` | 묶음 파일 있음, 넣기 전 | ② 부터 |
| `done` | 끝남 | 바로 앱 |
| `skipped` | 실패해서 사용자가 "나중에 하기" | 다시 ① 부터(조용히 한 번 시도, 실패하면 앱을 그냥 엶) — 이때는 ② 가 `merge` 를 돌려줄 것 |
| `merge` | 앱 안 합치기 기다림 | 앱을 열고 앱이 합침 |

## 5. 네이티브 ↔ 웹 약속과 네이티브 코드 조각

### 5-1. `window.KataMove` (스토어 앱 1.0.13 에만)

| 메서드 | 누가 부름 | 뜻 |
|---|---|---|
| `put(i, n, text)` | 내보내기 페이지 | n 개 중 i 번째 조각(256K 글자) |
| `chunkCount()` · `chunk(i)` · `hash()` | 받아 넣기 페이지·앱 합치기 | 받아 둔 묶음 조각 수·조각·지문 |
| `pending()` | 앱(main.tsx) | state=merge 이면 지문, 아니면 `""` |
| `finish(stage, hash, resultJson)` | 셋 다 | stage = `export`·`import`·`merge`. resultJson = `{plan, how, counts}` |
| `fail(stage, code)` | 셋 다 | 실패 |

웹 쪽 코드: `src/lib/originMove.ts`(묶기·그대로 넣기·끝남 표시·다리 도우미, 앱 모듈을 불러오지 않음) ·
`src/lib/originMoveMerge.ts`(합치기 — `applyBundle` 재사용 + 날짜별 점수 큰 쪽 + 나머지 "없는 것만") ·
`src/originMove/page.ts`(작은 페이지) · `scripts/build-origin-move.mjs`(작은 페이지 → `kata_move/index.html`, 약 9KB) ·
`src/main.tsx`(다리가 있을 때만 합치기 한 번).

다리 안전: 다리 메서드는 **지금 웹뷰 주소가 두 출처의 `/__kata_move/` 이거나(내보내기·넣기) 새 출처의 앱일 때(합치기)만** 응답하고, 끝나면 묶음 파일을 지운다(묶음에는 로그인 세션이 들어 있다). 묶음 파일은 앱 전용 폴더에 있고 매니페스트가 `allowBackup="false"` 라 기기 백업에도 실리지 않는다.

### 5-2. `build-store.yml` — 2단계에서 넣음 (2026-12-01, 정본은 워크플로 파일)

1단계에서 이 자리에 적어 두었던 코드 조각은 실제 워크플로에 넣으면서 다듬었으므로 지웠다(두 벌이 되지 않게). 정본은 `.github/workflows/build-store.yml` 이다.

| 바뀐 곳 | 내용 |
|---|---|
| `on.workflow_dispatch.inputs.failsim` | 손으로 돌릴 때만 고를 수 있는 "실패 흉내" 스위치(기본 꺼짐). `release/public` push 로 도는 빌드는 언제나 꺼짐 |
| 단계 "실패 흉내 스위치" | `KATA_MOVE_FAILSIM=1/0` 을 정하고, 켜졌으면 경고 주석 |
| 단계 "Setup Node 20"·"주소 옮김 페이지 묶기" | `npm ci` → `node scripts/build-origin-move.mjs app/src/main/assets` → `assets/kata_move/index.html` |
| `app/build.gradle` | `BuildConfig.MOVE_FAIL_SIM`(상수), 켠 빌드는 `versionName` 이 `1.0.N-failsim` |
| `MainActivity` 상수 | `APP_BASE = https://kata.naruve.app/idkr-buddy/` · `OLD_ORIGIN` · `NEW_ORIGIN` · `MOVE_PATH = /__kata_move/index.html` · 단계 시간 한도 90초 · 조각 256K 글자 |
| `MainActivity` 옮김 | 다리 `KataMove`(지금 페이지가 옮김 페이지·새 주소 앱일 때만 응답) · `shouldInterceptRequest`(옮기는 중에만, 두 출처의 `MOVE_PATH` 만) · `onPageStarted`(지금 주소) · 상태(SharedPreferences `kata_origin_move`) · 묶음 파일(`files/origin-move/dump.json`, `.part` 로 쓰고 이름 바꿈, 끝나면 지움) · 기다림/실패 화면([다시 시도] [나중에 하기]) · 자동 재시도 두 번(두 번째는 lite) · 옮기는 중 뒤로가기 막음 · 옮김 뒤 첫 화면 열 때 뒤로가기 기록 지움 · 옮기는 중 옮김 페이지를 못 열면 인터넷 안내 대신 옮김 실패로 |
| `onCreate` | 상태가 `done`·`merge` 면 바로 앱, 그 밖이면 옮김(`skipped` 는 조용히 — 실패해도 막지 않고 앱) |
| 단계 "산출물 검사" | dex 에서 흉내 표시 글자 `KATA_MOVE_FAILSIM_USED` 를 세어 꺼진 빌드는 0, 켠 빌드는 1 이상이어야 통과 · `kata_move/index.html` 이 들어 있어야 통과 |
| 산출물 | 꺼진 빌드 `kata-kata-store-aab`(그대로) · 켠 빌드 `kata-kata-store-aab-FAILSIM-internal-only`(7일) |

**실패 흉내가 하는 일** (켠 빌드만): 옮김을 시작하면 실패 화면이 한 번 뜰 때까지 내보내기를 실패로 친다(자동 재시도 두 번도 실패 → 실패 화면). 실패 화면이 한 번 뜨면 흉내는 끝난다.
그 뒤 [다시 시도]는 실제로 옮기고(그대로 넣기 길), [나중에 하기]는 앱을 연 뒤 다음 실행에 조용히 다시 옮긴다(새 주소를 이미 썼으면 합치기 길).
실패 화면 아래에 "내부 시험용 빌드 · 기록 옮기기 실패 흉내 켜짐" 이 보인다.

**흉내 코드가 프로덕션에 없는 이유**: 흉내 코드는 모두 `if (BuildConfig.MOVE_FAIL_SIM) { … }` 안에 있고, 꺼진 빌드에서 이 값은 상수 `false` 라 Java 컴파일러가 그 안을 만들지 않는다.
로컬 빌드로 확인한 값(2026-12-01, 아래 9-3): 꺼진 빌드(debug·release 둘 다) dex 의 `KATA_MOVE_FAILSIM_USED` 0개 · 안내 글자 0개 · `FAILSIM` 0개 / 켠 빌드 각각 1개.

## 6. 설계가 답해야 할 것

| 물음 | 답 |
|---|---|
| 옛 주소의 저장분은? | **지우지 않는다.** 내보내기는 읽기만 하고, 없는 DB 를 열다가 새로 만들지도 않는다(열다가 "새로 만듦"이 나오면 그 자리에서 취소). 단위 시험·Chromium 시험에서 옛 출처의 DB 목록·localStorage 가 그대로인 것을 확인했다 |
| 중간에 꺼지거나 실패하면? 두 번 돌면? | 내보내기는 읽기만 하므로 몇 번이든 다시 해도 된다. 묶음 파일은 `.part` 로 쓴 뒤 이름을 바꿔, 반쯤 쓴 파일이 남지 않는다. 받아 넣기는 "넣는 중" 표시(지문 포함)를 먼저 남기고 열쇠 기준으로 덮어써, 끊긴 뒤 같은 묶음으로 다시 넣으면 결과가 같다. 끝남 표시는 맨 마지막에 쓴다. 네이티브가 끝남을 못 받고 다시 시도해도 웹이 "done"으로 답한다. **두 배가 되지 않는다**(시험 3·4) |
| 인터넷이 없을 때? | 옮김은 인터넷 없이 끝난다(두 페이지 모두 APK 안). 그 뒤 새 주소의 앱 화면을 처음 받는 데는 인터넷이 필요하다 → 기존 "인터넷에 연결되지 않았습니다 / 다시 시도" 화면. 기록은 이미 옮겨져 있다 |
| 옛 주소가 안 열릴 때? | 옛 주소의 서버에 가지 않으므로 Pages 가 내려가도 상관없다. 웹뷰 자체가 실패하면 자동 두 번(두 번째는 lite) 뒤 실패 안내 |
| 로그인 세션·구독은 이어지나? | 이어진다. 세션(`kata-public-session`)을 옮기고, 서버 세션은 출처가 아니라 Bearer 열쇠로 확인한다(60일). 구독은 서버가 계정에 묶어 둔다. 결제 검증 대기도 옮긴다. **조건: Worker CORS 에 새 출처를 먼저 더해야 한다(2장 1번).** 세션이 만료됐으면 로그인 화면이 뜨고, 네이티브의 자동 선택 로그인으로 한 번 누르면 된다 |
| 훈장 일별 점수처럼 기기 표식에 묶인 것은? | 백업 묶음은 날짜별 점수를 빼는데(회원키 기기는 서버 칸에서 합산되므로), 공개판은 회원키가 없어 서버 합산이 없다 → 이번에는 **날짜별 점수·공부 시간까지 그대로 옮기고 기기 번호(`medali-device-id`)도 함께 옮긴다.** 같은 폰이 같은 번호로 이어지므로 혹시 회원키가 있는 기기라도 서버 칸이 둘이 되지 않는다. 합치기 길에서는 날짜마다 "더하지 않고 큰 쪽"이라 몇 번 돌아도 같다 |
| 사용자에게 무엇이 보이나? | 첫 실행에 1~몇 초 "기록을 옮기는 중입니다" 화면(네이티브). 실패하면 "기록을 옮기지 못했습니다 — 기록은 이 폰에 그대로 남아 있습니다" + [다시 시도] [나중에 하기]. 성공하면 아무 안내 없이 평소 첫 화면(로그인 유지). 합치기 길은 앱이 잠깐 보였다가 한 번 새로 고침 |
| 업데이트하지 않은 1.0.12 사용자는? | **맞다, 옛 주소로 그대로 쓴다.** 그래서 (1) Pages 를 계속 살려 두고(HQ 결정 2번 Pro) (2) main 배포가 Pages 와 Cloudflare 두 곳에 같은 빌드를 올리고 (3) Worker CORS 에 옛 출처를 남긴다. 1.0.12 사용자가 나중에 1.0.13 으로 올리면 그때 옮긴다(옛 출처 기록은 그때까지 그대로 쌓여 있음) |

### 남는 위험

- **큰 묶음**: 사전 결과 5,000개가 다 찬 사람은 묶음이 수십 MB 일 수 있다. 다리로 넘길 때 메모리가 부족하면 두 번째 시도에서 다시 만들 수 있는 글을 뺀다(lite). S21 실측으로 크기를 확인한다(8장).
- **합치기 길**은 드물게만 탄다(실패 → "나중에 하기" → 새 주소에서 사용). 이때 퍼즐 기록처럼 한 키에 통째로 든 값은 새 주소의 값이 이긴다(옛 값은 옛 출처에 그대로 있음).
- **옛 출처의 캐시가 계속 자리를 차지**한다(읽기 음성 캐시 등). 지우지 않기로 했으므로, 정리는 1.0.12 사용자가 거의 없어진 뒤 따로 정한다.
- 가로채기는 Android 웹뷰의 `shouldInterceptRequest` 에 기댄다. 미리보기 APK 가 같은 방식으로 이미 돌고 있지만, 실제 github.io 이름으로 가로채는 것은 S21 에서 처음 확인한다.

## 7. 새 주소 후보

| 후보 | 장점 | 단점 |
|---|---|---|
| **A. `https://kata.naruve.app/idkr-buddy/`** (추천) | 우리 도메인이라 다시 옮길 일이 없다 · 가나다(`ganada.naruve.app`)와 같은 모양 · 경로가 지금과 같아 **웹 코드·라우터 변경 0**, 한 번 빌드한 `dist/` 를 두 곳에 그대로 올림 · 서비스 워커 범위 밖(`/__kata_move/`)이 남아 옮김 페이지 가로채기가 깔끔 · 주소 맨 위가 우리 것이라 `robots.txt` 가 듣는다 | 주소에 옛 이름 `idkr-buddy` 가 남음(웹뷰 안이라 사용자에게는 안 보임) |
| B. `https://kata.naruve.app/` | 주소가 깔끔 | `base`·`basename`·`ErrorBoundary`·`aiProxy` 경로를 판마다 다르게 빌드해야 함(두 빌드) · 서비스 워커 범위가 `/` 라 `/__kata_move/` 를 서비스 워커 예외에 넣어야 함 |
| C. `https://kata-kata.pages.dev/idkr-buddy/` | 도메인 설정 없이 바로 됨 | Cloudflare 프로젝트 이름에 묶인 주소라, 나중에 도메인으로 바꾸면 **옮김을 또 해야 함** |
| (비추천) `https://naruve.app/apps/kata-kata/app/` | 하나의 사이트 | 홈페이지와 같은 출처 → 홈페이지의 스크립트가 앱의 로그인 세션을 읽을 수 있음, 다른 저장소의 배포와 한 호스트에서 엉킴 |

주소를 고를 때의 원칙: **출처(https + 호스트)는 한 번 정하면 바꿀 때마다 옮김이 필요**하다. 우리가 평생 쥘 도메인, 앱마다 다른 하위 도메인.

## 8. Cloudflare 쪽 할 일

### Arga

1. 새 주소 결정(7장).
2. Cloudflare 대시보드: Pages 프로젝트 만들기 — 이름은 **`kata-kata-app`**(확정, `deploy.yml` 이 이 이름으로 올림), "직접 올리기", 프로덕션 브랜치는 **`main`**(`deploy.yml` 이 `--branch=main` 으로 올림) → 사용자 지정 도메인 `kata.naruve.app` 연결(naruve.app 이 같은 계정이면 DNS 자동).
3. API 토큰 만들기(권한: 그 계정의 Pages 편집만) → GitHub 저장소 비밀값 `CLOUDFLARE_API_TOKEN`·`CLOUDFLARE_ACCOUNT_ID` 등록(Claude 는 값을 보지 않음).
4. Worker 배포 승인(2장 1번).
5. Play Console: 1.0.13 AAB 를 내부 테스트로 → S21 확인 → 프로덕션 단계적 출시(예 20% → 100%).
6. (HQ 결정 2번) GitHub Pro·저장소 비공개 전환은 이 일과 따로. 옮김 장치는 Pages 에 기대지 않지만, **1.0.12 사용자와 관리자판·회원판 때문에 Pages 는 계속 살아 있어야 한다.**

### Claude Code

1. Worker `APP_ORIGINS`·`test.mjs` 에 새 출처 추가(옛 출처 유지) → 시험 → Arga 승인 뒤 배포. — **3단계에서 함(이 브랜치, 2026-12-02)**. 배포는 하지 않음.
2. `deploy.yml`: 기존 Pages 단계는 그대로 두고, 같은 `dist/` 를 `cf-out/idkr-buddy/` 로 옮겨 `cf-out/robots.txt`(모두 막기)·`cf-out/_headers`(`X-Robots-Tag: noindex`, `sw.js` 캐시 안 함)·`cf-out/_redirects`(`/ /idkr-buddy/ 302`) 와 함께 `npx --yes wrangler@4 pages deploy cf-out --project-name=kata-kata-app --branch=main` (비밀값이 없으면 이 단계는 건너뜀 — 지금 배포가 깨지지 않게). — **3단계에서 함(이 브랜치, 2026-12-02)**.
   **처음 지시와 다른 점**: `_redirects` 에 `/idkr-buddy/* /idkr-buddy/index.html 200` 을 넣지 않았다. `wrangler pages dev`(로컬, 원격 변경 없음)로 확인하니
   그 줄은 Cloudflare 가 "무한 반복"으로 보고 무시했고, 듣는 모양(`/idkr-buddy/* /idkr-buddy/ 200`)으로 바꾸면 이 규칙이 **실제 파일보다 먼저** 적용돼
   JS·CSS·`sw.js`·`manifest.webmanifest` 까지 모두 `index.html` 로 나갔다(앱이 흰 화면). 그래서 SPA 경로는 기존 단계가 만드는 `404.html`(= `index.html`)이 받는다 —
   지금 GitHub Pages 와 같은 동작(파일 없는 주소는 404 상태로 앱 화면, 서비스 워커가 설치된 뒤에는 서비스 워커가 200 으로 띄움). 네이티브는 500 이상만 인터넷 안내로 보므로 404 는 그대로 앱이 뜬다.
3. 정책 문서 ①② 에 Cloudflare 줄(2장 8번) → 게시는 HQ. — **3단계에서 함(이 브랜치, 2026-12-02)**. 시행일·최종 수정 날짜는 게시하는 날 고친다.
4. `build-store.yml`: 옮김 장치·`APP_BASE` 새 주소·실패 흉내 스위치 — **2단계에서 함(이 브랜치, 5-2)**.
5. 이 브랜치의 웹 코드(originMove 묶음)를 main 에 넣는 것은 **심사 통과·출시 뒤**(심사 중 main 화면 변경 금지). 웹 코드는 다리가 없는 앱에서는 아무것도 하지 않으므로 1.0.13 AAB 보다 먼저 배포해도 된다.

### 순서

① Worker CORS → ② Cloudflare 배포(새 주소에서 같은 빌드 번호가 보이는지 확인) → ③ 정책 게시 → ④ 이 브랜치 웹 코드 main 배포 → ⑤ 1.0.13 AAB 내부 테스트·S21 → ⑥ 보안 게이트·데이터 보안 → ⑦ 프로덕션 단계적 출시.

## 9. 시험 계획

### 9-1. S21 실제 기록으로 (1.0.12 → 1.0.13)

**주의 1**: Play 에서 받은 앱 위에 `adb install -r` 로 직접 만든 APK 를 덮을 수 없다(Play 앱 서명 키와 업로드 키가 다름). 1.0.13 은 **Play 내부 테스트 트랙(또는 내부 앱 공유)** 으로 받아 업데이트한다.
**주의 2**: 시험 중 S21 의 **"앱 데이터 삭제"·앱 지우기를 하지 않는다.** 옛 주소의 기록도 같은 앱 데이터 안에 있어 함께 사라진다(옮김 상태만 다시 보고 싶어도 마찬가지).
**주의 3**: 한 폰은 옮김을 한 번만 한다(끝나면 상태가 done). 그래서 S21 은 **프로덕션과 같은 빌드(흉내 꺼짐)** 로 실제 사용자 길을 보고, 실패 흉내 빌드는 **다른 폰**(1.0.12 를 Play 로 받은 폰)에서 본다. 흉내 빌드를 S21 에 먼저 올리면 S21 은 실제 사용자 길(그대로 넣기)을 볼 수 없다.

**먼저 갖춰야 할 것**: ① kata-public Worker CORS 에 새 출처 ② Cloudflare 에 새 주소 배포(이 브랜치의 웹 코드 포함 — 합치기는 앱 화면 쪽 코드가 한다) ③ 1.0.13 AAB 를 내부 테스트 트랙에. 이것 없이 켜면 옮김은 끝나지만 앱 화면이 "인터넷에 연결되지 않았습니다" 로 남는다(새 주소가 없으므로, 9-3 에뮬레이터에서 본 모습).

**A. S21 — 흉내 꺼진 빌드(실제 사용자 길)**

1. 준비(1.0.12, Play 설치, 로그인): 직접 만든 단어장 2개·단어 10개 이상·다시 외울 표시 3개 · 게임 몇 판(오늘·어제 불꽃 점수, 확정 단어) · 저장한 표현 3개 · 이야기 1편·만든 대화 1개(Plus 계정) · 퍼즐 한 판 · 글자 크기 바꿈 · 사전 찾기 5개.
2. 기록: 내 정보(훈장 칸·공부 시간 그래프), 단어장 목록, 저장한 표현 화면을 캡처. `adb shell uiautomator dump` 로 숫자도 남김. 안전망으로 "백업 파일 저장".
3. 비행기 모드를 켜고 1.0.13 으로 업데이트 → 실행: "기록을 옮기는 중입니다" 가 잠깐 뒤 "인터넷에 연결되지 않았습니다" 가 떠야 정상(옮김은 끝남 — 에뮬레이터에서 같은 모습 확인). 비행기 모드 끄고 [다시 시도].
4. 확인: 로그인 화면 없이 홈 · Plus 표시 그대로 · 2번의 숫자와 같음(단어·단어장·다시 외울·표현·이야기·대화·훈장 오늘 점수·공부 시간·퍼즐 단계·글자 크기).
5. 앱을 완전히 닫고 다시 실행: "옮기는 중" 이 다시 뜨지 않음, 숫자 그대로(두 배 아님).
6. 새 주소에서 단어 하나 추가 → 다시 실행 → 그대로.
7. 뒤로가기: 첫 화면에서 뒤로가기 → 앱이 뒤로 감(옮김 페이지가 나오지 않음).
8. 앱 정보 화면 버전이 `1.0.N`(뒤에 `-failsim` 없음).
9. 서버 쪽: `wrangler tail` 에서 S21 의 요청 출처(origin)가 새 주소이고 CORS 오류가 없는지.

**B. 다른 폰 — 실패 흉내 빌드(내부 시험용, `kata-kata-store-aab-FAILSIM-internal-only`)**

1. 1.0.12 에서 단어 몇 개·게임 한 판을 남긴다.
2. 흉내 빌드로 업데이트 → 실행: "기록을 옮기지 못했습니다" + [다시 시도] [나중에 하기] + 아래 "내부 시험용 빌드 · 기록 옮기기 실패 흉내 켜짐". 앱 정보 버전은 `1.0.N-failsim`.
3. [나중에 하기] → 앱이 열림(새 주소, 기록 아직 없음 — 정상). 단어 하나를 새로 넣는다.
4. 앱을 완전히 닫고 다시 실행 → 잠깐 "옮기는 중" → 앱. **합치기 길**: 1번의 단어·게임 기록이 3번에서 넣은 단어와 함께 보이고, 겹치거나 두 배가 되지 않음.
5. 다시 실행해도 그대로.
   ([다시 시도] 길은 같은 폰에서 다시 볼 수 없다 — 에뮬레이터에서 확인함, 9-3.)
6. 이 흉내 빌드는 **프로덕션으로 승격하지 않는다.** 내부 테스트가 끝나면 흉내 꺼진 빌드를 더 높은 번호로 올린다.

### 9-2. 자동 시험 (이 브랜치에 있음)

| 시험 | 덮는 것 |
|---|---|
| `src/test/originMove.test.ts` (단위, IndexedDB 흉내) | 값 바꾸기(Date·바이트·keyPath 없는 열쇠) · 지문·조각 · 캐시 빼기·옛 출처 그대로·없는 DB 안 만듦 · lite · 그대로 넣기 두 번 = 한 번 · 끊긴 뒤 다시 · 이미 쓴 출처는 합치기 · 빈 묶음 · 다리 조각 바뀜 → 지문 불일치 · 합치기 두 번 = 한 번(단어·다시 외울·표현·설정 안 덮음·세션 채움·날짜별 점수 큰 쪽) |
| `e2e/web/origin-move.spec.ts` (실제 Chromium) | 네이티브 가로채기·다리를 흉내 내고 **바깥 요청을 모두 막은 채** 옛 출처 내보내기 → 새 출처 넣기 → 다시 넣기(done) · 옛 출처 DB 목록 그대로 · 소리 캐시 안 옮김 · Date 그대로 · 이미 쓴 출처는 덮지 않고 merge |
| `src/test/storeMoveContract.test.ts` (단위, 2단계) | 워크플로 안 Java 와 웹 코드의 약속을 글자로 대조: 새 주소·옛 주소(관리자판 그대로) · 가로채는 경로·APK 안 파일 이름·빌드 스크립트 출력 · 질의(m·lite) · 다리 이름·메서드 7개(@JavascriptInterface) · 조각 크기·지문 끝 · plan 모양 · 흉내 스위치가 손으로 돌린 빌드에서만·켠 빌드 이름·산출물 · 흉내 코드가 모두 상수 조건 안 · 빌드 끝 검사 · Java 큰따옴표 이스케이프 없음 · 상단바 색은 setContentView 뒤 |
| `build-store.yml` "산출물 검사" 단계 (CI) | 빌드한 AAB/APK 의 dex 에서 흉내 표시 글자를 세어 꺼진 빌드 0·켠 빌드 1 이상, 옮김 페이지가 담겼는지 |

네이티브 동작 자체(가로채기·상태 저장·실패 화면·재시도)는 CI 에서 돌릴 수 없어(에뮬레이터 필요) 9-3 의 에뮬레이터 확인과 9-1 의 폰 확인으로 덮는다.

### 9-3. 로컬 빌드·에뮬레이터에서 확인한 것 (2026-12-01~02, Claude Code)

워크플로의 "Create store Android project" 단계를 저장소 밖 임시 폴더에서 그대로 돌려(Gradle 8.14.3·JDK 21·SDK 36) 만들었다. 에뮬레이터 확인용 빌드에만 웹뷰 검사를 켰다(저장소 코드는 그대로). S21 에는 설치하지 않았다.

| 확인 | 결과 |
|---|---|
| 흉내 꺼짐 debug·release(서명 없음) 빌드 | 성공. dex 에 `KATA_MOVE_FAILSIM_USED` 0 · 흉내 안내 글자 0 · `FAILSIM` 0 · `kata_move/index.html` 있음 · versionName `1.0.113` |
| 흉내 켜짐 debug 빌드 | 성공. 같은 글자 각 1 · versionName `1.0.113-failsim` |
| 옛 앱(main 의 1.0.12 코드) 설치 → 실제 GitHub Pages 에서 기록 넣기 → 새 앱 덮어 설치 → 실행 (에뮬레이터 Android 웹뷰 133) | 새 출처에 단어(bandara·kopi)·로그인 세션·기기 번호·저장한 표현·훈장 날짜별 점수 2칸이 그대로, 끝남 표시 `raw`. 옛 출처는 그대로(끝남 표시 없음, 소리 캐시 DB 남음). 소리 캐시는 새 출처에 안 옮겨짐. 상태 `done`, 묶음 파일 지워짐 |
| 다시 실행 | 옮김을 다시 하지 않음 |
| 흉내 빌드 | 실패 화면 + 두 단추 + 내부 시험용 표시. [나중에 하기] → 상태 `skipped`, 앱 열림 → 다시 실행 → 조용히 옮겨 `done`. 상태를 지우고 다시 → [다시 시도] → `done` |
| 비행기 모드(인터넷 없음) | 옮김 `done` 까지 끝나고 "인터넷에 연결되지 않았습니다" |

로컬 빌드는 이 도구의 격리 환경에서 Gradle 이 내부 연결을 못 열어 격리 밖에서 돌렸고, JDK 의 Windows 소켓 임시 폴더를 공백 없는 경로로 지정해야 했다(이 PC 환경 문제, CI 와 무관).
새 주소(`kata.naruve.app`)가 아직 없어 "옮긴 뒤 앱 화면"과 합치기 길(앱 화면 쪽 코드)은 에뮬레이터에서 볼 수 없었다 → 9-1 B.

## 10. 다시 받아야 하는 것

| 항목 | 이유 | 판단 |
|---|---|---|
| 보안 게이트 서명 | 소스 지문이 바뀜(웹 코드·Worker·워크플로) | **다시 돌려 서명** — 새 다리(`KataMove`)가 묶음(세션 포함)을 웹에 주므로 점검 대상 |
| 수동 증거 항목 | 화면 주소·CORS·호스팅 제공자가 바뀜 | CORS 허용 출처, 새 주소 응답 머리글(noindex), 옛 주소 유지 증거를 새로 남김 |
| Play 데이터 보안 양식 | 옮김은 폰 안에서만 일어나고 서버로 보내지 않음. 새로 모으는 데이터 없음 | **바꿀 것 없음으로 보임** — 호스팅 업체가 접속 기록(IP)을 남기는 것은 지금(GitHub)도 같다. Arga 확인 |
| 정책 문서 | 국외 이전 표에 Cloudflare(화면 파일 제공) | 개인정보처리방침만 고침(이용약관·삭제 안내는 그대로), 시행일 갱신 |
| 스토어 등록정보 | 주소 표시 없음 | 그대로 |

## 11. Arga 가 정할 것 — **승인됨(2026-12-01, "권고대로")**

HQ `decisions/2026-12-01-kata-1013-origin-move.md`. 아래 1~9 모두 추천안으로 정해졌다: 1 = A `kata.naruve.app/idkr-buddy/` · 2 = Cloudflare 프로젝트·토큰·비밀값은 1.0.12 심사 뒤 Arga 가 직접 ·
3·4 = 모두 옮김(실패하면 AI 글만 빼고 다시) · 5 = 안내 문구와 두 단추 둠 · 6 = 실패 흉내 스위치는 내부 시험용 빌드에만 · 7·8 = 옛 캐시 정리·옛 주소 허용 빼기는 하지 않음 · 9 = 1.0.13 에는 옮기기만(자동 재생 소리 버그는 1.0.14).

1. 새 주소 — A `kata.naruve.app/idkr-buddy/`(추천) / B / C.
2. Cloudflare Pages 프로젝트 이름·토큰 만들기·비밀값 등록(8장 Arga 2·3).
3. 옮길 범위 — 사전 결과·문장 해설·지도 설명(다시 만들 수 있는 AI 글)도 옮기는 것(추천, 실패 시 lite 로 뺌)이 맞는지.
4. 로그인 세션·결제 검증 대기·기기 번호를 옮겨 "다시 로그인 없음"으로 하는 것(추천)이 맞는지.
5. 실패 화면 문구와 [나중에 하기] 를 둘지(추천: 둠 — 막히면 앱을 못 쓰게 되므로).
6. 내부 빌드에만 "실패 흉내" 스위치를 두어 합치기 길까지 S21 에서 볼지.
7. 옛 출처의 캐시 정리 — 지금은 안 함(추천). 언제 다시 볼지(예: 1.0.12 사용자가 거의 없어진 뒤).
8. Worker CORS 에서 옛 출처를 뺄 시점 — 관리자판·회원판이 옛 주소를 쓰는 동안은 뺄 수 없다(관리자판도 옮길지와 함께).
9. 단계적 출시 비율(예 20% → 100%)과 1.0.13 의 다른 변경을 함께 넣을지(옮김만 단독 추천).
