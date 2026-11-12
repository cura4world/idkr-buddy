# HANDOFF — 지금 어디까지 왔나

세션을 시작하면 `CLAUDE.md` → `DECISIONS.md` → 이 파일 순서로 읽는다. 이 파일은 **세션을 끝낼 때마다** 고친다.
상세한 기술 기록은 저장소 밖 개발 요약 `../kata-kata-dev-summary.md`(로컬 파일, 이 저장소에는 없음)가 정본이다. 여기에는 복제하지 않는다.

마지막 갱신: 2026-11-12 (정책 주소를 naruve.app 으로 변경, 다음 할 일 7번)

## 공개판(Google Play) 준비 — 2026-11-10, 브랜치 `release/public`

- 공개판 출시 준비 코드가 `release/public` 브랜치에 있습니다(아직 `main` 에 병합 전). 문서는 `docs/release/`:
  `01-brief` → `02-prd` → `03-architecture` → `04-stories` → `05-arga-checklist`(사용자가 직접 할 콘솔 설정) → `06-store-listing` → `07-data-safety`.
- 구조: 같은 웹 앱 + 새 스토어 앱(`app.naruve.katakata`, `.github/workflows/build-store.yml`). 스토어 앱은
  `window.KataStore` 로만 구분하며(`src/lib/platform.ts`), 바뀐 동작은 대부분 스토어 앱일 때만 켜진다.
  서버는 새 Worker `workers/kata-public/`(kata-sermon 과 분리). 상세는 `03-architecture.md`.
- 스토어 빌드는 서명 키 없이 디버그 컴파일까지 Actions 에서 확인됨. 서명 AAB 는 업로드 키 등록 뒤.
- 2026-11-10 밤: 작업을 보지 않은 별도 검토자의 지적(한도 경합, 범용 대리 창구, 구매 알림 유실 등)을
  반영함. 처리 표는 `docs/release/04-stories.md` 맨 아래 "검토 반영". 서버 자동 테스트 8개 통과.
- 요금·한도·Plus 혜택은 2026-11-10 **확정**. 값은 저장소 밖 결정 문서(Claude Docs "Kata kata 출시 결정 정리")의
  "무료와 Plus" 표가 정본이고, 코드에서는 Worker 변수 `LIMITS_JSON`, `src/lib/plusCopy.ts` 로 맞춘다.
  Plus 하루/한 달: 이야기 5/60, 회화집 만들기 3/30, 긴 읽기 5/50, 사전(처음 찾는 단어, 숨김) 50/400. 7일 체험은 절반.
- 2026-11-10 화면 시안 완료(Claude Design 캔버스): 홈, 내 단어장, 단어장 폴더·안(색연필 예문 그림), 카드·퀴즈,
  게임방·게임 7종, 내 정보, 이야기, 회화집(만들기 난이도 하/중/상), 인도네시아 이해·지도, 구독 화면.
  화면별 결정은 위 결정 문서에 있다.
- **2026-11-11 새벽: 시안을 코드로 모두 옮김(BMAD, `docs/release/08-polish-stories.md` S40~S57).** 작업을 보지 않은
  검토자의 QA(`09-qa-report.md`) 18건 중 17건 처리. 사용자는 **미리보기 APK**(프리릴리스 `preview-latest`,
  패키지 `app.naruve.katakata.preview`, 웹 파일을 APK 안에 담아 지금 앱과 데이터 분리)로 출시 전 마지막 검사를 한다.
  왼쪽 가장자리 "미리보기" 탭에서 등급 전환·Gemini 키 입력.
  - 단어장 41권(공개 01~34 3,005단어 + 성경과 신앙 35~41 550단어, staff 만), 색연필 그림 3,005장(공개 34권 전부).
  - 회화집 공개 14개 폴더 86장면 + 교회와 신앙 8(staff), 난이도 하/중/상. 게임 7종. 글꼴은 앱 안에 담음.
  - 서버(Worker kata-public) 한도 코드는 테스트 16개 통과, **Cloudflare 에 아직 배포 안 함**.
  - 지도 사진: Actions(`map-photos.yml`)가 위키미디어에서 자동 선택. 식민지 시대 기록 사진은 화면에서 뺌.
    136곳 중 85곳만 사진 있음 — **사용자 확인 필요**.
  - 사용자 판단 대기: 회화 옛 장면 길이(12~16줄), 구어 은어 단어, 이슬람 생활 예문 7줄, 그림 일부(빈 국기봉·모스크 돔 등).
- **2026-11-11 낮: 사용자 폰 검사 1차 반영.**
  - 글자 기준을 예전 95% 크기(15.2px)로 바꿔 모든 판의 100% 로 삼음(`fontScale.ts`, `main` 에도 같은 내용). 저장된 단계는 같은 크기로 한 칸 옮김.
  - 단어장·회화집·이야기·이해·게임 7종·내 정보 글자 한 단계 작게, 이야기 하/중/상은 두 단계. 홈 "관용구" 같은 문장 종류 꼬리표 뺌.
  - 하단 탭을 카드·퀴즈·게임 진행·지도를 뺀 모든 공개판 화면에 표시(하위 화면은 속한 탭에 불, 누르면 그 탭 첫 화면).
  - 미리보기: 등급 기본값 관리자, 패널에 "키 확인" 버튼(구글 오류 이유 표시), AI 오류 안내에 코드 표시.
    사용자 Gemini 키가 미리보기에서 동작하지 않는다는 보고 — 원인 미확정(후보: 키의 웹사이트 제한, 붙여 넣기 오류). "키 확인" 결과를 받아 정한다.

## 지금 어디까지

- 인도네시아어–한국어 학습 PWA. 단어장, 사전, 이야기, 뉴스, 묵상, 기도, 성경 읽기(낭독), 설교문, 회화집, 게임, Medali(점수·훈장).
- 사용자는 개발자 본인과 아내 2명. 폰의 WebView 껍데기 APK가 GitHub Pages(`https://cura4world.github.io/idkr-buddy/`)의 앱을 불러온다. 코드 수정은 `main` push와 Pages 배포만으로 두 폰에 반영된다.
- 회원키(KK-…) + 기기번호 방식의 회원판이 있다. 관리자판·회원판·공개판은 `src/lib/access.ts` 참고.
- **보안 작업 진행 중, 상세는 저장소 밖 security-plan 파일.**
- 최근 코드 작업: AI 모델 교체(음성·뉴스), 설교문 QT 렌더러, 책·장 선택 목록 글자 크기 통일. 상세는 `DECISIONS.md`.
- 폰에서 눈으로 확인하는 항목이 남은 작업은 개발 요약의 "남은 작업" 표를 본다.

## 다음 할 일

0. **사용자 폰 검사(미리보기 APK) 결과를 받아 고친다.** 출시는 완성품으로 한다(2026-11-10 결정). 목표 이번 주, 급하면 다음 주.
   아직 안 한 것: 공용 음성 서버 캐시와 사전 미리 채우기(결정 문서), Worker 배포, 성경과 신앙 35~41권 그림, `public/guide.html` 외부 글꼴.
1. 보안 작업을 마무리한다(순서와 승인은 저장소 밖 security-plan 파일을 따른다). 끝나기 전에는 공개 **배포**를 진행하지 않는다(준비 작업은 `release/public` 에서 진행됨).
2. `docs/release/05-arga-checklist.md` 의 콘솔 설정 → `release/public` 를 `main` 에 병합 → 내부 테스트 트랙.
3. 관리자판 APK 빌드(`build-apk.yml`)의 `android-actions/setup-android@v3` 가 2026-11 러너에서 실패한다(스토어 빌드에서 확인). 다음 APK 재빌드 전에 `build-store.yml` 처럼 러너의 SDK 를 쓰도록 바꾼다.
4. 재사용 가능한 사전·읽기·캐시·게임 자산 목록 갱신.
5. 개발 요약의 "남은 작업" 표에서 우선순위를 다시 정한다.
6. **[대기 — HQ 요청 2026-11-11, Arga 승인 전 착수 금지]** 공개판 출시 전 추가 작업. 승인된 단계부터 `release/public` 에서 진행하고, 파일별로 커밋하며, 단계가 끝날 때마다 이 파일을 갱신한다.
   - 6-1 오류 신고(출시판 포함): 회화 문장·예문·단어 옆 신고 버튼(어색해요 / 뜻이 틀려요 / 기타 메모). 전송 항목은 ID·원문·사유·메모·앱 버전·시각이며 개인정보는 보내지 않는다. 수신은 기존 Worker 엔드포인트 추가 또는 새 Worker 중 하나로 정하고 이유를 `DECISIONS.md` 에 적는다. 기기당 횟수 제한을 두고, 오프라인이면 쌓아 두었다가 연결될 때 보낸다. Play 개인정보 처리방침·데이터 보안 양식에 추가할 항목을 보고한다.
   - 6-2 콘텐츠 검수: 회화집 전체를 Claude로 교차 검수하는 스크립트(자연스러움·격식 수준·뜻 일치). 결과는 "문제 없음 / 수정 제안 / 원어민 확인 필요" 보고서로 남기고 자동으로 고치지 않는다. 단어장은 뜻이 여러 개인 단어만 같은 방식으로 확인한다.
   - 6-3 다른 언어판 준비(조사·계획만, 출시판 코드는 바꾸지 않음): 인도네시아어 고정 지점 목록(언어 코드, TTS, 표제어 소문자 규칙, 지도·생활 정보 등), 설정 하나로 언어를 바꾸는 구조안과 작업량을 `docs/multilang-plan.md` 로 쓴다. 태국어 단어 분리, 베트남어 성조 부호 검색, 독일어 명사 대문자 주의점을 포함한다.
   - 6-4 출시 기준 점검(HQ 기술 기준 2026-11-05): 인터넷 없이 첫 화면과 핵심 학습 기능이 되는지 확인한다. 스토어 APK가 Pages를 불러오는 껍데기인지 웹 파일을 담은 방식인지 보고하고, 껍데기면 Capacitor 전환 필요 여부와 작업량을 의견으로 낸다(iOS 고려).
   - 6-배경 (HQ 대화 2026-11-11, 기록만 — 코드 변경 없음)
     - Arga 결정: 오류 신고(6-1)는 첫 업데이트로 미루지 않고 이번 공개판에 넣는다. 공개판에서 기독교 관련 콘텐츠는 모두 뺐다. 검수는 사람이 몇 개 골라 보는 방식을 쓰지 않고, Gemini로 만든 콘텐츠를 다른 모델(Claude)로 교차 검수한다 — 단어는 AI 교차 검수로 충분, 회화(단어 예문 포함)는 원어민 확인 필요.
     - 결정(2026-11-11 저녁, Arga): iOS는 인도네시아어판 Google Play 등록 직후 바로 진행한다("1년 안" 구상은 폐기) — Mac 없이 Codemagic 클라우드 빌드 + TestFlight + 시험용 아이폰(곧 준비)으로 확인한 뒤 빠르게 출시. 클라우드 빌드는 Capacitor 프로젝트여야 하므로 6-4 결과가 이 판단에 직접 들어간다. 다른 언어판은 지금 틀을 다시 쓰고 콘텐츠만 바꾸는 방식이며, HQ 제안은 인도네시아어판 반응을 본 뒤 베트남어를 첫 후보로(경쟁 적음, 띄어쓰기 문제 없음). 그래서 6-3은 계획만 세운다(Arga 확정: 인도네시아어판 출시 전에는 조사·계획만, 언어팩 엔진은 출시 후 베트남어판 전에 만든다).
     - HQ가 짚은 위험(6-4 점검 때 함께 확인·보고): ① 회화집 구독 화면 — Play에서 디지털 콘텐츠 구독은 Google Play 결제(iOS는 Apple 인앱 결제)를 써야 하므로 지금 구조를 보고. ② Apple 심사 기준으로 회원키 잠금 해제와 사용자 Gemini API 키 직접 입력은 반려 위험이 큼 — 회원키는 공개판에서 이미 숨김, Gemini 키 입력 칸이 공개판에서 어떻게 되어 있는지만 확인. → 확인됨(2026-11-11): 설정의 Gemini·Claude 키 칸은 관리자판(isAdminUI)에서만 보이고, 스토어 앱은 getEdition()이 "public"으로 고정되어 보이지 않는다. 공개판은 사용자가 키를 넣지 않고 kata-public Worker가 Google 로그인 세션으로 대리 호출한다(Arga 결정).
     - HQ 권장 순서: 6-4 → 6-1 → 6-2 → 6-3. 6-4 결과(껍데기 APK 여부)가 Play 출시 방식과 신고 기능의 오프라인 저장 방식을 함께 정한다.
    - 공통 기반(Arga 확정, 2026-11-11): Google 로그인으로 시리즈 앱(다른 언어판) 사이에서 같은 사람을 알아보고 기존 사용자에게 혜택을 줄 수 있게 한다. 구독 상품 ID는 언어 이름 없는 공통 `plus`(월간·연간) — Play 상품 ID는 바꾸거나 다시 쓸 수 없으므로 언어별 이름을 쓰지 않는다. iOS가 Play 등록 직후로 당겨져, 6-4의 Capacitor 전환 판단이 iOS 작업의 첫 단계가 된다.
7. **[2026-11-12 Arga 확인 후 착수·반영 완료(`release/public`, push 안 함) — 남은 것: 시행일 칸, HQ 게시]** 공개판 정책 주소를 naruve.app 으로 변경(HQ 결정 `decisions/2026-11-12-naruve-studio-site-content.md` 7항, `business-info-display.md`, `public-contact-info.md`).
   - 결과: 정책 주소는 끝에 `/` 가 붙은 `https://naruve.app/apps/kata-kata/{privacy,terms,delete}/`(`platform.ts`). 정책 페이지 안 링크는 절대 경로. `privacy.html` 은 주소 없이 보호책임자(박창홍)·support@naruve.app·"Naruve Studio · 사업자등록번호 216-09-73358" 만. `terms.html` 끝에 `#business-info` "사업자 정보" 칸(주소는 `naruve-hq/COMPANY.md` 1절의 한글·영문 표기). 앱 `내 정보` 바닥에 "사업자 정보" 링크(`BUSINESS_INFO_URL`). 05 체크리스트 0번 빈칸은 채움, **`[시행일]`·`[effective date]` 만 남김(HQ 게시 날짜로 정함, privacy·terms 두 파일 4곳).**
   - 아래는 착수 전 메모(기록용):
   - 7-1 새 주소: 개인정보처리방침 `https://naruve.app/apps/kata-kata/privacy` · 계정 삭제 `https://naruve.app/apps/kata-kata/delete` · 약관을 공개 주소로 둘 경우 `https://naruve.app/apps/kata-kata/terms`. `cura4world.github.io/idkr-buddy/…` 주소는 정책 링크로 쓰지 않는다.
   - 7-2 바꿀 곳(2026-11-12 조사, 아직 안 바꿈): `docs/release/05-arga-checklist.md` 49행(3-1 OAuth 동의 화면)·97행·103행(7절), `docs/release/07-data-safety.md` 15행(+13행 문구), `docs/release/06-store-listing.md` 55행(웹사이트 안내), 앱 안 정책 링크 `src/lib/platform.ts` 83~86행(`POLICY_BASE`·`PRIVACY_URL`·`TERMS_URL`·`DELETE_ACCOUNT_URL`, 지금 `…/privacy.html` 꼴). 착수 때 `PRIVACY_URL`·`TERMS_URL`·`DELETE_ACCOUNT_URL` 을 쓰는 화면을 다시 찾아 확인하고, 옛 주소가 남았는지 없어야 정상인 검색을 한 번 더 한다.
   - 7-3 안 바꾸는 곳: 웹 앱 자체 주소(`CLAUDE.md`·`HANDOFF.md`·`03-architecture.md`·워크플로의 `cura4world.github.io/idkr-buddy/`)는 정책 주소가 아니라 앱을 불러오는 주소이므로 이번 변경 대상이 아니다.
   - 7-4 `public/privacy.html`·`terms.html`·`delete-account.html` 은 이 저장소의 정본. 실제 게시는 HQ 가 `naruve-ganada` 의 `docs/apps/kata-kata/` 에 같은 내용으로 한다. 05 체크리스트 0번의 빈칸을 채운 최종본이 나오면 HQ 에 알린다. 사업자 정보 정본은 HQ `COMPANY.md` 1절, 주소 칸은 HQ 와 상의. 정책 페이지 안의 상대 링크(`delete-account.html`·`privacy.html`)는 게시 경로(`/delete`·`/privacy`)와 달라지므로 게시 방식을 HQ 와 맞출 때 함께 정한다.
   - 7-5 소속 묶음 이름이 Naruve Voca → **Naruve Dict** 로 바뀜(HQ `decisions/2026-11-12-naruve-dict.md`, 코드 변경 없음). 베트남어·태국어·캄보디아어 사전의 임시 이름은 이 프로젝트 기록에 **없음**(`DECISIONS.md` 13장에 언어판 후보 베트남어·태국어·캄보디아어·몽골어만 있고 이름은 없다) → HQ 에 그대로 회신.

## 출시까지 남은 것

목표: **Google Play 출시** (조직 개발자 계정, 비공개 테스트 요건 없음).

출시 전 필수:

- 보안 작업 완료(위 참고).
- 공개판의 법적·계정·API 구조 결정: 개인정보처리방침과 약관, 사용자 계정 방식, 공개 사용자가 개발자의 Gemini 키를 쓰지 않는 구조(사용자별 한도 또는 사용자 키), 성경 낭독·설교문 같은 비공개 콘텐츠를 공개판에서 어떻게 보이게 할지.
- Play Console 요건: 개인정보처리방침 주소, 데이터 보안 양식, 콘텐츠 등급, 대상 연령, 스토어 설명과 스크린샷.

**2026-11-10 결정**: 아래 A 안(웹뷰 껍데기를 AAB로)을 택했다. 패키지는 새로 `app.naruve.katakata`,
기존 `io.github.cura4world.twa` 는 관리자판·회원판으로 그대로 둔다. Google 로그인 필수, 전 세계·한국어 화면,
뉴스 제외. 상세는 `docs/release/`.

Play에 올리는 방법 (당시 후보 — 기록용):

| 방법 | 내용 | 장단점 |
|---|---|---|
| A. 기존 WebView 껍데기를 AAB로 | `build-apk.yml`에 `bundleRelease`를 더해 AAB를 만들고 Play App Signing으로 올린다 | 네이티브 TTS(`AndroidTTS`)·마이크·파일 선택·S펜이 그대로 동작한다. 단순 웹뷰 앱은 "최소 기능" 심사에서 지적될 수 있다 |
| B. TWA (Bubblewrap / PWABuilder) | 지금 PWA를 신뢰 웹 활동으로 감싼다 | 심사에 유리하나, `AndroidTTS`·S펜 가로채기 같은 네이티브 통로가 없어진다. 주소가 `github.io/idkr-buddy/`(하위 경로)라서 `/.well-known/assetlinks.json`을 도메인 루트에 둘 수 없다 → 사용자 사이트 저장소(`cura4world.github.io`)나 커스텀 도메인이 필요하다 |

세부 결정(A/B, 도메인, 패키지 이름 `io.github.cura4world.twa` 유지 여부, 업로드 키)은 출시 준비 단계에서 정한다.

## 참고 파일

- `CLAUDE.md` — 작업 규칙과 세션 종료 루틴
- `DECISIONS.md` — 설계 배경과 사고 기록
- `../kata-kata-dev-summary.md` — 개발 요약(저장소 밖, 로컬)
