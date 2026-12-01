# 10. 화면 주소를 Cloudflare 로 옮기기 — 1.0.13 설계

작성: 2026-12-01 · 브랜치 `prep/1.0.13-cloudflare`(로컬, push 하지 않음) · 근거: HQ `decisions/2026-12-01-public-repo-shutter.md`("덧붙임" 절 포함, Arga 승인)

## 0. 요약

1. 스토어 앱 1.0.13 은 화면 주소를 `https://cura4world.github.io/idkr-buddy/` 에서 Cloudflare(추천 `https://kata.naruve.app/idkr-buddy/`)로 바꾼다. 관리자판·회원판 APK 와 업데이트하지 않은 1.0.12 는 옛 주소 그대로 쓴다.
2. 기기 저장분은 출처(주소)마다 따로라 그대로면 기록이 사라져 보인다. 1.0.13 이 처음 켜질 때 **네이티브가 옛 주소의 저장분을 묶어 새 주소에 넣고 나서** 앱 화면을 연다.
3. HQ 의 기본 생각(옛 주소를 열어 기존 백업 묶음을 만들고 새 주소에서 되돌리기)을 한 가지 고쳤다 — 옛 주소·새 주소 모두 **APK 안에 담은 작은 페이지**를 네이티브가 가로채 돌려준다. 인터넷도, 옛 주소의 서버(GitHub Pages)도 필요 없고, 앱 코드가 새 주소의 저장소를 건드리기 전에 끝난다.
4. 넣는 방식은 "그대로 옮기기"(열쇠 기준 덮어쓰기)라 두 번 돌아도 두 배가 되지 않는다. 로그인 세션·결제 확인 대기·훈장 날짜별 점수·기기 번호까지 그대로 따라가 다시 로그인할 필요가 없다. 새 주소를 이미 쓴 뒤라면 기존 되돌리기(합치기)로 넣는다.
5. 옛 주소 저장분은 읽기만 하고 지우지 않는다. 웹 쪽(묶기·넣기·합치기·끝남 표시·작은 페이지 빌드)과 시험은 이 브랜치에 있고, 네이티브(워크플로 안 Java)와 서버·Cloudflare 설정은 이 문서에 목록·코드 조각으로만 적었다.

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
| 6 | 회원 서버 kata-sermon Worker(`member.ts`·`medaliSync.ts`·`bibleKo.ts`) | 이 저장소에 코드 없음 | 스토어 앱은 회원키를 쓰지 않아 영향 없음. 단 스토어 앱에서 신앙 화면(관리자 등급)의 성경 받기가 kata-sermon 을 부르면 그 Worker 의 CORS 도 새 출처가 필요 → **Arga 기기에서 확인**할 항목 | HQ/Arga | 시험 때 |
| 7 | 성경 낭독 R2 | `<audio>` 재생(fetch 아님) | CORS 영향 없음. `AUDIO_BASE` 는 바꾸지 않는다(규칙) | — | — |
| 8 | 정책 문서 | `privacy.html` 국외 이전 표에 "GitHub, Inc. — 앱 화면 파일 제공(GitHub Pages)" (57·122행) | **Cloudflare, Inc. — 앱 화면 파일 제공** 줄을 더한다. 옛 주소가 살아 있는 동안 GitHub 줄은 남김. ①`docs/release/policy-final/privacy.html` ②`public/privacy.html` 같게 → ③ naruve.app 게시는 HQ 가 홈페이지 세션에 지시 | Claude Code(①②) · HQ(③) | 1.0.13 출시 전 |
| 9 | 앱 안 정책 링크 | `naruve.app/apps/kata-kata/...` 절대 주소 | 변경 없음 | — | — |
| 10 | 서비스 워커·캐시 | 출처마다 따로. 범위 `/idkr-buddy/` | 새 주소에서 처음부터 설치(첫 실행은 화면 파일을 받아야 하므로 **인터넷 필요**). 옛 주소의 서비스 워커·캐시는 그대로 남음(지우지 않음, 11장) | — | — |
| 11 | 배포 | `deploy.yml` 이 main push 때 Pages 로 | 같은 `dist/` 를 Cloudflare Pages 에도 올리는 단계 추가(8장). 두 곳이 늘 같은 빌드 | Claude Code(워크플로) · Arga(토큰) | 1.0.13 전 |
| 12 | 검색 막기 | `index.html` 메타 noindex(Pages 는 사이트 맨 위가 아니라 robots.txt 가 듣지 않음) | 새 주소는 맨 위가 우리 것 → `robots.txt`(모두 막기) + `_headers` 의 `X-Robots-Tag: noindex` | Claude Code | 배포 단계와 함께 |
| 13 | SPA 경로 | Pages 는 `404.html` 복사로 처리 | Cloudflare Pages 는 `_redirects` 에 `/idkr-buddy/* /idkr-buddy/index.html 200` | Claude Code | 배포 단계와 함께 |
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

### 5-2. `build-store.yml` 에 넣을 것 (이번에는 고치지 않음)

**(a) 빌드 단계** — `Create store Android project` 앞에:

```yaml
      - name: Setup Node 20 (주소 옮김 페이지)
        uses: actions/setup-node@v4
        with:
          node-version: 20
      - name: 주소 옮김 페이지 묶기 (APK 안 assets/kata_move/index.html)
        run: |
          npm ci
          node scripts/build-origin-move.mjs app/src/main/assets
          test -s app/src/main/assets/kata_move/index.html
```

**(b) Java** — `MainActivity` 에 더할 것(큰따옴표 이스케이프 없이 씀 — CLAUDE.md 금지 사항). 기존 `APP_BASE`·`isInAppUrl`·`onCreate` 의 마지막 `loadUrl` 만 바꾸고 나머지는 덧붙인다.

```java
// import 추가: android.content.SharedPreferences, android.os.Handler, android.os.Looper,
//              java.io.InputStream, java.io.FileInputStream, java.nio.charset.StandardCharsets

private static final String APP_BASE   = "https://kata.naruve.app/idkr-buddy/";   // 새 주소 (Arga 결정)
private static final String OLD_ORIGIN = "https://cura4world.github.io";
private static final String NEW_ORIGIN = "https://kata.naruve.app";
private static final String MOVE_PATH  = "/__kata_move/index.html";
private static final long   MOVE_STEP_TIMEOUT_MS = 90000L;

private final Handler moveHandler = new Handler(Looper.getMainLooper());
private Runnable moveTimeout;
private View moveView;
private TextView moveTitle;
private TextView moveSub;
private LinearLayout moveButtons;
private int moveAttempts = 0;
private boolean moveLite = false;
private volatile String currentUrl = "";
private final ArrayList<String> movePut = new ArrayList<>();
private List<String> moveChunks = null;

private SharedPreferences movePrefs() { return getSharedPreferences("kata_origin_move", MODE_PRIVATE); }
private String moveState() { return movePrefs().getString("state", ""); }
private void setMoveState(String s) { movePrefs().edit().putString("state", s).apply(); }
private File moveFile() { return new File(new File(getFilesDir(), "origin-move"), "dump.json"); }

private boolean onMovePage(String origin) {
    String u = currentUrl;
    return u != null && u.startsWith(origin + MOVE_PATH);
}

private class MoveBridge {
    @JavascriptInterface
    public void put(int i, int n, String text) {
        if (!onMovePage(OLD_ORIGIN) || n < 1 || i < 0 || i >= n) return;
        synchronized (movePut) {
            while (movePut.size() < n) movePut.add(null);
            movePut.set(i, text);
        }
    }

    @JavascriptInterface
    public int chunkCount() {
        if (!onMovePage(NEW_ORIGIN) && !currentUrl.startsWith(APP_BASE)) return 0;
        List<String> c = loadChunks();
        return c == null ? 0 : c.size();
    }

    @JavascriptInterface
    public String chunk(int i) {
        if (!onMovePage(NEW_ORIGIN) && !currentUrl.startsWith(APP_BASE)) return "";
        List<String> c = loadChunks();
        return (c == null || i < 0 || i >= c.size()) ? "" : c.get(i);
    }

    @JavascriptInterface
    public String hash() { return movePrefs().getString("hash", ""); }

    @JavascriptInterface
    public String pending() {
        return "merge".equals(moveState()) && currentUrl.startsWith(APP_BASE) ? movePrefs().getString("hash", "") : "";
    }

    @JavascriptInterface
    public void finish(final String stage, final String hash, final String resultJson) {
        runOnUiThread(() -> onMoveFinish(stage, hash, resultJson));
    }

    @JavascriptInterface
    public void fail(final String stage, final String code) {
        runOnUiThread(() -> onMoveFail(stage, code));
    }
}

// 묶음 파일을 256K 글자 조각으로 (받아 넣기 페이지·앱 합치기가 당겨 감)
private synchronized List<String> loadChunks() {
    if (moveChunks != null) return moveChunks;
    try {
        File f = moveFile();
        if (!f.exists()) return null;
        byte[] buf = new byte[(int) f.length()];
        InputStream in = new FileInputStream(f);
        try {
            int off = 0;
            while (off < buf.length) {
                int r = in.read(buf, off, buf.length - off);
                if (r < 0) break;
                off += r;
            }
        } finally {
            in.close();
        }
        String text = new String(buf, StandardCharsets.UTF_8);
        List<String> parts = new ArrayList<>();
        int size = 256 * 1024;
        for (int i = 0; i < text.length(); i += size) parts.add(text.substring(i, Math.min(text.length(), i + size)));
        if (parts.isEmpty()) parts.add("");
        moveChunks = parts;
        return parts;
    } catch (Throwable t) {
        return null;
    }
}

// 웹뷰의 /__kata_move/ 요청을 APK 안 페이지로 (WebViewClient 에 더함)
@Override
public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
    Uri u = request.getUrl();
    String origin = u.getScheme() + "://" + u.getHost();
    if ((OLD_ORIGIN.equals(origin) || NEW_ORIGIN.equals(origin)) && MOVE_PATH.equals(u.getPath())) {
        try {
            return new WebResourceResponse("text/html", "utf-8", getAssets().open("kata_move/index.html"));
        } catch (Exception e) {
            return null;
        }
    }
    return null;
}
// onPageStarted 에서 currentUrl = url;  (다리가 지금 페이지를 알도록)

private void startMove() {
    showMoveView("기록을 옮기는 중입니다", "앱 주소가 바뀌어, 이 폰에 있는 단어장과 학습 기록을 새 주소로 옮기고 있습니다. 잠시만 기다려 주세요.", false);
    if ("exported".equals(moveState()) && moveFile().exists()) {
        moveImportStep();
    } else {
        moveExportStep();
    }
}

private void moveExportStep() {
    synchronized (movePut) { movePut.clear(); }
    armMoveTimeout("export");
    webView.loadUrl(OLD_ORIGIN + MOVE_PATH + "?m=export" + (moveLite ? "&lite=1" : ""));
}

private void moveImportStep() {
    moveChunks = null;
    armMoveTimeout("import");
    webView.loadUrl(NEW_ORIGIN + MOVE_PATH + "?m=import");
}

private void onMoveFinish(String stage, String hash, String resultJson) {
    if ("export".equals(stage)) {
        if (!writeDump(hash)) { onMoveFail("export", "WRITE_FAILED"); return; }
        movePrefs().edit().putString("state", "exported").putString("hash", hash).apply();
        moveImportStep();
        return;
    }
    if ("import".equals(stage)) {
        cancelMoveTimeout();
        String plan = "";
        try { plan = new JSONObject(resultJson).optString("plan", ""); } catch (Exception e) { plan = ""; }
        if ("merge".equals(plan)) {
            setMoveState("merge"); // 앱이 켜진 뒤 합침 (main.tsx → originMoveMerge.ts)
        } else {
            finishMoveDone();
        }
        openAppAfterMove();
        return;
    }
    if ("merge".equals(stage)) {
        finishMoveDone();
    }
}

private void onMoveFail(String stage, String code) {
    cancelMoveTimeout();
    if ("merge".equals(stage)) return; // 합치기 실패: state=merge 그대로, 다음 실행에 다시
    moveAttempts++;
    if (moveAttempts == 1) { moveExportStep(); return; }            // 한 번은 조용히 다시
    if (moveAttempts == 2) { moveLite = true; moveExportStep(); return; } // 큰 묶음이면 다시 만들 수 있는 글을 빼고
    showMoveView("기록을 옮기지 못했습니다",
        "기록은 이 폰에 그대로 남아 있습니다. 다시 시도하거나, 먼저 앱을 쓰고 다음에 켤 때 다시 옮길 수 있습니다.", true);
}

private boolean writeDump(String hash) {
    try {
        StringBuilder sb = new StringBuilder();
        synchronized (movePut) {
            for (String s : movePut) { if (s == null) return false; sb.append(s); }
        }
        // 지문 계산은 웹과 같은 FNV 두 벌 — 여기서는 글 길이만 대조하고, 받아 넣기 페이지가 전체 지문을 다시 확인한다
        if (!hash.endsWith("-" + Long.toString(sb.length(), 36))) return false;
        File dir = moveFile().getParentFile();
        if (!dir.exists()) dir.mkdirs();
        File part = new File(dir, "dump.json.part");
        FileOutputStream out = new FileOutputStream(part);
        try { out.write(sb.toString().getBytes(StandardCharsets.UTF_8)); out.flush(); } finally { out.close(); }
        return part.renameTo(moveFile());
    } catch (Throwable t) {
        return false;
    }
}

private void finishMoveDone() {
    setMoveState("done");
    moveChunks = null;
    try { moveFile().delete(); } catch (Throwable ignored) {}
}

private void openAppAfterMove() {
    hideMoveView();
    webView.clearHistory();
    webView.loadUrl(APP_BASE);
}

// "나중에 하기": state=skipped 로 두고 앱을 엶. 다음 실행 때 다시 시도(그때는 합치기 길)
private void skipMove() {
    cancelMoveTimeout();
    setMoveState("skipped");
    openAppAfterMove();
}

private void armMoveTimeout(final String stage) {
    cancelMoveTimeout();
    moveTimeout = () -> onMoveFail(stage, "TIMEOUT");
    moveHandler.postDelayed(moveTimeout, MOVE_STEP_TIMEOUT_MS);
}

private void cancelMoveTimeout() {
    if (moveTimeout != null) moveHandler.removeCallbacks(moveTimeout);
    moveTimeout = null;
}

// onCreate 끝(setContentView·상단바 색 다음)의 첫 화면 열기를 이렇게:
//   webView.addJavascriptInterface(new MoveBridge(), "KataMove");   // 다른 다리와 같은 자리에서
//   moveView = buildMoveView(); root.addView(moveView, MATCH_PARENT);  // offlineView 와 같은 방식
//   if (savedInstanceState == null || webView.restoreState(savedInstanceState) == null) {
//       if ("done".equals(moveState())) webView.loadUrl(APP_BASE); else startMove();
//   }
// showMoveView(제목, 설명, 버튼 보이기) / hideMoveView() / buildMoveView() 는 buildOfflineView 와 같은 모양
// (제목 18sp·설명 14sp·[다시 시도]=moveAttempts=0; moveLite=false; startMove() · [나중에 하기]=skipMove()).
// 옮기는 중에는 웹뷰를 INVISIBLE 로, onReceivedError 의 showOffline 은 옮기는 중이면 부르지 않는다.
```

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
2. Cloudflare 대시보드: Pages 프로젝트 만들기(이름 예 `kata-kata-app`, "직접 올리기") → 사용자 지정 도메인 `kata.naruve.app` 연결(naruve.app 이 같은 계정이면 DNS 자동).
3. API 토큰 만들기(권한: 그 계정의 Pages 편집만) → GitHub 저장소 비밀값 `CLOUDFLARE_API_TOKEN`·`CLOUDFLARE_ACCOUNT_ID` 등록(Claude 는 값을 보지 않음).
4. Worker 배포 승인(2장 1번).
5. Play Console: 1.0.13 AAB 를 내부 테스트로 → S21 확인 → 프로덕션 단계적 출시(예 20% → 100%).
6. (HQ 결정 2번) GitHub Pro·저장소 비공개 전환은 이 일과 따로. 옮김 장치는 Pages 에 기대지 않지만, **1.0.12 사용자와 관리자판·회원판 때문에 Pages 는 계속 살아 있어야 한다.**

### Claude Code

1. Worker `APP_ORIGINS`·`test.mjs` 에 새 출처 추가(옛 출처 유지) → 시험 → Arga 승인 뒤 배포.
2. `deploy.yml`: 기존 Pages 단계는 그대로 두고, 같은 `dist/` 를 `cf-out/idkr-buddy/` 로 옮겨 `cf-out/robots.txt`(모두 막기)·`cf-out/_headers`(`X-Robots-Tag: noindex`, `sw.js` 캐시 안 함)·`cf-out/_redirects`(`/idkr-buddy/* /idkr-buddy/index.html 200`, `/ /idkr-buddy/ 302`) 와 함께 `npx wrangler pages deploy cf-out --project-name=<이름>` (비밀값이 없으면 이 단계는 건너뜀 — 지금 배포가 깨지지 않게).
3. 정책 문서 ①② 에 Cloudflare 줄(2장 8번) → 게시는 HQ.
4. `build-store.yml`: 5-2 의 (a)(b) 를 넣고 `APP_BASE` 를 새 주소로.
5. 이 브랜치의 웹 코드(originMove 묶음)를 main 에 넣는 것은 **심사 통과·출시 뒤**(심사 중 main 화면 변경 금지). 웹 코드는 다리가 없는 앱에서는 아무것도 하지 않으므로 1.0.13 AAB 보다 먼저 배포해도 된다.

### 순서

① Worker CORS → ② Cloudflare 배포(새 주소에서 같은 빌드 번호가 보이는지 확인) → ③ 정책 게시 → ④ 이 브랜치 웹 코드 main 배포 → ⑤ 1.0.13 AAB 내부 테스트·S21 → ⑥ 보안 게이트·데이터 보안 → ⑦ 프로덕션 단계적 출시.

## 9. 시험 계획

### 9-1. S21 실제 기록으로 (1.0.12 → 1.0.13)

**주의**: Play 에서 받은 앱 위에 `adb install -r` 로 직접 만든 APK 를 덮을 수 없다(Play 앱 서명 키와 업로드 키가 다름). 1.0.13 은 **Play 내부 테스트 트랙(또는 내부 앱 공유)** 으로 받아 업데이트한다.

1. 준비(1.0.12, Play 설치, 로그인): 직접 만든 단어장 2개·단어 10개 이상·다시 외울 표시 3개 · 게임 몇 판(오늘·어제 불꽃 점수, 확정 단어) · 저장한 표현 3개 · 이야기 1편·만든 대화 1개(Plus 계정) · 퍼즐 한 판 · 글자 크기 바꿈 · 사전 찾기 5개.
2. 기록: 내 정보(훈장 칸·공부 시간 그래프), 단어장 목록, 저장한 표현 화면을 캡처. `adb shell uiautomator dump` 로 숫자도 남김. 안전망으로 "백업 파일 저장".
3. 비행기 모드를 켜고 1.0.13 으로 업데이트 → 실행: "옮기는 중" 뒤 "인터넷에 연결되지 않았습니다" 가 떠야 정상(옮김은 끝남). 비행기 모드 끄고 다시 시도.
4. 확인: 로그인 화면 없이 홈 · Plus 표시 그대로 · 2번의 숫자와 같음(단어·단어장·다시 외울·표현·이야기·대화·훈장 오늘 점수·공부 시간·퍼즐 단계·글자 크기).
5. 앱을 완전히 닫고 다시 실행: "옮기는 중" 이 다시 뜨지 않음, 숫자 그대로(두 배 아님).
6. 새 주소에서 단어 하나 추가 → 다시 실행 → 그대로.
7. 서버 쪽: `wrangler tail` 에서 S21 의 요청 출처(origin)가 새 주소이고 CORS 오류가 없는지.

### 9-2. 자동 시험 (이 브랜치에 있음)

| 시험 | 덮는 것 |
|---|---|
| `src/test/originMove.test.ts` (단위, IndexedDB 흉내) | 값 바꾸기(Date·바이트·keyPath 없는 열쇠) · 지문·조각 · 캐시 빼기·옛 출처 그대로·없는 DB 안 만듦 · lite · 그대로 넣기 두 번 = 한 번 · 끊긴 뒤 다시 · 이미 쓴 출처는 합치기 · 빈 묶음 · 다리 조각 바뀜 → 지문 불일치 · 합치기 두 번 = 한 번(단어·다시 외울·표현·설정 안 덮음·세션 채움·날짜별 점수 큰 쪽) |
| `e2e/web/origin-move.spec.ts` (실제 Chromium) | 네이티브 가로채기·다리를 흉내 내고 **바깥 요청을 모두 막은 채** 옛 출처 내보내기 → 새 출처 넣기 → 다시 넣기(done) · 옛 출처 DB 목록 그대로 · 소리 캐시 안 옮김 · Date 그대로 · 이미 쓴 출처는 덮지 않고 merge |

네이티브(가로채기·상태 저장·실패 화면)는 자동 시험이 없다 → 9-1 과, 필요하면 내부 빌드에만 "실패 흉내" 스위치를 두어 [나중에 하기] → 합치기 길을 한 번 본다(Arga 결정 6).

## 10. 다시 받아야 하는 것

| 항목 | 이유 | 판단 |
|---|---|---|
| 보안 게이트 서명 | 소스 지문이 바뀜(웹 코드·Worker·워크플로) | **다시 돌려 서명** — 새 다리(`KataMove`)가 묶음(세션 포함)을 웹에 주므로 점검 대상 |
| 수동 증거 항목 | 화면 주소·CORS·호스팅 제공자가 바뀜 | CORS 허용 출처, 새 주소 응답 머리글(noindex), 옛 주소 유지 증거를 새로 남김 |
| Play 데이터 보안 양식 | 옮김은 폰 안에서만 일어나고 서버로 보내지 않음. 새로 모으는 데이터 없음 | **바꿀 것 없음으로 보임** — 호스팅 업체가 접속 기록(IP)을 남기는 것은 지금(GitHub)도 같다. Arga 확인 |
| 정책 문서 | 국외 이전 표에 Cloudflare(화면 파일 제공) | 개인정보처리방침만 고침(이용약관·삭제 안내는 그대로), 시행일 갱신 |
| 스토어 등록정보 | 주소 표시 없음 | 그대로 |

## 11. Arga 가 정할 것

1. 새 주소 — A `kata.naruve.app/idkr-buddy/`(추천) / B / C.
2. Cloudflare Pages 프로젝트 이름·토큰 만들기·비밀값 등록(8장 Arga 2·3).
3. 옮길 범위 — 사전 결과·문장 해설·지도 설명(다시 만들 수 있는 AI 글)도 옮기는 것(추천, 실패 시 lite 로 뺌)이 맞는지.
4. 로그인 세션·결제 검증 대기·기기 번호를 옮겨 "다시 로그인 없음"으로 하는 것(추천)이 맞는지.
5. 실패 화면 문구와 [나중에 하기] 를 둘지(추천: 둠 — 막히면 앱을 못 쓰게 되므로).
6. 내부 빌드에만 "실패 흉내" 스위치를 두어 합치기 길까지 S21 에서 볼지.
7. 옛 출처의 캐시 정리 — 지금은 안 함(추천). 언제 다시 볼지(예: 1.0.12 사용자가 거의 없어진 뒤).
8. Worker CORS 에서 옛 출처를 뺄 시점 — 관리자판·회원판이 옛 주소를 쓰는 동안은 뺄 수 없다(관리자판도 옮길지와 함께).
9. 단계적 출시 비율(예 20% → 100%)과 1.0.13 의 다른 변경을 함께 넣을지(옮김만 단독 추천).
