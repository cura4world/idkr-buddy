# Kata kata iOS(App Store) 옮기기 — 조사·설계안 (2026-12-08)

- 지시: `20261208-1130` 다음 지시서 `20261208-2240-iOS-조사`(원 지시 자비스 `20261208-2235`). 읽기·문서만 — 코드·설정·계정·결제 작업 없음.
- 근거 표시: **[공식]** = Apple(또는 Google) 공식 문서, 9장 출처 표 번호 `S#`. **[사례]** = 포럼·블로그(공식 근거 아님). **[추정]** = 확인 못 한 일반 지식. 모든 공식 문서 확인 날짜는 2026-12-08.
- App Store Review Guidelines 는 "Last Updated: October 16, 2026" 판을 읽었다(S1).
- **보완 (2026-12-09, 지시서 `20261209-0010-iOS-조사-보완`)**: 원 지시서에 나중에 더해진 질문 (마)와 "덧붙임(23:05) — 아직 확인하지 못한 것 1~8"을 채웠다. (마) = 8장 끝, 1~8 판정표 = 9-1, AI 55일 정정 = 6-3, 0장 다시 씀. 이번에 새로 읽은 공식 문서는 2026-12-09 확인(S20~S27). 판정 표시는 **[확인함]·[확인 못 함]·[추정]**.

---

## 0. 한 장 요약 (2026-12-09 다시 씀)

**결론**
1. **iOS 로 옮기는 일은 할 수 있다. 가장 큰 일은 서버의 Apple 구독 확인과 로그인 두 가지(Google + Apple)다.** 화면(웹) 코드는 이미 안드로이드 다리(`window.Kata*`) 뒤에 숨어 있어서, 아이폰 껍데기가 같은 이름의 다리를 넣어 주면 화면 쪽 수정은 문구·가격·파일 저장·플랫폼 구분 정도로 작다(1장).
2. **언어판 시리즈는 (라) ③ 을 그대로 권한다** — Kata kata 는 먼저 혼자 내되, 번들 ID·SKU·구독 그룹·상품 ID·껍데기를 언어 중립으로 만들어 두고, **Tu tu 는 iOS 에 따로 내지 않고 이 앱에 언어를 더하는 업데이트로 합친다.** 근거: 4.3(a) 문구가 "같은 앱을 여러 번들 ID 로 내지 말고, 변형은 하나의 앱 안에서 인앱 결제로"라고 직접 말한다(S1 4.3(a)). 2017년 뒤 언어만 다른 두 번째 앱이 4.3 으로 반려된 사례가 반복된다(8장 [사례] — Apple 이 공개한 공식 사례는 없음, 9-1 의 7번).
3. **(마) 합친 앱은 기술적으로 된다. 합치는 방법은 (마) ① "껍데기가 언어를 고르고 언어판 화면 묶음을 여는 방식"을 권한다**(8장 (마)). Tu tu 화면이 Kata kata 와 같은 다리 이름을 쓰므로 껍데기 하나로 두 화면을 받칠 수 있고, 엔진 이전(HQ 미결)을 기다리지 않는다. 새로 필요한 것은 **두 서버(kata-public·tutu-public)가 Apple·Google 구독 권한을 함께 보는 길** 하나다. 작업량 어림: ① 약 1.5~2주(Tu tu iOS 때), ② 한 화면 실행 중 전환은 수 주~두 달 + Kata kata 엔진 이전이 먼저[추정]. → 앞 판의 "합칠 때 ② 엔진 작업이 필요"를 "① 로 합치면 엔진 작업 없이 가능"으로 고쳤다. (라) 권고 ③ 은 바뀌지 않고 오히려 쉬워졌다.
4. **번들 ID 는 중립 이름(예: `app.naruve.dict`)을 권한다.** App Store Connect 도움말: "You can't change this property after you upload a build."(S6 — 2026-12-09 다시 읽음, 페이지가 길어 요약 추출로 읽음 → 제출 전 원문 한 번 더). 사용자에게는 거의 보이지 않으므로 나중에 여러 언어 앱이 되어도 어색하지 않은 쪽이 손해가 없다. 덧붙여 **껍데기 안 화면 주소에 언어 코드를 넣어 둔다**(예: 인도네시아어 화면 = `app://id/`) — 나중에 ① 로 합쳐도 기존 사용자의 앱 안 저장 기록이 그대로 남게[추정, (마)].
5. **첫 TestFlight 는 맥에서 Xcode 로 직접 올리는 쪽을 권한다**(Codemagic 대신). 서명·시뮬레이터·실기기 디버그·StoreKit 시험을 한 자리에서 하고, 추가 비용이 없다. 자동 빌드가 필요해지면 그때 Xcode Cloud(멤버십에 월 25시간 포함, S12) 또는 Codemagic(무료 월 500분, S13)을 붙인다. 개인 가입 계정에서 Codemagic 용 API 키가 되는지는 공식 문서에 개인 가입 언급이 없어 [확인 못 함] — 팀 키는 "Account Holder 또는 Admin" 이 만든다(S22), 개인 가입의 유일한 사용자는 Account Holder 이므로 될 것으로 [추정](9-1 의 4번). 맥 직접이면 이 문제를 비켜 간다.
6. **껍데기는 Capacitor 대신 작은 Swift WKWebView 앱, 화면 파일은 앱 안에 담는다.** 안드로이드 스토어 앱도 직접 만든 WebView 껍데기(`build-store.yml`)이고, 2.5.2 "기능을 바꾸는 코드를 내려받아 실행하지 말 것"·4.2 "다시 포장한 웹사이트 이상"(S1)에 가장 안전하다. (HQ 2026-11-11 기록은 "Codemagic·Capacitor" — 바꾸는 제안.)
7. **심사 시간**: Apple 공식 "at least 50% of submissions in less than 24 hours and 90% in less than 48 hours"(S21). 반려 1~2번을 넣어 출시까지 3~5주 어림은 그대로.
8. **한국 제3자 결제(외부 결제 권한)는 우리에게 의미가 없다**: 수수료 26%(S23)로 Small Business Program 15%보다 비싸고, 한국 전용 별도 앱·Apple 인앱 결제와 함께 못 씀·아직 출시 안 된 번들 ID 에만(S23).

**출시를 막을 수 있는 새 요건(지금 앱에 없음)**
- **Apple 로그인(또는 같은 조건의 다른 로그인)** — Google 로그인을 쓰면 4.8 이 "동등한 다른 로그인"을 요구(S1 4.8).
- **제3자 AI 로 개인 데이터를 보내기 전 명시적 동의** — 5.1.2(i) "including with third-party AI ... obtain explicit permission"(S1). 사전 검색어·입력 글이 Google Gemini 로 가고, **Google 은 그 요청·결과를 55일 보관한다**(S26, 6-3) — 첫 AI 사용 전 동의 창이 필요할 가능성이 높다.
- **계정 삭제 화면에 "구독은 Apple 에서 따로 해지" 안내 + 구독 관리 연결, Apple 로그인 토큰 폐기**(S4, S19).
- **Apple 구독 서버 확인**(App Store Server API + 알림 V2) — 지금 서버는 Google 전용이고 계정당 구독 하나만 담는 구조(2장).

**Apple 가입 — 고친 내용(앞 판 "조직 등록 가능 여부 먼저 확인" → 자비스 확인 결과로)**
- 공식 안내: "If you are a sole proprietor/single-person business, you must join as an individual and your legal name will appear as the seller."(S24). 조직은 법적 실체만, "We don't accept DBAs, fictitious businesses, trade names, or branches."(S24).
- 아르가님 진행 순서(자비스 기록): Apple 계정 지역 United States → 대한민국 변경(진행 중) → 조직 신청 화면에서 D-U-N-S 를 먼저 넣어 보고, 안 되면 개인 가입.
- **개인 가입이면 한국 App Store 앱 페이지에**: 판매자 = 본인 법적 이름(S24), 한국 표시 정보 = 이메일·사업자등록번호(전화 없음)(S25). 상호("Naruve Studio")가 보이는지는 공식 문서에 없음 [확인 못 함](9-1 의 8번).

**아르가님이 정할 것**
1. (라) 길 — 권고 ③(Kata kata 먼저, Tu tu 는 iOS 에서 이 앱에 합침) + 합치는 방법 (마) ①.
2. 번들 ID(권고 `app.naruve.dict` 류 중립) · SKU · iOS 앱 이름(처음엔 "Kata kata").
3. Apple Developer 가입: 지역 변경 → 조직(D-U-N-S) 시도 → 안 되면 개인. 개인이면 앱 페이지 판매자가 본명으로 보이는 것을 받아들일지.
4. 돈: 연회비 99 USD(S9), Small Business Program 가입(수수료 15%, S8a) 여부, CI(Xcode Cloud 포함분 / Codemagic) 사용 여부.
5. Apple 로그인 사용자와 Google 계정 연결 방식(같은 사람이 두 계정이 되는 문제, 3장).
6. (HQ 와) 합친 앱의 구독 범위 — 권고 "Plus 하나 = 모든 언어"(Apple 그룹 구조상 가장 단순, Tu tu DECISIONS 13 의 공통 상품 ID `plus` 와 같은 방향).

---

## 1. 바꿔야 할 곳 목록

조사 방법: 저장소 전체를 Python `os.walk`(`.git`·`node_modules`·`dist`·`test-results`·`security*` 제외)로 검색 + `.github/workflows/build-store.yml`(MainActivity 는 240행부터) 읽기.

### 1-1. 검색 결과
- `navigator.userAgent`: **0곳**(화면·서버 모두 안 읽음).
- `isStoreApp()`: 약 29개 파일 — 공개판 동작의 단일 스위치. 정의 `src/lib/platform.ts:34` = `window.KataStore` 가 있거나 `VITE_PREVIEW=1`. **OS 구분은 어디에도 없다.**
- `isPlayStoreApp()`: `src/lib/aiProxy.ts:15,84` 만.
- `window.AndroidTTS.speak/stop` 직접 호출: 약 22개 화면(사전·단어장 공부·퀴즈·이야기·회화·성경 등) + `tts.ts:448,505`, `transfer.ts:830`. 스토어 앱에서는 `storeTtsShim.ts` 가 이 자리를 채운다.
- 다리 모듈: `platform.ts`(KataStore·AndroidFile) · `account.ts`(KataAuth) · `billing.ts`(KataBilling) · `inAppReview.ts`(KataReview) · `nativeTts.ts`(KataNativeTTS) · `storeTtsShim.ts`.
- 네이티브 → 웹 알림: `__kataAuthResult`, `__kataBillingEvent`, `__kataNativeTtsDone`.
- `__pen*`(S펜)은 관리자판 APK(`build-apk.yml`)에만 — 스토어 앱·iOS 와 무관.

### 1-2. 스토어 껍데기가 하는 일 → 아이폰에서

| # | 기능 | 안드로이드 지금 (`build-store.yml`) | 아이폰에서 | 화면 코드에서 바꿀 곳 |
|---|---|---|---|---|
| 1 | 화면 불러오기 | GitHub Pages 주소를 불러옴(`APP_BASE` L330, `loadUrl` L1096). 미리보기 APK 는 파일을 앱 안에 담음 | **앱 안에 담기**(`WKURLSchemeHandler` 로 앱 전용 주소에서 열기) | 서버 CORS 목록(`worker.js` `APP_ORIGINS` L26, `CARD_EXTRA_ORIGINS` L2498)에 그 주소 추가 |
| 2 | "스토어 앱" 표시 | `KataStore.version()` (L452, L961) | 문서 시작 때 `WKUserScript` 로 같은 객체 + `platform()` = "ios" | `platform.ts` 에 `isIosApp()` 추가, `isPlayStoreApp()` 은 안드로이드만 |
| 3 | Google 로그인 | `KataAuth.signIn(nonce)` — 네이티브 Credential Manager 가 ID 토큰을 줌(L503-609) → 화면이 `/auth/google` | **Google Sign-In for iOS SDK** 로 ID 토큰(서버 `aud` 목록에 iOS 클라이언트 추가 또는 serverClientID). WKWebView 안 OAuth 는 Google 정책상 금지(S14) | `account.ts`(`signInWithGoogle`, 오류 문구 L357-360 "Play 스토어"), `LoginGate.tsx:79` |
| 4 | **Apple 로그인(새로)** | 없음 | `ASAuthorizationAppleIDProvider` → identity token·authorization code → 서버 `/auth/apple` | LoginGate 에 Apple 단추(다른 단추보다 작지 않게, S18) |
| 5 | 구독 | `KataBilling`: `query`·`purchase(productId, offerToken, accountId)`·`restore`·`manage` (L611-848), 결과는 `__kataBillingEvent`. 확인·acknowledge 는 서버 | **StoreKit 2**: `Product.products(for:)`, `purchase(options:[.appAccountToken(uuid)])`, `Transaction.updates`·`finish()`, `currentEntitlements`, 복원 단추에만 `AppStore.sync()`(S3), `showManageSubscriptions` | `billing.ts`(Play 의 offerToken·basePlanId 모델, `/billing/verify` 에 플랫폼 칸 없음), `playOffers.ts`(Play `formattedPrice` 전용) → StoreKit `displayPrice` 를 같은 `PlusPricing` 모양으로 바꾸는 어댑터 |
| 6 | 단어 읽기(폰 음성) | `KataNativeTTS` id-ID/ko-KR, 속도 0.9 (L347-427) | `AVSpeechSynthesizer` + `didFinish` → `evaluateJavaScript`. id-ID 음성이 없으면 false → 지금처럼 Gemini 로 넘어감 | 같은 이름이면 없음 |
| 7 | 평가 요청 | `KataReview.request()`·`installedAt()` (L459-500) | `AppStore.requestReview(in:)` / 설치 시각은 첫 실행 때 저장 | `inAppReview.ts` 그대로. 문구에 Play 가 있는지 확인 |
| 8 | 백업 파일 저장 | `AndroidFile.save` → 다운로드 폴더 (L850-889) | 공유 시트(`UIActivityViewController`) 또는 파일 내보내기 | `platform.ts:69-100`, `SettingsDialog.tsx:546-590`("다운로드 폴더" 문구), `MyInfo.tsx` ~770 |
| 9 | 백업 파일 열기 | `onShowFileChooser` (L1025-1042) | WKWebView 가 `<input type=file>` 을 자체 처리 | `accept` 값 확인 |
| 10 | 음성 검색(마이크) | RECORD_AUDIO + 웹 `webkitSpeechRecognition`(`Dictionary.tsx:786-800`, `Index.tsx:671-684`) | `NSMicrophoneUsageDescription`·`NSSpeechRecognitionUsageDescription`. WKWebView 안 웹 음성 인식 동작은 **확인 못 함** — 안 되면 `SFSpeechRecognizer` 다리 또는 iOS 에서 단추 숨김 | Dictionary·Index 기능 감지 |
| 11 | 뒤로가기 | 하드웨어 뒤로 → `webView.goBack()` (L1069-1080), 화면은 `popstate` 에 기댐 | 하드웨어 단추 없음. `allowsBackForwardNavigationGestures` 로 밀어서 뒤로. **모든 창·시트에 보이는 닫기 단추가 있는지 점검** | `hooks/useBackClose.ts`, pushState 쓰는 화면 안 뒤로 |
| 12 | 바깥 링크 | 앱 주소가 아니면 브라우저로 (L891-906) | `decidePolicyFor` → `SFSafariViewController`/`UIApplication.open` | 없음 |
| 13 | 상태바·안전 영역 | edge-to-edge + 여백 (L936-945) | safe area. 화면은 이미 `env(safe-area-*)` 사용(약 10곳) | `viewport-fit=cover`·키보드 확인 |
| 14 | 연결 실패 화면 | 네이티브 "인터넷에 연결되지 않았습니다" (L976-992) | 화면을 앱에 담으면 첫 화면은 항상 뜸. 서버 실패는 화면이 처리 | 없음 |
| 15 | 렌더러 죽음 | `onRenderProcessGone` (L998-1020) | `webViewWebContentProcessDidTerminate` → 다시 불러오기 | 없음 |
| 16 | 자동 재생 | `setMediaPlaybackRequiresUserGesture(false)` (L954) | `mediaTypesRequiringUserActionForPlayback = []`, `allowsInlineMediaPlayback` + 오디오 세션 `.playback`(5장) | 없음 |
| 17 | 서비스 워커 | PWA 서비스 워커 동작(`main.tsx:70-110`) | 화면을 앱에 담으면 필요 없음(업데이트 = 앱 업데이트). WKWebView 의 서비스 워커는 App-Bound Domains 조건[추정] | `main.tsx` 에서 iOS 는 등록 건너뛰기 |
| 18 | 없는 것 | 딥링크·알림(FCM)·공유 받기 없음 | — | — |

### 1-3. 안드로이드·Play 를 전제한 화면 글·문서
- "Google Play" 문구: `plusCopy.ts:85,98,118,171,188,189`, `AccountSection.tsx:62,99,129`, `MyInfo.tsx:704,727,797,1224`, `WebGate.tsx:71,82`, `account.ts:359-360`, `PLAY_STORE_URL`(`platform.ts:107`).
- 정책 3종(`docs/release/policy-final/*` ↔ `public/*`): 개인정보처리방침에 결제 = Google Play, 위탁 업체 = Google 만. iOS 에서는 Apple(결제·Apple 로그인) 추가 필요 — CLAUDE.md 의 세 곳 같은 내용 절차로.
- 가격: `playOffers.ts` 는 Play 값만 읽고 ₩ 월 환산을 가정. "가격을 고정 글자로 쓰지 말 것" 규칙은 iOS 에도 그대로(StoreKit 값만).
- 비슷한 범위의 iOS 메모: 3.1.1(a) — 미국 밖 스토어에서는 앱 안에서 다른 결제 수단(Play·웹)으로 안내하는 단추·링크 금지(S1). iOS 화면에는 "Play 에서 구독" 같은 안내가 나오면 안 된다.

---

## 2. 결제

### 2-1. 상품 구성(App Store Connect)
- **구독 그룹 하나** "Kata kata Plus"(③ 이면 나중 이름 "Plus"). Apple: "한 그룹 안에서는 한 번에 하나만 살 수 있으니 대부분의 앱은 그룹 하나가 최선"(S8b).
- 상품 2개: 월·연(안드로이드 `plus` 의 `monthly` ₩3,900 · `yearly` ₩34,800 과 같은 가격대). 상품 ID 는 **언어 이름 없이**(예: `plus.monthly`, `plus.yearly` — 정할 것). 그룹·상품은 첫 그룹을 새 앱 버전과 함께 제출해야 함(S7 [요약 읽음]).
- 상품 ID 를 지운 뒤 다시 쓸 수 있는지: Apple 문서에서 **확인 못 함**(S7 에 언급 없음, 참고 페이지 404). 다시 못 쓴다고 보고 처음에 신중히[추정]. 앱 이전 조건에 "받는 계정의 다른 앱과 상품 ID 가 같으면 안 됨"이 있다(S10b) — 상품 ID 는 계정 안에서 겹치지 않게.
- 7일 무료 체험은 안드로이드에서 폐지됨(2026-11-23) — iOS 도 소개 제안 없이 시작 권고(일관성).

### 2-2. 수수료
- 기본: 첫 1년 70% 수령, 유료 1년이 쌓이면 85%(S8b). 60일 넘게 끊기면 다시 셈(S8b).
- **Small Business Program**: 전년 수익 100만 USD 이하면 15%(구독 1년 여부 무관). Account Holder 가 따로 신청해야 함(S8a). → 신청 권장(아르가님 손).

### 2-3. 서버(kata-public) — 지금 구조
- 로그인: `/auth/google` → `verifyGoogleIdToken`(L373-425), uid = `"g_" + sub`(L1307).
- 권한: `ent:<uid>` **하나**에 `{tier, productId, purchaseToken, tokenHash, until, state, ...}` (스키마 주석 L467-476). `getPlan`(L563-580)이 Play 상태 값(`ACTIVE`·`IN_GRACE_PERIOD`·`CANCELED`)으로 판단.
- 구매 확인: `/billing/verify {productId, purchaseToken}` → `verifyWithPlay`(L1168-1279) — Play `subscriptionsv2`, obfuscatedAccountId = sha256(uid) 대조(불일치 403), 다른 계정 소유 토큰 409(`ptok:`), acknowledge.
- **RTDN(Play 실시간 알림)은 쓰지 않음**(DECISIONS 기록 — 환불 감지가 최대 하루 늦는 것을 수용). 대신 `getPlan` 안에서 하루 1번 등 게으른 재확인(`shouldAskPlay` L515). 크론 재확인 없음.
- 플랫폼 칸이 어디에도 없음.

### 2-4. Apple 을 붙이는 설계(코드 없음)
1. **권한을 출처별로 나눈다(먼저 해야 할 이전).** `ent:<uid>.sources.google = {지금 칸들}`, `ent:<uid>.sources.apple = {originalTransactionId, productId, until, status, autoRenew, environment, revokedAt?, checkedAt}`. `getPlan` = 관리자 지정(staff) 먼저 → **어느 출처든 유효하면 plus, until = 가장 늦은 값**. 앱에는 `sources: ["google","apple"]` 도 돌려줘 "구독 관리는 App Store/Play 에서"를 고를 수 있게.
   - 지금 `verifyWithPlay` 는 `ent` 를 통째로 다시 써서(staff 만 남김, L1230-1252) Apple 정보가 같은 칸에 있으면 지워진다 — 이전 없이 Apple 을 넣으면 안 된다.
   - `recheckWithPlay` 가 4xx 면 계정 전체를 free 로 내리는 부분(L546)도 "그 출처만"으로.
2. **계정 묶기**: 계정마다 고정 UUID(`appAccountToken`)를 만들어 `/me` 로 앱에 주고, 앱은 구매 때 `.appAccountToken(uuid)` 로 넘긴다. Apple 이 거래에 같은 값을 돌려준다(S3). 소유 키 `aotx:<originalTransactionId>` → uid (Google 의 `ptok:` 와 같은 역할). 다른 계정 소유면 409, 토큰 불일치면 403, 토큰 없음(제안 코드 등)은 첫 확인 계정에 묶고 표시 — 지금 Google 규칙과 같게.
3. **`POST /billing/apple/verify {signedTransaction}`**: StoreKit 2 의 서명된 거래(JWS)를 Apple 인증서 사슬로 검증(번들 ID·상품 ID·appAccountToken 확인) → **App Store Server API `GET /inApps/v1/subscriptions/{transactionId}`** 로 실제 상태를 묻고 저장(S2b). API 인증은 App Store Connect 에서 만든 키로 서명한 JWT(S2). Apple 에는 acknowledge 단계가 없다[추정].
   - 상태 값: 1 = 활성, 4 = 결제 유예 기간은 문서에서 확인(S2b). 2·3·5(만료·결제 재시도·취소)는 **확인 못 함**(별도 페이지 미확인).
4. **`POST /billing/apple/notify`**(App Store Server Notifications V2): 본문 `signedPayload` 를 같은 방식으로 검증(공유 비밀 없음). 처리: SUBSCRIBED·DID_RENEW → 연장 / DID_CHANGE_RENEWAL_STATUS → 자동 갱신 표시 / DID_FAIL_TO_RENEW → 유예 기간이면 유지 / EXPIRED·GRACE_PERIOD_EXPIRED → 끝 / **REFUND·REVOKE → 즉시 free** / REFUND_REVERSED → 다시 묻기 / TEST → 기록. 알림 종류 이름은 공식 목록에서 확인(S15). `notificationUUID` 로 중복 거르기, 빨리 200.
   - Apple 은 실패하면 1·12·24·48·72시간 뒤 5번 다시 보내고(운영만, 샌드박스는 한 번) — 그래도 `getPlan` 의 게으른 재확인을 Apple 쪽에도 둬 놓친 알림을 메운다(S16).
   - URL 은 App Store Connect 에서 운영·샌드박스 각각 설정, TLS 1.2+, 443 포트(S16).
5. **복원**: 앱의 "구매 복원" 단추 → `AppStore.sync()`(사용자 동작 때만, S3c) → `currentEntitlements` 의 거래를 모두 `/billing/apple/verify` 로. 3.1.1 "복원 가능한 구매에는 복원 수단을 두라"(S1).
6. **Google·Apple 동시 구독**: 둘 다 유효하면 plus 하나(until = 늦은 쪽). 두 곳에서 이중 결제 중임을 "내 정보"에 알려 주는 문구를 둔다(해지는 각 스토어에서만 가능). 3.1.3(b) 다중 플랫폼 서비스: 안드로이드에서 산 구독을 iOS 에서 쓰게 해도 되지만 **같은 것을 iOS 안에서도 인앱 결제로 팔아야 한다**(S1).
7. **샌드박스**: 운영 API 먼저, "거래 없음"이면 샌드박스(`api.storekit-sandbox.apple.com`, S2)로 다시. 심사관은 운영 서버에 샌드박스 구매로 들어오므로[추정·널리 알려진 동작], 샌드박스 거래도 받아들이는 스위치(예: `APPLE_ALLOW_SANDBOX`)가 필요.
8. **새 비밀값(이름만)**: `APPLE_IAP_KEY_ID`·`APPLE_IAP_ISSUER_ID`·`APPLE_IAP_PRIVATE_KEY`, `APPLE_SIWA_KEY_ID`·`APPLE_SIWA_PRIVATE_KEY`·`APPLE_TEAM_ID`. 새 변수: `APPLE_BUNDLE_ID`·`APPLE_PRODUCT_IDS`·`APPLE_APP_ID`.
9. **삭제(5.1.1(v))**: `deleteAccountData` 에 `aotx:`·`aat:` 정리 + Apple 로그인 사용자는 저장해 둔 refresh token 으로 `POST https://appleid.apple.com/auth/revoke`(S19). `hadSubscription` 은 모든 출처를 보고, 앱은 "App Store 설정에서 해지" 안내.

---

## 3. 로그인

- **앱 안 웹 화면에서 Google 로그인은 안 된다.** Google 정책: "A developer must not direct a Google OAuth 2.0 authorization request to an embedded user-agent under the developer's control."(S14a). iOS 는 Google Sign-In for iOS·AppAuth·SFSafariViewController 를 쓰라고 함(S14b). → 안드로이드처럼 **네이티브 SDK 가 ID 토큰을 받아 `/auth/google` 로** — 서버 수정은 `GOOGLE_WEB_CLIENT_ID` 목록(쉼표 목록, L411)에 iOS 클라이언트를 더하는 정도.
- **Apple 이 다른 로그인을 요구하는 조건(4.8, 2026-10-16 판)**: 제3자·소셜 로그인(Google Sign-In 이 예시로 적힘)으로 주 계정을 만들거나 인증하면, "동등한 선택지로" 다음 조건의 다른 로그인을 함께 제공해야 한다 — 이름·이메일만 수집, 이메일을 숨길 수 있음, 동의 없이 광고용 상호작용 수집 안 함(S1 4.8). 예외(회사 자체 계정만 씀·교육/기업 계정·정부 신원·특정 제3자 서비스 클라이언트)는 Kata kata 에 해당하지 않는다. 조문에 "Apple 로그인"이 직접 적혀 있지는 않지만 조건을 갖춘 현실적인 선택은 **Sign in with Apple**.
  - 버튼: 눈에 띄게, 다른 로그인 단추보다 작지 않게, 문구는 "Sign in with Apple / Sign up with Apple / Continue with Apple"(S18).
- **설계**: 서버 `/auth/apple` — identity token 을 Apple 공개키로 검증(aud = 번들 ID), uid = `a_<sub>`. 이메일은 첫 로그인 때만 올 수 있어 그때 저장[추정]. 삭제 때 토큰 폐기를 위해 authorization code 로 refresh token 을 받아 저장(S19).
- **같은 사람이 두 계정이 되는 문제(정할 것)**: 안드로이드에서 Google 로 구독한 사람이 아이폰에서 Apple 로 들어오면 다른 계정이라 Plus 가 안 보인다. 권고: iOS 에서 Google·Apple 둘 다 보여 주고, Plus 안내에 "안드로이드에서 구독했다면 같은 Google 계정으로"를 쓴다. 계정 합치기 기능은 출시 뒤로.
- 관리자 지정 등급(`spec:<이메일 해시>`)은 Apple 숨김 이메일과 맞지 않는다 — 심사용 계정은 Google 계정으로 주면 된다.

---

## 4. "웹을 감싼 앱" 심사 위험

**관련 조문(S1)**
- 4.2: "Your app should include features, content, and UI that elevate it beyond a repackaged website."
- 4.2.2: 카탈로그 외에는 "web clippings, content aggregators, or a collection of links" 위주이면 안 됨.
- 2.5.2: 번들 안에서 자족해야 하고, "기능을 들여오거나 바꾸는 코드를 내려받아·설치·실행"하면 안 됨.
- 2.5.6: 웹을 보여 주려면 WebKit 을 써야 함(WKWebView 는 해당).
- 4.7: 바이너리 밖 HTML5 "미니 앱·미니 게임"은 허용하되 모든 지침을 따라야 함 — Kata kata 화면 전체를 원격으로 바꾸는 구조와는 다른 경우.
- 4.2.3(ii): 첫 실행에 추가 자료를 받아야 하면 크기를 알리고 묻기.

**판단**
- 지금 안드로이드 스토어 앱처럼 **GitHub Pages 에서 화면을 불러오는 구조는 iOS 에서 피한다.** 화면이 서버에서 바뀌면 2.5.2 와 부딪칠 수 있고, 4.2 "다시 포장한 웹사이트"로 보이기 쉽다. **화면 파일을 앱 안에 담고**(미리보기 APK 방식), 서버에서 오는 것은 데이터(사전 결과·오늘의 카드·AI 응답)뿐이게 한다. 화면 수정 = 앱 업데이트(심사 통과 뒤 반영) — 안드로이드처럼 "Pages 배포 즉시 반영"이 iOS 에서는 안 된다는 운영 차이가 생긴다.
- 통과를 돕는 것: 오프라인으로 되는 기본 단어장·게임(이미 앱에 담긴 seed), 네이티브 기능 — StoreKit 구독, Apple 로그인, 폰 음성(AVSpeech), 오디오 세션(무음 스위치에도 소리), 공유 시트 백업, 평가 요청. 심사 메모에 기능 위치를 적는다.
- **[사례] 위험이 0 은 아니다**: 오프라인 저장 등 네이티브 기능 8가지를 적어도 4.2.2 로 반려된 보고(포럼 835821), Capacitor + 위치·Swift 플러그인 앱이 "웹 브라우징과 충분히 다르지 않다"로 반려된 보고(812889). 푸시 알림만 붙이는 것은 소용없었다는 보고가 반복된다. Kata kata 는 실제 학습 콘텐츠·게임·구독이 있는 앱이라 "마케팅 웹사이트 포장"과는 다르지만, 첫 심사에서 4.2 를 한 번 받을 가능성은 계산에 넣는다.
- 2.1: 로그인이 있으면 **데모 계정**(심사용 Plus 계정 — 서버 `review` 등급이 이미 있음)과 동작하는 서버, 인앱 결제가 심사관에게 보이고 동작해야 함(S1 2.1(a)(b)).

---

## 5. 소리

| 지금 | 아이폰 | 근거 |
|---|---|---|
| 문장·한국어·긴 글: 서버(kata-public) 통해 Gemini TTS, 재생은 모두 `HTMLAudioElement`(`tts.ts:591,722,743`, `bibleAudio.ts:165`, `percakapanAudio.ts:564`, `GameDengar.tsx:170`). WebAudio 없음 | 그대로. 단 **오디오 세션을 `.playback` 으로** — 이 범주는 "무음 스위치가 무음이거나 화면이 잠겨도 소리가 계속 난다" | S17 ("your app audio continues with the Silent switch set to silent or when the screen locks") |
| 앱이 뒤로 가도 성경 낭독 계속 | `UIBackgroundModes` 에 `audio` 를 넣어야 백그라운드 재생 | S17 [요약 읽음]. 심사에서 백그라운드 오디오 이유를 물을 수 있음[추정] — 성경 낭독이 근거 |
| 단어 하나: 폰 음성 엔진(KataNativeTTS, id-ID) | `AVSpeechSynthesizer`. **id-ID 음성이 기본으로 있는지는 확인 못 함**(문서 본문을 못 읽음) — 없으면 지금처럼 Gemini 로 넘어감(`storeTtsShim.ts:73`) | 확인 못 함 |
| 자동 재생 허용 | `mediaTypesRequiringUserActionForPlayback = []` | [추정] WebKit 설정 |
| 다른 앱 음악과 섞기 | `.playback` 은 기본이 섞지 않음 — 학습 앱은 기본 그대로 권고 | S17 |

---

## 6. 개인정보

### 6-1. App Store 개인정보 항목(답변 초안 — 제출 때 아르가님 확인)
Apple 정의: "수집" = 기기 밖으로 보내 회사나 제3자가 접근할 수 있게 하는 것. 인증 토큰·IP 처럼 서버 호출에 실려도 보관하지 않으면 제외(S5).

| Apple 항목 | 해당 | 계정과 연결 | 추적 |
|---|---|---|---|
| Contact Info — 이메일·이름 | 예(Google/Apple 로그인) | 예 | 아니오 |
| Identifiers — User ID | 예(uid) | 예 | 아니오 |
| Purchases — 구매 이력 | 예(구독 상태) | 예 | 아니오 |
| User Content — 신고 내용(사유·검색어·AI 결과 일부, 180일) | 예 | 예 | 아니오 |
| Search History / User Content — 사전 검색어·입력 글 | 회사는 저장 안 함, **Google(Gemini)이 처리하고 55일 보관**(S26) → "제3자 파트너가 접근"에 해당, "예"로 적기 | 아니오(계정 정보 없이 전달) — 확인 필요 | 아니오 |
| Usage Data — 기능 사용 횟수 | 예(날짜별 3일·월별 40일) | 예 | 아니오 |
| Diagnostics | 없음(분석 SDK 없음) | — | — |
| 추적(Tracking) | **없음** — 광고·제3자 데이터 결합 없음(S5 정의) | | |

### 6-2. 제3자 AI 동의 — 새로 필요할 가능성 높음
5.1.2(i): "You must clearly disclose where personal data will be shared with third parties, including with third-party AI and obtain explicit permission before doing so."(S1). 지금 앱은 방침에 Gemini 를 적었지만 **처음 AI 를 쓰기 전 따로 동의받는 창은 없다.** iOS 판(가능하면 모든 판)에 "입력한 단어·문장은 답을 만들기 위해 Google(Gemini)에 전달됩니다 — 동의" 창을 첫 AI 사용 전에 두는 것을 권한다.

### 6-3. 계정 삭제(5.1.1(v)) — 지금으로 충분한가
- 요건(S4, S19): 앱 안에서 삭제를 시작할 수 있을 것, 비활성화만으로는 부족, 계정 기록과 관련 개인 데이터 전체 삭제, 전화·이메일만으로 처리 금지, 구독자는 "결제는 Apple 을 통해 계속되니 먼저 해지" 안내 + `showManageSubscriptions` 또는 `https://apps.apple.com/account/subscriptions` 연결, Apple 로그인 사용자는 REST API 로 토큰 폐기.
- 지금: 앱 안 삭제(`/account/delete` → `deleteAccountData` L1396-1452) 있음, 비활성화가 아니라 실제 삭제, `hadSubscription` 으로 구독 경고 있음 — **기본 요건은 충족.** 모자란 것: Apple 구독 안내·연결, Apple 토큰 폐기, 삭제 대상에 Apple 키 추가.
- 정책 문서: 방침 위탁 표에 **Apple Inc.(결제·Apple 로그인)** 추가, 삭제 안내에 App Store 구독 해지 방법 추가, 약관의 결제 조항에 App Store. 세 곳 같은 내용 절차.
- **"AI 55일 보관" — 정정(2026-12-09)**: 앞 판은 "Google 쪽 보관 기간 공식 확인 못 함"이라 했으나 **이미 확인돼 있다 [확인함]**. Gemini API 이용 정책 Abuse monitoring: "Google retains the following data for fifty-five (55) days" — 대상은 Prompts · Contextual Information · Output, 목적은 "detecting and preventing violations of the Prohibited Use Policy to maintain the safety and security of the Services, and any required legal or regulatory disclosures"(S26 — https://ai.google.dev/gemini-api/docs/usage-policies → https://aistudio.google.com/docs/usage-policies, 날짜 표시 없음. HQ·자비스 2026-12-07 확인, Tu tu 초안이 2026-12-08 다시 대조).
  - 그 밖에 같은 초안이 대조한 문장: 보관분은 정책 집행에만 쓰고 "not used to train or fine-tune any AI/ML models besides those used specifically for policy enforcement"(이용 정책), 결제 연결 프로젝트(유료 서비스)의 요청·결과는 제품 개선에 쓰지 않음(Gemini API 추가 약관 Paid Services). 사용자가 이 보관을 끄는 설정은 두 문서 모두 안내하지 않음.
  - **방침 문구는 Tu tu 초안 `C:\Naruve Dev\tutu\docs\privacy\2026-12-07-ai-retention-draft.md` 로 맞추기로 HQ 결정**, 게시는 1.0.13 통과 뒤. 그 초안 5절이 짚은 대로 Kata kata 2026-12-07 문구안의 네 곳("최대 55일"·"회사가 끌 수 없음"·"학습에 쓰지 않음" 단정·목적 두 가지)을 문서 범위대로 고친다. 지금 게시된 Kata kata 방침에는 아직 55일 문장이 없다(이 저장소 `docs/release/policy-final/privacy.html` — 앞 판에서 확인).
  - "Google 의 프로젝트 기록 저장을 끔(store:false)" 문장은 위 두 문서가 근거가 아니다 — 중계 배포 뒤 실호출 확인이 근거(Tu tu 초안 0-1·6절).
  - **iOS 영향**: 6-1 표의 "사전 검색어·입력 글"은 Google 이 55일 보관하므로 "제3자 파트너가 접근"에 해당 → **수집으로 적는다**(앞 판 "보수적으로 예"를 확정 쪽으로). 6-2 의 AI 동의 창 문구에도 "Google 이 55일 보관"을 넣는다.

---

## 7. 일정·손 단계·비용

### 7-1. 맥 직접 빌드 vs Codemagic

| | 맥에서 Xcode 직접 | Codemagic | Xcode Cloud |
|---|---|---|---|
| 첫 설정 | Xcode 에 Apple ID 로그인하면 서명 자동 관리 | 인증서·프로비저닝·API 키를 따로 올려야 | Xcode 안에서 설정 |
| 디버그 | 시뮬레이터·실기기·Safari 웹 검사기로 WKWebView 화면 직접 봄, StoreKit 시험 파일로 결제 흉내 | 로그만 | 로그만 |
| 비용 | 0(맥 있음) | 무료 월 500분(M2), 넘으면 분당 0.095 USD(S13, 업체 페이지) | 멤버십에 월 25시간 포함, 추가 100시간 49.99 USD(S12) |
| 누가 돌림 | 맥에서 Claude Code 세션이 `xcodebuild` 로 | 푸시 때 자동 | 푸시 때 자동 |

권고: **첫 TestFlight 까지 맥 직접.** 이유는 iOS 첫 작업의 대부분이 서명·다리 디버그·결제 시험인데 이것은 눈앞의 맥이 훨씬 빠르기 때문. 출시 뒤 안드로이드처럼 "push 하면 빌드"가 필요해지면 Xcode Cloud(추가 비용 없음)를 먼저 검토. HQ 2026-11-11 의 Codemagic 방향은 "맥이 없어서"가 전제였으므로 바꾸는 것을 제안.

### 7-2. 단계별 어림(맥 준비 뒤, 작업일 = Claude 세션 하루 기준)

| 단계 | 내용 | 어림 | 아르가님 손 |
|---|---|---|---|
| 0 | **Apple Developer 가입** — 지금: 무료 등록·Developer Agreement 동의(12-08), 유료 미가입, 계정 지역 미국 → 대한민국 변경 중(자비스 기록). 조직 화면에서 D-U-N-S(최대 영업일 5일, S9b) 먼저 시도 → 안 되면 개인(개인사업자는 개인이 공식 안내, S24). 가입 뒤 한국 표시 정보(이메일·사업자등록번호, 조직이면 회사 이름·전화도) 입력(S25) | 대기 며칠~ | **예** — 지역 변경·가입·D-U-N-S·연회비 99 USD·한국 표시 정보 |
| 1 | 맥 세팅: Xcode·Claude Code·저장소, Xcode 에 개발자 계정 로그인 | 0.5일 | 예(로그인) |
| 2 | App Store Connect: 계약(유료 앱)·세금·은행 정산, 앱 레코드(번들 ID·SKU·이름), 구독 그룹·상품·가격, Small Business Program 신청 | 0.5~1일 | **예** — 세금·정산·계약은 Account Holder |
| 3 | Swift 껍데기: WKWebView + 앱 안 화면 + 다리 7종(KataStore·KataAuth(Google+Apple)·KataBilling(StoreKit 2)·KataNativeTTS·KataReview·파일 저장·오디오 세션) | 3~5일 | 아니오 |
| 4 | 화면 수정: `isIosApp`, 문구(Play→스토어별), 가격 어댑터, Apple 로그인 단추, 삭제 안내, AI 동의 창, 닫기 단추 점검 | 2~3일 | 아니오 |
| 5 | 서버: 권한 출처별 이전 → `/auth/apple`·`/billing/apple/verify`·`/billing/apple/notify`·삭제 보강 + 시험 | 3~5일 | 배포 승인 |
| 6 | 정책 3종 Apple 추가 → 홈페이지 게시(HQ) | 0.5일 | 확인 |
| 7 | TestFlight 내부 시험(심사 없이 바로) → 실제 아이폰에서 구매(샌드박스)·복원·삭제·소리 | 1~2일 | **예** — 아이폰에서 직접 |
| 8 | 심사 제출: 스크린샷·설명·개인정보 항목·데모 계정·심사 메모 | 0.5~1일 | **예** — 제출 버튼 |

합계: 맥 준비 뒤 **TestFlight 까지 약 2~3주**(등록 대기 제외), 심사 반려 1~2번을 넣으면 출시까지 3~5주[추정].

### 7-3. 돈이 드는 것
- Apple Developer Program 연 99 USD(S9a).
- 수수료: 첫해 30%·1년 뒤 15%, Small Business Program 이면 15%(S8a·S8b).
- CI: 맥 직접이면 0. Codemagic 무료 500분/월(S13). Xcode Cloud 25시간/월 포함(S12).
- 맥미니 외 추가 하드웨어 없음(실기기 아이폰은 필요 — 있는지 확인).

---

## 8. 언어판 시리즈 (가)~(마)

### 바탕 사실(Tu tu 저장소 읽기)
- Tu tu 엔진은 **빌드할 때 언어 하나를 고르는 방식** — `VITE_LANG_PACK` 하나로 `src/lang/<코드>/` 폴더 한 곳만 번들에 들어가고, 꺼진 기능은 빌드 상수로 지운다(`tutu/vite.config.ts:16-19, 92-98, 193`, `tutu/DECISIONS.md:989-990`). 앱 안에서 바꿀 수 있는 것은 화면 표시 언어(ko/en)뿐.
- 저장 키(단어장 `kata-categories`, 단어 id, 사전·TTS 캐시 등)는 언어 구분 없는 이름 — 언어마다 다른 것은 `dailyCardDb`·`backupTag` 뿐.
- Tu tu: Play 에 앱 없음(출시 준비), 패키지 `app.naruve.tutu` 잠정, 서버 `tutu-public` 따로(배포 전), KV·OAuth 따로. 방침은 "Google 로그인 = 시리즈 공통 신원, 상품 id 공통 `plus`"(Tu tu DECISIONS 13장)이지만 구현상 계정은 공유되지 않음.
- Kata kata 출시 코드를 엔진으로 옮기는 시점: **기록 없음(HQ 미결).**
- 4.3·언어별 앱 대 한 앱 논의: 두 저장소 모두 기록 없음 — 지금 설계는 Play 기준.

### (가) 조항 문구와 사례
- **4.3(a) 전문**(S1): "Don't create multiple Bundle IDs of the same app (for example, submitting a separate map app for every city in the world instead of a single worldwide map that allows users to search any city). This practice results in unnecessary apps, which makes it hard for users to find the apps they want. If your app has different versions for specific locations, sports teams, universities, etc., consider submitting a single app and providing the variations using in-app purchase."
- **4.3(b)**: 이미 널리 있는 것과 구별 안 되는 앱 금지(데이팅·손전등 등 예시, 학습·사전 앱은 이름이 없음)(S1).
- **4.2.6**: 템플릿 앱은 콘텐츠 제공자가 직접 내지 않으면 반려, 템플릿 제공자는 "picker" 모델의 단일 바이너리도 허용(S1) — 한 앱 안에서 고르게 하는 방식을 Apple 이 대안으로 적은 예.
- [사례] **반려**: 50개 언어별 낱말카드 앱 계획 중 하나가 자기 앱과 중복으로 4.3(a) 반려(Apple 포럼 794830, 2025-07). 같은 UI·다른 언어 학습 앱들 4.3 반려(ozuit 블로그, 2022-07). Apple 의 답은 매번 같은 정형 문구 + 상담 예약 안내(포럼 794830·826833).
- [사례] **살아 있는 시리즈**: Nemo(언어별 약 14개, 2011~2018 승인, 2024-11 갱신), Bravolol(인도네시아어·베트남어 등 언어별 앱). 모두 2017년 템플릿·스팸 단속 이전에 승인된 앱. **2023년 이후 새로 승인된 언어별 시리즈 보고는 찾지 못했다.** Innovative Language 는 언어별 앱에서 34개 언어 한 앱(언어별 구독)으로 옮겨 간 것으로 보인다(이유 발표는 못 찾음).

### (나) Kata kata 가 먼저 나간 뒤 Tu tu 가 "합치라"고 반려되면
- **Kata kata 를 내릴 필요는 없다.** 기존 앱을 업데이트해 언어를 고르는 앱으로 바꾸면 된다(4.3(a)가 권하는 방향 그대로).
- **앱 이름**: 새 버전에서 바꿀 수 있다(S6 [요약 읽음] — 심사 제출 전까지 편집, 이후는 새 버전에서). 30자 이내(S1 2.3.7). 주 언어도 언제든 바꿀 수 있다(S6).
- **번들 ID**: 그대로(못 바꿈, S6) — 그래서 처음부터 중립 이름이 낫다.
- **리뷰·평점**: 앱 레코드에 남는다. 새 버전 출시 때 요약 평점 초기화는 선택이고 글 리뷰는 남는다(사례 조사에서 확인한 App Store Connect 도움말 "reset an app summary rating" — 본문 직접 확인은 안 함).
- **기존 구독**: 구독은 앱 레코드의 구독 그룹에 속하므로 이름이 바뀌어도 그대로[추정 — 공식 문구 확인 못 함]. 상품 ID 에 언어 이름이 없으면 그대로 "Plus" 로 넓힐 수 있다. 정할 것: Plus 하나로 모든 언어를 덮을지, 언어별 상품을 더할지(같은 그룹이면 동시에 하나만, S8b).
- **사용자 데이터**: 같은 번들이면 WKWebView 저장소(localStorage·IndexedDB)가 업데이트 뒤에도 남는다[추정]. 다만 합친 화면이 저장 키를 언어별로 나누므로, 기존 키를 인도네시아어 키로 옮기는 이전 코드가 필요(엔진 쪽 작업).
- **[사례] 주의**: 2018년 "앱들을 합치라"는 요청을 받은 개발자는 합친 앱을 만든 뒤 옛 낱개 앱들을 더는 업데이트하지 못했다는 보고(Adobe 포럼, 전해 들은 수준이 아닌 본인 보고). → **두 번째 앱을 먼저 내 보고 반려를 기다리는 것보다, 처음부터 Tu tu 를 Kata kata 에 더하는 것이 계정 기록상 안전하다.**

### (다) 처음 정하면 못 바꾸는 것

| 항목 | 바꿀 수 있나 | 근거 |
|---|---|---|
| 번들 ID | 빌드 업로드 뒤 **못 바꿈**(앱 이전 때도 유지) — "You can't change this property after you upload a build." | S6 [확인함, 2026-12-09 — 긴 페이지라 요약 추출로 읽음, 제출 전 원문 재확인], S10 |
| SKU | 앱 추가 뒤 **못 바꿈** — "You can't change the SKU after you add the app to your account." | S6 [확인함, 같은 조건] |
| 앱 안 화면 주소(껍데기 설계) | Apple 규정이 아니라 우리 설계. 바꾸면 그 주소에 쌓인 localStorage·IndexedDB 를 못 읽게 됨 → 처음부터 언어 코드를 넣어 둠(예: `app://id/`) | [추정] (마) |
| Apple ID(앱 번호) | 못 바꿈 | S6 |
| 상품 ID | 바꿀 수 없음, 지운 뒤 재사용 여부 확인 못 함 | S7(언급 없음) |
| 구독 그룹 | 상품이 있으면 그룹 삭제 불가 | S7 [요약 읽음] |
| 판매자(개인/조직) | 계정 이전은 첫 출시 버전이 있어야 가능, 상품 ID 충돌 금지 | S10b |
| 앱 이름·부제·주 언어 | 새 버전에서 바꿀 수 있음 | S6 |
| 키즈 카테고리 | 승인 뒤 못 바꿈(해당 없음) | S6 |

**번들 ID 선택지**

| | `app.naruve.katakata` | 중립(예: `app.naruve.dict`) |
|---|---|---|
| 장점 | 안드로이드 applicationId 와 같아 헷갈림 적음. ① 길이면 자연스러움 | ③·② 로 합쳐 "Naruve Dict" 가 되어도 이름과 맞음. 언어판이 늘어도 그대로 |
| 단점 | 합친 뒤에도 영원히 katakata 로 남음(사용자에겐 거의 안 보이지만 Apple ID 로그인 연결·서버 설정에 계속 등장) | 안드로이드와 ID 가 달라 서버 변수(`APPLE_BUNDLE_ID`)·문서에서 구분 필요. ① 로 끝나면 이름이 조금 어색 |
| 위험 | 기술적 위험 없음 | 기술적 위험 없음 |

권고: **중립 이름.** 어느 길로 가도 손해가 없고, 되돌릴 수 없는 결정에서 선택지를 남긴다. SKU 도 중립(예: `naruve-dict-ios`), 상품 ID 도 언어 없이.

### (라) 권고안 비교

| | ① 언어마다 따로 앱 | ② 처음부터 한 앱에 언어 선택 | ③ Kata kata 따로, 합칠 수 있게 |
|---|---|---|---|
| 심사 위험(4.3) | **높음** — 두 번째 앱부터 4.3(a) 반려 가능성이 큼(조문 + 사례). 계정에 스팸 기록 위험 | 낮음 — 4.3(a)가 권하는 모양 | Kata kata 1개일 때는 낮음. Tu tu 를 따로 내지 않고 합치면 낮음 |
| 검색 노출 | 가장 좋음 — 앱마다 이름·키워드 | 약함 — 이름·키워드 하나를 여러 언어가 나눔. **맞춤 소개 페이지(Custom Product Pages)로 일부 보완**: 앱 하나에 최대 70개, 스크린샷·홍보 문구·미리보기 영상을 달리하고 키워드를 붙이면 검색 결과에 나올 수 있음, 심사 필요(앱 업데이트와 따로)(S20). 앱 이름·부제를 페이지마다 달리할 수 있다는 문장은 없음 [확인 못 함] | 처음엔 ① 과 같음(Kata kata 이름 그대로). 합친 뒤 ② 와 같아지고, 언어별 맞춤 소개 페이지(예: 베트남어 페이지 + 베트남어 키워드)로 보완 |
| 작업량 | 엔진 그대로(언어별 빌드) — 앱마다 iOS 레코드·심사 | **가장 큼** — 엔진을 실행 중 언어 전환으로(빌드 상수 수십 곳·저장 키 분리·서버 통합·데이터 이전). Kata kata iOS 출시가 그만큼 늦어짐 | Kata kata iOS 는 지금 코드로 바로. 껍데기·상품·ID 만 중립. 합칠 때는 **(마) ① 방식이면 엔진 작업 없이** 언어판 화면 묶음을 더하고 서버 권한 공유만 만들면 됨(약 1.5~2주, Tu tu iOS 시점) |
| Play 쪽 차이 | Play 와 같은 모양(언어별 앱) | Play 와 모양이 달라짐(Play 는 언어별 앱 유지 가능) — 두 스토어 구성이 다름 | Play 는 언어별 앱 그대로, iOS 만 나중에 하나로. 두 스토어 구성이 결국 다름 |
| 구독 | 앱마다 따로 | 하나(범위 정해야) | Kata kata Plus → 나중에 "Plus" 로 넓힘 |

**권고: ③.** 이유
1. 출시된 제품은 Kata kata 하나뿐이고 Tu tu 는 Play 에도 아직 없다 — 지금 할 일은 Kata kata iOS 를 빨리, 안전하게 내는 것.
2. ② 는 엔진 구조(빌드 때 한 언어)를 뒤집는 큰일이고, Kata kata 를 엔진으로 옮기는 시점이 HQ 미결이라 지금 일정에 묶으면 iOS 가 기약 없이 늦어진다.
3. ① 은 4.3(a) 조문이 정확히 금지하는 모양이고, 반려 뒤 합치기 요청을 받으면 옛 앱 업데이트까지 막혔다는 사례가 있다.
4. ③ 의 비용은 "되돌릴 수 없는 이름들을 중립으로" 정하는 것뿐 — 지금 거의 공짜.
5. **덧붙이는 조건**: Tu tu 의 iOS 는 **따로 제출하지 않는다**(시험 삼아 내 보는 것도 권하지 않음). Play 는 언어별 앱을 그대로 둬도 된다(Play 의 비슷한 정책은 이번에 확인하지 않음).
6. **(2026-12-09 고침)** 앞 판은 "Tu tu iOS 시점 = 엔진의 실행 중 언어 전환 작업 시점"이라 했다. (마) 비교 결과 ① 방식으로 합치면 엔진 전환을 기다리지 않아도 되므로, **Tu tu iOS 시점과 엔진 이전 시점을 떼어 정할 수 있다.** ② 는 엔진 이전이 끝난 뒤의 장기 형태로 둔다.

### (마) 합친 앱의 기술 가능성 — 출발 언어 × 배우는 언어 (2026-12-09)

**바탕 사실**
- 출발 언어(한국어/영어)는 Tu tu 엔진이 이미 앱 안에서 바꾸는 "화면 표시 언어"다(위 바탕 사실). 어려운 축은 **배우는 언어**(빌드 때 하나, `VITE_LANG_PACK`).
- Tu tu 화면은 Kata kata 와 **같은 다리 이름**을 쓴다 — `KataAuth`(`tutu/src/lib/account.ts:202`), `KataBilling`(`tutu/src/lib/billing.ts:60`), `KataStore`·`KataNativeTTS`(Tu tu `5b94cb7e` 읽기만). 아이폰 껍데기 하나가 두 언어판 화면을 같은 다리로 받칠 수 있다.
- 서버: Kata kata 의 kata-public(운영 중)과 Tu tu 의 `tutu/workers/tutu-public`(배포 전)이 따로(KV·OAuth 따로). Tu tu DECISIONS 13장: "Google 로그인 = 시리즈 공통 신원", "구독 상품 ID 는 공통 `plus`" — 방침은 공유인데 구현은 아직 따로.
- Apple 알림 주소는 앱마다 운영·샌드박스 각각 하나(S16) → 합친 앱의 Apple 구독 알림은 **한 서버로만** 온다.
- Apple 구독 그룹: 한 그룹 안에서는 한 번에 하나만 살 수 있다(S8b).

**비교**

| | ① 껍데기가 언어를 고르고 언어판 화면 묶음을 엶 | ② 한 화면 코드에서 언어팩을 실행 중 바꿈 |
|---|---|---|
| 구조 | 언어판마다 따로 빌드한 화면 묶음을 **모두 앱 안에 담고**, 껍데기 첫 화면(또는 설정)에서 고르면 그 묶음을 연다. 묶음마다 다른 앱 안 주소(예: `app://id/`·`app://vi/`) | 화면 한 벌에 모든 언어팩. 빌드 상수 `VITE_LANG_PACK` 과 "꺼진 기능을 빌드에서 지우기"(`tutu/vite.config.ts`)를 실행 중 분기로 바꿈 |
| 로그인 | Google·Apple 로그인은 껍데기가 한 번 받아 같은 ID 토큰을 화면에 줌. 두 서버가 각각 검증해도 같은 계정이면 uid 가 같음(`g_<sub>`/`a_<sub>`, sub 는 계정마다 고정)[추정 — Apple sub 는 같은 팀 안에서 같음]. 세션·KV 는 서버마다 따로 — 사용자 눈엔 한 번 | 서버를 합치면 한 번. 서버를 둘로 두면 ① 과 같음 |
| 구독 | **한 번 결제로 모든 언어**("Plus 하나")가 가장 단순 — 그룹 하나·상품 둘(월·연). 언어별로 팔려면 그룹이 언어마다 따로 있어야 하고(같은 그룹은 동시에 하나, S8b) 묶음은 또 다른 상품 → 복잡. 권한이 두 서버에 나뉘므로 **한 서버를 Apple 구독의 기준으로 두고 다른 서버가 묻는 길**(서버 간 호출 또는 공유 KV)이 필요. Play 는 언어판이 서로 다른 앱이라 상품도 앱마다 → Play 에서 산 Plus 를 다른 언어에서 인정하려면 같은 권한 공유 필요(Tu tu DECISIONS 13 "묶음 구독" 전제) | 같은 구독 구조. 서버를 합치면 권한 공유 문제가 사라짐 |
| 학습 기록(앱 안 저장) | 묶음마다 앱 안 주소가 다르면 localStorage·IndexedDB 가 주소별로 나뉘어 **키 충돌 없음**[추정 — WebKit 저장소가 주소(origin)별이라는 일반 동작, Apple 문장은 확인 못 함]. 언어를 오가도 각자 기록 유지. 언어 사이 공유(글자 크기·닉네임)는 껍데기를 거쳐야 함. **조건: Kata kata 첫 iOS 판부터 화면 주소에 언어 코드를 넣어 둘 것**(안 그러면 합칠 때 주소가 바뀌어 기존 기록이 안 보임) | 지금 저장 키(`kata-categories`·단어 id·사전/TTS 캐시)는 언어 구분 없는 이름 → **모든 키를 언어별로 나누기 + 기존 Kata kata 사용자 데이터 이전** 필요 |
| 서버 | kata-public·tutu-public 그대로 + 권한 공유 하나(Apple 알림 받는 서버 → 다른 서버) | 합치거나(큰 이전) 둘을 두고 화면이 언어마다 다른 서버를 부름 |
| 오프라인 | 모두 앱 안에 담으면 같음. 언어가 늘수록 앱 크기가 언어판 수만큼 늘어남(seed·그림·코드 중복) | 같음. 코드 한 벌이라 ① 보다 작음 |
| 2.5.2·4.2·4.7 | 묶음을 **앱 안에 담으면** 2.5.2 문제 없음. 새 언어 묶음을 나중에 내려받게 하면 "기능을 바꾸는 코드를 내려받아 실행"(2.5.2)에 가까워져 위험 → **언어 추가 = 앱 업데이트**. 4.7(HTML5 미니 앱)은 우리 구조의 근거로 쓰지 않음 | 2.5.2 가장 깔끔(코드 한 벌). 언어 데이터만 내려받는 것은 코드가 아니라 데이터[추정] — 그때도 4.2.3(ii) 크기 안내 |
| 4.3 | 앱 하나 → 낮음 | 낮음 |
| Play 쪽 | Play 는 언어별 앱 그대로(각 앱이 한 묶음) — 같은 화면 빌드를 그대로 씀 | Play 도 한 앱으로 갈지 따로 정해야 함 |
| 작업량 어림[추정] | 껍데기 고르기 화면·여러 묶음 담기 1~2일 + 서버 권한 공유 3~5일 + Tu tu 화면 iOS 맞춤(1장과 같은 항목, Kata kata 에서 한 것을 옮김) 2~3일 → **약 1.5~2주**(Tu tu iOS 때) | 엔진 실행 중 전환(빌드 상수·꺼진 기능·캐시 키 언어 코드)·저장 키 분리·데이터 이전·서버 통합 + **Kata kata 를 엔진으로 옮기기(HQ 미결)가 먼저** → **수 주~두 달** |

**(마) 결론**
- 둘 다 기술적으로 된다. **합칠 때는 ① 을 권한다** — 엔진 이전을 기다리지 않고, 저장 키 충돌이 화면 주소 분리로 사라지며, 새로 만들 것은 서버 사이 권한 공유 하나다.
- ② 는 엔진 이전이 끝난 뒤의 장기 형태. ① 로 낸 뒤 ② 로 옮길 때는 같은 앱 업데이트라 심사·번들 문제는 없고, 주소별로 나뉜 기록을 한 화면으로 모으는 이전이 필요하다.
- 구독은 **"Plus 하나 = 모든 언어"** 권고(HQ·아르가님 결정). 언어별 구독은 Apple 그룹 구조상 그룹이 언어 수만큼 늘어나 복잡하다.
- **지금(Kata kata iOS 첫 판) 해 둘 것 두 가지**: 껍데기 화면 주소에 언어 코드(`app://id/` 류), 다리 이름은 지금 그대로(`Kata*` — Tu tu 도 같은 이름).

---

## 9. 출처 표 (S1~S19 는 2026-12-08, S20~S27 은 2026-12-09 확인)

### 9-1. 자비스 덧붙임(2026-12-08 23:05) "아직 확인하지 못한 것" 1~8 판정

| # | 질문 | 판정 | 내용(원문) | 출처 |
|---|---|---|---|---|
| 1 | 번들 ID 를 등록 뒤 바꿀 수 없나 | **[확인함]** (긴 페이지라 요약 추출로 읽음 — 제출 전 원문 재확인) | "You can't change this property after you upload a build." — 기준은 **빌드 업로드**. SKU 는 "You can't change the SKU after you add the app to your account." App ID 등록 페이지(Certificates, Identifiers)에는 번들 ID 변경 금지 문장이 없다 | S6 |
| 2 | 맞춤 소개 페이지(Custom Product Pages) 지금 조건 | **[확인함]** · 이름·부제 변경 가능 여부는 [확인 못 함] | "You can publish up to 70 additional versions of your product page" · "Vary the screenshots, promotional text, and/or app previews" · "Custom product pages can also appear in relevant search results." · "You can also assign keywords to your custom product page" · 딥링크 지정 가능 · "Any metadata included in your custom product pages must be submitted for review … independent of an app update." 키워드는 최신 승인 버전의 키워드에서 고르며 승인·공개 뒤 검색됨(도움말, 요약 추출) | S20 |
| 3 | 심사 시간 공식 수치 | **[확인함]** | "App Review works around the clock, typically reviewing at least 50% of submissions in less than 24 hours and 90% in less than 48 hours." | S21 |
| 4 | 개인 가입 계정으로 App Store Connect API 키·Codemagic 연결 | **[확인 못 함]** — 개인 가입을 직접 말한 문장 없음. **[추정] 가능** | 팀 키: "To generate team keys, you must have an Admin account"(문서) / 도움말은 "Account Holder or Admin"(요약 추출). 개인 키는 "aren't able to use Provisioning endpoints, access sales-and-finance, or notaryTool" → Codemagic 의 자동 서명(인증서·프로파일을 API 키로 가져옴)에는 **팀 키**가 필요[추정]. 개인 가입 계정의 유일한 사용자는 Account Holder 이므로 팀 키를 만들 수 있을 것[추정]. Codemagic 문서는 "App Manager" 권한 키를 권하고 개인 가입은 언급 없음(S27, 업체 문서). 맥 직접 빌드면 필요 없음 | S22, S27 |
| 5 | WKWebView 안 Google 로그인이 막히나, 권장 방식 | **[확인함]** (2026-12-08) | "A developer must not direct a Google OAuth 2.0 authorization request to an embedded user-agent under the developer's control." iOS 는 Google Sign-In for iOS·AppAuth·SFSafariViewController(3장) | S14a, S14b |
| 6 | 한국 제3자 결제 제도가 우리에게 의미 있나 | **[확인함] — 의미 없음** | 수수료 "Apple will charge a 26% commission on the price paid by the user" · "submit a separate app binary … distributed on the App Store solely in South Korea" · "cannot be used in the same app with Apple's in-app purchase system" · "can only be assigned to a bundle ID that has not yet been published" · PSP 는 KCP·Inicis·Toss·NICE 중 하나, 매월 보고. Small Business Program 일 때의 율은 문서에 없음 [확인 못 함]. → 기본 15%(SBP)보다 비싸고, 한국 전용 앱을 따로 둬야 해서 쓰지 않는다 | S23 |
| 7 | 4.3(a) 가 언어별 학습 앱 시리즈에 실제로 적용된 사례 | **[확인 못 함] — Apple 은 개별 반려 사례를 공개하지 않음.** [사례]만 있음 | 조문 예시는 도시·지역·스포츠 팀·대학(언어별은 예시에 없음, S1). 개발자 본인 보고: 50개 언어 낱말카드 앱 중 하나 4.3(a) 반려(포럼 794830, 2025-07), 같은 UI·다른 언어 학습 앱 4.3 반려(ozuit 블로그 2022-07). 8장 (가) | S1, [사례] |
| 8 | 개인 가입일 때 한국 앱 페이지에 무엇이 보이나 | **판매자·표시 항목 [확인함]**, 상호 표시는 **[확인 못 함]** | "If you are a sole proprietor/single-person business, you must join as an individual and your legal name will appear as the seller." 한국 표시 정보: 개인 = 이메일·사업자등록번호(BRN), 조직 = 회사 이름·이메일·전화·BRN(요약 추출로 읽음). 유료 앱 계약 후 세금 양식의 BRN 이 자동 표시. 상호("Naruve Studio")를 넣는 칸·표시 여부는 문서에 없음 | S24, S25 |

**자비스가 이미 확인한 것(다시 찾지 않고 출처만 옮김, 2026-12-08 자비스 확인)**
- 가입 형태(개인사업자 = 개인 가입, 조직은 법인·DBA 불가, 개인 판매자 = 법적 이름, 개인 → 조직 변환은 Apple 문의): S24(`https://developer.apple.com/kr/help/account/membership/program-enrollment/`), S9b(D-U-N-S). 국내 개인 블로그 1건은 "개인사업자도 D-U-N-S 로 조직 가입됨"이라 함 — 공식 안내와 어긋남, 재현 여부 모름([사례]).
- 지금 계정 상태: Apple Developer Agreement 동의(2026-12-08, 무료 등록), 유료 미가입, 계정 지역 United States → 대한민국 변경 진행 중(아르가님).
- 비용: 연 99 USD(`https://developer.apple.com/programs/whats-included/`), 수수료 30%·Small Business Program 15%(S8a).
- 지침 조항 4.2·4.2.2·4.2.3·4.3(a)·4.8·3.1.1·5.1.1(v)·2.5.2·4.7: S1.
- 한국 사업자 정보 표시: S25.
- 앱 이름은 새 버전에서 바꿀 수 있음: S6.

| # | 문서 | 주소 | 쓴 곳 |
|---|---|---|---|
| S1 | App Store Review Guidelines (Last Updated October 16, 2026) — 2.1, 2.3.7, 2.3.8, 2.5.2, 2.5.6, 3.1.1, 3.1.1(a), 3.1.2(a), 3.1.3(b), 4.1, 4.2, 4.2.2, 4.2.3, 4.2.6, 4.3(a)(b), 4.7, 4.8, 5.1.1(i)(v), 5.1.2(i) | https://developer.apple.com/app-store/review/guidelines/ | 0·1·2·3·4·6·8장 |
| S2 | App Store Server API (개요·JWT·샌드박스 주소) | https://developer.apple.com/documentation/appstoreserverapi (본문은 .json 판으로 읽음) | 2장 |
| S2b | Get All Subscription Statuses | https://developer.apple.com/documentation/appstoreserverapi/get-all-subscription-statuses | 2장 |
| S3 | appAccountToken(_:) | https://developer.apple.com/documentation/storekit/product/purchaseoption/appaccounttoken(_:) | 2장 |
| S3b | Transaction.currentEntitlements | https://developer.apple.com/documentation/storekit/transaction/currententitlements | 2장 |
| S3c | AppStore.sync() | https://developer.apple.com/documentation/storekit/appstore/sync() | 2장 |
| S4 | Offering account deletion in your app | https://developer.apple.com/support/offering-account-deletion-in-your-app/ | 6장 |
| S5 | App privacy details | https://developer.apple.com/app-store/app-privacy-details/ | 6장 |
| S6 | App Store Connect Help — App information | https://developer.apple.com/help/app-store-connect/reference/app-information | 8장 (요약만 읽음) |
| S7 | Offer auto-renewable subscriptions | https://developer.apple.com/help/app-store-connect/manage-subscriptions/offer-auto-renewable-subscriptions | 2·8장 (요약만 읽음) |
| S8a | App Store Small Business Program | https://developer.apple.com/app-store/small-business-program/ | 2·7장 |
| S8b | Auto-renewable subscriptions (수수료·그룹) | https://developer.apple.com/app-store/subscriptions/ | 2·7·8장 |
| S9 | Apple Developer Program 등록 | https://developer.apple.com/programs/enroll/ | 0·7장 |
| S9b | D-U-N-S Number | https://developer.apple.com/support/D-U-N-S/ | 7장 |
| S10 | Overview of app transfer | https://developer.apple.com/help/app-store-connect/transfer-an-app/overview-of-app-transfer | 8장 (요약만 읽음) |
| S10b | App transfer criteria | https://developer.apple.com/help/app-store-connect/transfer-an-app/app-transfer-criteria | 2·8장 |
| S12 | Xcode Cloud | https://developer.apple.com/xcode-cloud/ | 0·7장 |
| S13 | Codemagic 요금(업체 페이지, 공식 Apple 아님) | https://codemagic.io/pricing/ | 0·7장 |
| S14a | Google OAuth 2.0 Policies (2026-08-05 수정) | https://developers.google.com/identity/protocols/oauth2/policies | 1·3장 |
| S14b | Google OAuth 2.0 for native/desktop apps | https://developers.google.com/identity/protocols/oauth2/native-app | 3장 |
| S15 | App Store Server Notifications — notificationType | https://developer.apple.com/documentation/appstoreservernotifications/notificationtype | 2장 |
| S16 | Enabling / Responding to App Store Server Notifications | https://developer.apple.com/documentation/appstoreservernotifications/enabling-app-store-server-notifications · .../responding-to-app-store-server-notifications | 2장 |
| S17 | AVAudioSession.Category.playback | https://developer.apple.com/documentation/avfaudio/avaudiosession/category-swift.struct/playback | 5장 |
| S18 | HIG — Sign in with Apple | https://developer.apple.com/design/human-interface-guidelines/sign-in-with-apple | 1·3장 |
| S19 | 5.1.1(v) Account deletion (App Review 도움말) · Sign in with Apple REST API revoke tokens | https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion · https://developer.apple.com/documentation/signinwithapplerestapi/revoke-tokens | 2·3·6장 |
| S20 | Custom product pages · 도움말 Configure multiple product page versions (2026-12-09) | https://developer.apple.com/app-store/custom-product-pages/ · https://developer.apple.com/help/app-store-connect/create-custom-product-pages/configure-multiple-product-page-versions (도움말은 요약 추출) | 8장·9-1 |
| S21 | App Review (2026-12-09) | https://developer.apple.com/distribute/app-review/ | 0장·9-1 |
| S22 | Creating API keys for App Store Connect API · 도움말 App Store Connect API (2026-12-09) | https://developer.apple.com/documentation/appstoreconnectapi/creating-api-keys-for-app-store-connect-api (.json 판으로 읽음) · https://developer.apple.com/help/app-store-connect/get-started/app-store-connect-api (뒷부분 요약 추출) | 0장·9-1 |
| S23 | Distributing apps using a third-party payment provider in South Korea (StoreKit External Purchase Entitlement) (2026-12-09) | https://developer.apple.com/support/storekit-external-entitlement-kr/ | 0장·9-1 |
| S24 | Program enrollment (2026-12-09 영문판 다시 읽음, 자비스는 한국어판 2026-12-08) | https://developer.apple.com/help/account/membership/program-enrollment/ · https://developer.apple.com/kr/help/account/membership/program-enrollment/ | 0·7장·9-1 |
| S25 | Manage Korea compliance information (2026-12-09, 뒷부분 요약 추출) | https://developer.apple.com/help/app-store-connect/manage-compliance-information/manage-korea-compliance-information | 0·7장·9-1 |
| S26 | Gemini API 이용 정책 — Abuse monitoring (Google, 날짜 표시 없음. HQ 2026-12-07·Tu tu 2026-12-08 확인, 이번에 다시 열지 않음) | https://ai.google.dev/gemini-api/docs/usage-policies → https://aistudio.google.com/docs/usage-policies | 0·6장 |
| S27 | Codemagic — Signing iOS apps (업체 문서, 공식 Apple 아님, "last updated August 26, 2026") | https://docs.codemagic.io/yaml-code-signing/signing-ios/ | 9-1 |

**[사례] 출처(공식 근거 아님)**: Apple Developer Forums 794830·826833·85411·850731·835821·812889·859423 (https://developer.apple.com/forums/thread/<번호>), ozuit 블로그 2022-07-22, Adobe AIR 포럼 2018-07, App Store 목록(Nemo id487077174, Bravolol developer id449112802, Innovative Language id668386019).

**확인 못 한 것**
- 구독 상태 값 2·3·5의 정확한 뜻(S2b 에 1·4만 보임).
- 상품 ID 를 지운 뒤 다시 쓸 수 있는지.
- 앱 이름을 바꿔도 구독이 그대로라는 공식 문구(구조상 추정).
- `AVSpeechSynthesizer` 의 id-ID 음성 기본 포함 여부, WKWebView 안 `webkitSpeechRecognition` 동작.
- D-U-N-S 로 조직 가입이 실제로 되는지(공식 안내는 개인사업자 = 개인 가입, 아르가님이 시도 예정).
- 개인 가입일 때 한국 앱 페이지에 상호가 보이는지(9-1 의 8번).
- 개인 가입 계정의 API 키·Codemagic 연결(9-1 의 4번, [추정] 가능).
- 맞춤 소개 페이지마다 앱 이름·부제를 달리할 수 있는지(9-1 의 2번).
- 한국 외부 결제 권한의 Small Business Program 율(9-1 의 6번 — 쓰지 않으므로 영향 없음).
- WKWebView 저장소가 앱 안 주소(origin)별로 나뉜다는 Apple 문장((마) ① 의 키 충돌 없음 근거, 일반 동작으로 [추정]).
- ~~Google Gemini API 쪽 데이터 보관 기간~~ → 2026-12-09 정정: 확인돼 있음(S26, 6-3).
- Google Play 의 비슷한 "반복 콘텐츠" 정책.
- 2023년 이후 새로 승인된 언어별 시리즈 사례.
- App Store Connect 도움말 일부(S6·S7·S10)는 페이지 본문 대신 요약만 읽음 — 제출 전 원문 재확인 권장.
