# idkr-buddy (Kata kata) 작업 규칙

인도네시아어–한국어 학습 PWA. 사용자는 개발자 본인과 아내 2명뿐이며 같은 Gemini API 키를 공유합니다.

## 세션 시작 시 (매번)

1. **이 파일(`CLAUDE.md`) 전체를 먼저 읽는다.** 아래 규칙은 사용자가 프롬프트에 다시 적지 않아도 항상 유효하다. 프롬프트에 언급이 없다는 것이 규칙의 예외를 뜻하지 않는다.
2. **`DECISIONS.md`를 함께 읽는다.** 설계 배경·과거 사고 기록·왜 그렇게 되어 있는지가 거기 있다. 기존 구조를 바꾸려 하거나 "이건 왜 이렇게 되어 있지?" 싶은 지점이 나오면 반드시 확인한다.
3. 단어장(`data/categories/*.csv`) 관련 작업이면 **`data/WORDLIST-PLAN.md`를 먼저 읽는다.** 목표 개수·CSV 형식·분류 원칙이 거기 있다.
4. 사용자는 **목회를 하며 주로 폰에서** 작업을 확인한다. 코드베이스를 직접 읽지 않으므로, 보고는 무엇이 어떻게 바뀌었는지 한국어로 분명하게 쓴다.
5. 규칙끼리 충돌하거나 판단이 갈리면 **임의로 정하지 말고 먼저 묻는다.**
6. **작업을 시작하기 전에 `node scripts/csv-to-seed.js` 를 한 번 돌린다.** `src/data/seed.json` 은 저장소에 없는 생성 파일(`.gitignore` 대상)이라, 만들지 않으면 `npx tsc --noEmit` 과 `npm run dev` 가 모듈을 찾지 못해 실패한다.

| 항목 | 값 |
|---|---|
| 스택 | React + TypeScript + Tailwind + shadcn/ui + Vite |
| 라우터 | react-router-dom, `basename="/idkr-buddy"` |
| 배포 | GitHub Actions → GitHub Pages |
| 배포 URL | https://cura4world.github.io/idkr-buddy/ |
| Android | 관리자판·회원판은 WebView 껍데기 APK (내용은 GitHub Pages에서 로드). 공개판 미리보기 APK(`build-preview.yml`)는 웹 파일을 APK 안에 담아 따로 열림 |
| AI | Gemini API (텍스트/이미지/TTS/검색 그라운딩), 유료 키 |
| 오디오 | Cloudflare R2 (성경 낭독 mp3 1,189장) |

## 배포 방식
- 이 프로젝트는 웹(폰) Claude Code 환경에서 작업합니다.
- 코드 수정 후 별도 언급 없이 **항상 자동으로 `main` 브랜치에 push까지 완료**합니다.
- GitHub Actions가 `main` push 시 자동으로 빌드·배포(GitHub Pages)합니다.
- **앱에 보이는 변경은 `release/public` 에도 별도 언급 없이 올린다(2026-11-16 사용자 지시).** 공개판 미리보기 APK(`build-preview.yml`)는
  `release/public` push 때만 빌드되므로, `main` 에만 올리면 미리보기 앱에는 아무 변화가 없다. 순서는
  ① `main` push·배포 확인 → ② `release/public` 최신을 받아 이번 커밋을 cherry-pick(`release/public` 에만 있는 커밋은 그대로 둠, 강제 push 금지)
  → ③ 검증 명령 통과 뒤 push → ④ 미리보기 빌드 결과 확인. 문서(`DECISIONS.md`·`HANDOFF.md`)가 충돌하면 그 커밋만 빼고 `main` 에 기록이 있음을 보고에 적는다.
  PC 에 S21 이 연결돼 있으면 미리보기 APK 를 받아 덮어 설치까지 한다(`gh run download <실행> -n kata-kata-preview-apk` → `adb install -r`).
- **세션이 다른 브랜치로 지정되어 있어 `main`에 push할 수 없다면, 작업을 시작하기 전에 먼저 알린다.** 브랜치에만 올리면 배포가 돌지 않아 사용자 앱에는 아무 변화가 없다. 작업을 끝낸 뒤 통보하는 것은 늦다(사용자가 이미 완료로 여긴 뒤다).
- **push 후에는 배포 워크플로가 끝날 때까지 확인하고 최종 결과를 보고한다.** push 성공은 배포 성공이 아니다.
- **APK는 껍데기**라 코드 수정은 앱 재실행만으로 두 폰 모두 반영됩니다.
- APK 재빌드가 필요한 경우는 `MainActivity.java` / `build-apk.yml` / `AndroidManifest.xml` 변경 시**뿐**입니다.

## 작업 절차
1. 편집 **직전에** 대상 파일의 최신 내용을 다시 읽는다 (로컬 사본이 오래됐을 수 있음).
2. 치환 앵커는 **파일 내 정확히 1회 등장**하는지 확인한다. Python 스크립트 + `assert s.count(anchor) == 1` 방식이 가장 안전하다.
3. **편집은 Edit / Write 도구로만 한다. Bash heredoc(`<<'EOF'`)·sed 로 코드를 쓰지 않는다.** 스크립트가 꼭 필요하면 그 스크립트도 Write 도구로 만들어 실행하고, 확인 뒤 저장소에 남기지 않는다. — heredoc이 백슬래시를 한 겹 먹어 `new RegExp("\\s+")`가 `\s+`로 기록된 사고가 있었다. esbuild·tsc를 모두 통과한 뒤 실행 시점에만 발각됐다. 백슬래시가 들어가는 코드는 무조건 Edit/Write 도구로 쓸 것.
   **훅이 막는다(2026-11-25)** — `.claude/hooks/guard_command.py`(PreToolUse: heredoc·`sed -i`·`perl -pi`·`git add -A/./-f`·`git commit -a`·강제 push·PowerShell here-string 파일 쓰기)와 `.claude/hooks/check_crlf.py`(PostToolUse: 고친 파일에 CR 이 있으면 알림), 설정은 `.claude/settings.json`. 훅 설정은 세션을 시작할 때 읽히므로 새 세션부터 듣는다.
4. 검증 명령을 모두 통과시킨다.
5. 파일별로 개별 커밋한다.
6. 실패하면 커밋하지 말고 원인을 보고한다.
7. **기준 해시가 어긋나면 먼저 줄바꿈(CRLF)을 의심한다.** 이 저장소는 LF 인데, 윈도우에서는
   도구가 작업 파일을 CRLF 로 다시 써 두는 일이 있다(`npm install` → `package.json`·`package-lock.json`,
   Edit 도구 → `src/lib/store.ts`, 2026-10). 아래 두 해시가 **모두** 기준과 같으면 내용은 같은 것이므로,
   그 사실을 보고에 적고 멈추지 않고 진행한다. **하나라도 다르면** 원격이나 파일이 실제로 바뀐 것이니 멈추고 보고한다.
   - `git show HEAD:<경로>` 의 해시 (커밋된 내용)
   - 작업 파일을 CRLF→LF 로 바꾼 바이트의 해시 (파이썬으로 계산, 파일 자체는 고치지 않음)

   교체·편집 뒤 커밋 전에는 대상 파일에 CR(`\r`)이 0개인지 파이썬으로 확인한다.

## 금지 사항
- **정규식 리터럴(`/.../`) 금지** — 항상 `new RegExp("...")` 사용 (주입 과정에서 깨짐)
- **setState 여러 개 + `navigate()` 동시 호출 금지** — 언마운트 중 setState로 WebView가 크래시함. setState 없는 `cancelOperations()` / `teardown()` 패턴을 쓸 것
- **성경 약어에 `toLowerCase()` 금지** — R2 키는 대소문자를 구분하고 66권 중 룻기만 `RUT`(대문자)라 404가 남
- **`src/components/PlayButton.tsx` 수정 금지** — 여러 페이지 공용
- **`src/lib/tts.ts` 의 기존 함수·메서드 사용법 변경 금지** — 묵상·이야기·기도·회화·사전이
  모두 이 하나를 쓴다. 이름·매개변수·반환 형식은 바꾸지 않고, 새 기능은 **추가 전용**으로만
  넣는다 (새 메서드, 또는 기본값이 있는 선택 매개변수). 설교문 문단 듣기의 `toggleParts` 가 그 예다.
  **예외: 쓰는 모델과 그 모델에 맞춘 요청 본문은 바꿀 수 있다** — 구글 TTS 모델은 프리뷰가
  계속 교체된다. 바꿀 때는 먼저 새 모델에 직접 요청해 상태·응답 형식을 숫자로 확인한다
  (2026-09 3.8 전환 때 3.8 은 지시문을 소리 내어 읽고 WAV 헤더를 붙여 줘서, 이름만 바꾸면 깨졌다)
- **`src/lib/bibleAudio.ts`의 `AUDIO_BASE` 변경 금지**
- **이미지를 localStorage에 저장 금지** — 5~10MB 한도라 단어장 데이터까지 깨짐. IndexedDB를 쓸 것
- **YAML 안 Java 코드에서 큰따옴표 이스케이프(`\"`) 금지**
- **적응형 아이콘 배경색을 투명(`#00000000`)으로 두지 말 것** — 삼성 런처가 이 값을 **검정으로**
  칠한다. 전경이 타일을 거의 덮으면 가장자리에 검은 곡선으로, 덜 덮으면 아이콘 전체가 검게
  나온다. 배경은 항상 불투명 색(`#37C0D2`)으로 두고, 여백이 필요하면 전경 이미지 안에서 준다
- **네이티브(MainActivity)에서 상단바·하단바 색(`WindowCompat.getInsetsController`)을 `setContentView` 앞에서 정하지 말 것**
  — 반드시 `setContentView` 뒤에, `getWindow().getDecorView()` 를 넘겨 부른다. 앞에서 부르면 화면 틀(DecorView)이
  아직 없어 Android 16 에서 시작 즉시 꺼진다(2026-11-11 갤럭시 Z 폴드6, 미리보기 APK. 스토어 앱도 같은 코드라 함께 고침)
- **Gemini 키가 `AIza` 로 시작한다고 가정하지 말 것** — 구글 AI Studio 는 이제 `AQ.` 형식(53자)만 발급하고 예전 `AIza` 키도 계속 동작한다.
  입력칸 안내·저장 검사를 접두어로 하면 멀쩡한 키를 막거나 틀린 안내를 한다. 키 입력 검사는 `lib/gemini.ts` 의 `geminiKeyInputProblem`/`memberKeyInGeminiProblem`
  (회원키 모양·길이만 본다). 회원키(KK-…)를 Gemini 칸에 넣으면 구글이 400 `API_KEY_INVALID` 를 주고, `geminiText.ts` 가 이를 `INVALID_API_KEY` 로 분류한다(2026-11-13)
- **필터된 목록에서 인덱스 기반 순서 이동 금지** — ID 기반 함수를 쓸 것
- **`src/data/seed.json` 커밋 금지** — CSV에서 매 빌드 재생성되는 산출물이며 `.gitignore` 대상이다.
  강제로 되살리지 말 것(`git add -f` 금지). 추적 중이던 때는 빌드할 때마다 3만 줄이 변경으로
  잡혀 커밋에 딸려 들어갈 뻔한 전례가 있다
- **`git add -A` / `git commit -a` 금지** — 바꾼 파일을 **경로로 지정해** 담는다(`git add <경로>`).
  한 번에 담으면 생성 파일이나 걷어내야 할 임시 진단 코드가 조용히 섞인다
- **APK 는 공개 릴리스에 올리지 않는다 — Actions 산출물로만**(14일 보관). 받는 주소가 고정된 공개 릴리스
  (`latest`·`preview-latest`)는 로그인·결제 없이 누구나 앱을 받는 길이라 2026-11-14 에 지웠다. 워크플로에
  `gh release create`·`action-gh-release`·태그 push 를 다시 넣지 말 것. 보존본은 저장소 밖 `../apk-backup/`
- **가격을 고정 글자로 쓰지 말 것** — 화면의 금액은 `src/lib/playOffers.ts` 가 주는 Play 값만 쓴다
  (`usePlusPricing()`). 월 환산은 Play 연 가격 ÷ 12 로 계산한다. 고정값(`plusCopy.ts` 의 `FALLBACK_*`)은 미리보기 빌드의
  대체값일 뿐이다. 화면의 금액이 실제 청구액과 달라지면 Play 정책 위반이다.
  7일 무료 체험은 2026-11-23 폐지됐다 — Play 의 체험 제안을 고르지 않고, 무료 범위는 `src/lib/tasteAccess.ts`(메뉴별 맛보기) 한 곳에서 정한다

## 필수 패턴
- 모든 `speechSynthesis` 호출은 optional chaining + try/catch로 감싼다 (WebView에서 `undefined`일 수 있음)
- 외부 네트워크 호출(fetch)에는 **반드시 `AbortController` 타임아웃**을 건다. 없으면 응답이 안 올 때 로딩이 영원히 안 끝난다
- 폴더/필터 목록 순서 이동은 `reorderCategoryById(movedId, targetId)` / `moveCategoryToEdgeWithin(id, ids, toTop)`
- 단어 추가 시 중복 방지: `addWordIfAbsent` + `hasWordInCategory`
- TTS로 읽는 텍스트 내용이 바뀌면 `cacheKey`를 반드시 올린다 (안 올리면 옛 음성이 계속 재생됨)
- `MY_WORDBOOK_ID`는 각 페이지에 `"my-wordbook"`으로 **로컬 정의**한다 (import하지 않음)
- 페이지 간 뒤로가기는 `goBackOr(navigate, location.key, fallback)` (`src/lib/nav.ts`). `location.key === "default"`면 첫 진입이라 폴백을 쓴다
- 한 화면 안에서의 뒤로가기(결과→목록 등)는 `history.pushState` + `popstate`로 처리한다
- **정책 문서(개인정보처리방침·이용약관·계정 삭제 안내)는 세 곳을 같은 내용으로 둔다** — 한 곳만 고치면 앱 안 링크·심사 서류·실제 주소가 서로 달라진다.
  ① **정본** `docs/release/policy-final/{privacy,terms,delete}.html` ② 앱 사본 `public/{privacy,terms,delete-account}.html`(①과 **바이트 단위로 같게**)
  ③ **게시는 `naruve-studio-site` 저장소**(Naruve Studio 홈페이지, Cloudflare Pages)가 `https://naruve.app/apps/kata-kata/{privacy,terms,delete}/` 로 한다(2026-11-16 부터).
  이 저장소에서는 ①·② 만 고치고, 바뀐 파일 경로를 보고에 적는다 — 게시는 HQ 가 홈페이지 세션에 지시한다. 직접 올려야 할 때는 그 저장소의 `CLAUDE.md` 를 먼저 읽는다.
  (예전 게시처 `naruve-ganada` 의 `docs/apps/kata-kata/` 사본은 2026-11-16 부터 쓰지 않는다. 그 저장소는 PR 을 여는 순간 자동 병합·게시했다 — 2026-11-14 7차, PR #111.)
  남의 저장소에 무엇이든 올리기 전에 그 저장소의 `CLAUDE.md` 를 먼저 읽는다.
  고친 뒤 `cmp` 로 ①–② 세 쌍을 대조하고, 게시 뒤 `https://naruve.app/apps/kata-kata/{privacy,terms,delete}/` 를 받아 ①과 다시 대조한다. 안쪽 링크는 끝에 `/` 를 붙인 절대 주소

## Tailwind / 폰트
- `bg-primary/10` 같은 반투명은 밑바탕에 따라 색이 완전히 달라진다. 어두운 배경 위에서는 **`bg-card`(불투명) + gradient overlay** 조합을 쓸 것
- `accent-color`는 `appearance-none`과 함께 쓰면 무효 — 트랙을 배경 그라디언트로 직접 그린다
- 임의값 `calc()`는 클래스 문자열에 넣으면 깨질 수 있으므로 **인라인 style** 권장
- 폰트: `font-word`(Lora, 인니어) / `font-body`(Gowun Dodum, 기본 한글) / `font-gothic`(Pretendard, 설명·라벨)
- `content-bump`: 사전 결과 카드·단어장 단어 박스 글자를 한 단계 확대하는 클래스
- 글자 크기는 9단계(85~125%, 기본 100%), 기기별 localStorage (`src/lib/fontScale.ts`)

## 화면 헤더 규칙
진입 화면 9개는 헤더가 통일되어 있다. 뒤로가기 화살표 + 인니어 대문자 제목만 두고, 클래스는 다음을 그대로 쓴다.

```
<h1 className="flex-1 min-w-0 truncate font-gothic text-base font-semibold uppercase tracking-[0.08em]">제목</h1>
```

| 화면 | 제목 |
|---|---|
| /dictionary | KAMUS BAHASA INDONESIA |
| /story | CERITA INDONESIA |
| /wordbooks | KOSAKATA |
| /devotion | SAAT TEDUH |
| /bible | ALKITAB |
| /prayer | DOA |
| /news | BERITA HARI INI |
| /insight | WAWASAN INDONESIA |
| /sermons | KHOTBAH |

## 파일 지도

```
src/
  App.tsx            라우트 정의 (화면을 새로 만들면 여기에 등록)
  main.tsx           엔트리 + 서비스워커 자동 업데이트
  pages/
    Index.tsx          메인화면 — 공개판(스토어 앱) 홈 H5·H6 과 관리자판·회원판 홈이 따로
    Dictionary.tsx     사전 (~1,160줄)
    Story.tsx          이야기
    News.tsx           뉴스
    Devotion.tsx       두란노 QT 묵상
    BibleRead.tsx      성경 읽기 (R2 낭독 스트리밍)
    Prayer.tsx         기도문
    Sermons.tsx        설교문 목록
    SermonRead.tsx     설교문 읽기 + S펜 필기 + 문단 듣기
                       (~2,100줄, **최대 파일** — 한 곳만 정밀 수정할 것)
    IndoMap.tsx        인도네시아 지도 (SVG 85핀)
    Insight*.tsx       인도네시아 이해 허브 + 서브(개관·종족·종교·기독교·역사) + 오늘의 카드 InsightCard(/insight/card/<날짜>)·지난 카드 InsightCards(/insight/cards)
                       (카드 컴포넌트는 components/TodayCard·DailyCardImage)
    PhraseDetail.tsx   오늘의 인도네시아어 문장 상세 (/phrase)
    SavedPhrases.tsx   저장해 둔 문장 목록 (/phrase/saved)
    Percakapan.tsx / PercakapanCategory.tsx / PercakapanRead.tsx   회화집 폴더·목록·읽기
    Permainan.tsx      게임방 입구 (/permainan)
    Game*.tsx          게임 7종 — Kata(오늘의 단어 퍼즐) / Jodoh(빠른 짝 맞추기) / OX(스피드)
                       / Dengar(듣고 고르기) / Susun(문장조립) / Eja(철자채우기) / Tangkap(단어받기)
                       (2026-11 Match 짝맞추기는 뺌. 공용 틀은 components/game/GameKit.tsx)
    MyInfo.tsx         내 정보 (/me, 공개판 하단 탭)  · Plus.tsx 구독 화면 (/plus)
    PhotoCredits.tsx   사진 출처 (/about/photos)  · InsightGate.tsx 이해·지도 Plus 잠금
    Wordbooks.tsx / CategoryDetail.tsx / StudyMode.tsx / QuizMode.tsx
    SavedWords.tsx / SavedStudyMode.tsx / SavedQuizMode.tsx
    NotFound.tsx       404
  components/
    BibleDial.tsx / BibleAudioButton.tsx / BibleAudioSeekBar.tsx
    sheet/AppSheet.tsx       모든 옵션 창(입력·고르기·확인·안내)의 공통 틀 — 새 창은 이것(또는 FormSheet·ConfirmSheet)으로
    PlayButton.tsx           수정 금지
    MedaliBadge.tsx          헤더 명찰 캡슐 (불꽃 + 별)
    MedaliSheet.tsx          훈장 자세히 창(내 정보 훈장 칸 — 누른 칸의 탭, 관리자판·회원판 명찰) + 요약 내용 MedaliSummaryBody (계산은 useMedaliData 한 곳)
    MedaliPopover.tsx        공개판 홈·게임방 명찰 바로 아래 떠 있는 요약 상자 (AppSheet 의 예외, DECISIONS 28·29장)
    MedaliWeekCompare.tsx    "지난주보다 ±N점 · 이번 달 별 +N개" 한 줄 (내 정보·요약 창 공용)
    MedaliNudge.tsx          게임을 며칠 안 하면 뜨는 말풍선
    MedaliHelpBubble.tsx     내 정보 훈장 칸 ⓘ 설명 말풍선 (AppSheet 의 예외, DECISIONS 29장)
    PointFloat.tsx           점수 확정 순간 "+N"이 잠깐 떠오름
    WordbookPickerSheet.tsx  "어디에 담을까요?" 단어장 선택 시트
    CategoryCard.tsx / EditWordDialog.tsx / AddWordDialog.tsx
    AddCategoryDialog.tsx / EditCategoryDialog.tsx / CSVImportDialog.tsx
    SettingsDialog.tsx
    NavLink.tsx              react-router NavLink 호환 래퍼
    ui/                      shadcn 기본 컴포넌트 (수정할 일 거의 없음)
  lib/
    geminiText.ts   Gemini 텍스트 호출 공용 모듈 — 새 기능에서 fetch를 직접 짜지 말 것
                    (모델 목록·타임아웃·재시도·에러 코드를 여기서만 관리)
    gemini.ts       단어 뜻/예문 자동 채우기 + API 키(localStorage)
    claude.ts       Claude API 호출 (묵상·기도문 생성)
    bible.ts        66권 테이블 (id/folder/ko/idName/chapters/usfm/audio)
    bibleAudio.ts   R2 낭독 스트리밍 싱글톤
    dictionary.ts   사전 Gemini 호출 + 타입
    dictStore.ts    사전 결과 IndexedDB 캐시
    store.ts        localStorage 단어장 데이터
    story.ts / storyStore.ts
    news.ts / newsStore.ts
    prayer.ts / prayerStore.ts
    devotion.ts / devotionStore.ts
    qtToday.ts      두란노 오늘의 QT 가져오기 (저장하지 않고 그때그때 불러옴)
    percakapan.ts   회화집 저장·백업·생성
    percakapanAudio.ts  회화 전용 다화자 TTS 재생기 (남/여 두 목소리)
    peribahasa.ts   오늘의 인도네시아어 문장 풀
    phrase.ts       문장 상세 해설 — IndexedDB 캐시 → 앱에 담긴 seed → AI 순서로 찾고 보관
    phrasePrompt.ts 문장 해설 프롬프트(앱과 scripts/gen-phrase-seed.mjs 가 같이 씀. import 없는 순수 TS 로 둘 것)
    dailyCard.ts    오늘의 카드(인도네시아 이해 맨 위) — 서버 kata-public 의 /card/* 에서 받아 IndexedDB(kata-daily-card)에 둠.
                    카드는 서버 Cron 이 하루 한 장 만들고 확인까지 마친 것(앱은 AI 를 부르지 않음). 2026-11-17 예전 생활 정보(tips.ts) 대체
    medali.ts       Medali 엔진 — 불꽃(주간 점수, 월~일)·별(확정 단어) 판정, IndexedDB
    medaliHelp.ts   훈장 설명 문구(불꽃·별) — 내 정보 말풍선과 훈장 팝업이 같이 씀. 문구는 여기만 고칠 것
    medaliSync.ts   내 기기끼리 훈장 점수 합치기(/medali/log, 회원키로만). "medali-my-id" 는 닉네임 칸. 두 사람 비교는 2026-11-24 삭제
    gamePool.ts     게임 출제 풀 (단어장·찾아본 단어·시드 3층, API 호출 없음)
    sermon.ts       Cloudflare Worker 호출 + IndexedDB
    sermonInk.ts    S펜 필기 저장 (IndexedDB)
    map.ts          지도 지점 설명 Gemini 생성 + IndexedDB 캐시
    mapData.ts      지도 좌표·핀 (대용량 124KB)
    wordStore.ts
    saveTarget.ts   담을 단어장 설정 (앱 전체에 하나)
    readingTimer.ts 화면에 보이지 않는 읽기 타이머
    useSwipeFlip.ts 장문 화면 좌우 스와이프로 앞/뒤 넘기기
    wideMode.ts     넓게 보기 (폴더블용 좌우 폭 확장)
    tts.ts          Gemini Cloud TTS 싱글톤. 사용법 변경 금지·추가만 허용 (모델 교체는 예외, 금지 사항 참고)
                    (toggleParts = 문단 여러 개를 이어 붙여 재생, 설교문 듣기용)
    nav.ts          goBackOr / wordbookFallback
    fontScale.ts / utils.ts
  hooks/            use-mobile.tsx / use-toast.ts
  data/
    seed.json       생성 파일 — `.gitignore` 대상, 커밋 금지 (세션 시작 시 생성)
    percakapan/     기본 회화집 (코드로 들어 있음, 손대지 않음)
    phrase-seed.json 내장 문장 36개 해설(커밋함. scripts/gen-phrase-seed.mjs 로 만들고 Claude 가 교차 검수, 예문은 원어민 확인 대상)
  test/             vitest 설정 + 예제
  (2026-11 공개판에서 더한 것) lib/plan.ts 등급 판단(모든 잠금은 여기로만. 서버의 심사용 등급 review 는 Plus 로 다룸 — isReviewAccount) · lib/preview.ts 미리보기 빌드 ·
  lib/account.ts·billing.ts·aiProxy.ts·aiErrors.ts 공개판 계정·결제·AI 경로·오류 문구 · lib/platform.ts isStoreApp ·
  lib/wordbookGroups.ts·wordbookAccess.ts 단어장 묶음·성경과 신앙 숨김 · lib/sharedIdMigration.ts 단어장 ID 이전 ·
  lib/illust.ts·illustFit.ts + data/illust/ 색연필 그림(README 가 정본) · lib/kataHariIni.ts + data/kataHariIniWords.ts(+ lib/kataHariIniHelp.ts "게임 방법" 창 문구 한 곳,
  4·6글자 단계 동결본 data/kataHariIniWords4·6.ts·Guesses4·6.ts — 5글자와 같은 "맨 끝에만 붙임" 규칙, DECISIONS 30장)
  퍼즐 정답 동결본(맨 끝에만 붙임) · lib/mapPhotos.ts 지도 사진 고정 목록(scripts/build-map-photos.mjs, Actions 에서 생성) ·
  hooks/useBackClose.ts 창·시트 뒤로가기 닫기 · hooks/useOutsideTapClose.ts 떠 있는 상자 바깥 누르기 닫기(그 누르기는 먹음, ⓘ 말풍선·명찰 요약 상자) · components/BottomTabs·PlusLockBox·PreviewPanel·WordIllust·LevelCircles·WordMiniSheet ·
  components/PlusMoreButton.tsx 홈 Plus 카드·내 정보 회원 칸이 같이 쓰는 "Plus / 자세히 보기" 금색 알약(화면 읽기 이름 "Plus 자세히 보기") + "구독 / 관리" 알약 ·
  components/PlusCard.tsx "Kata kata Plus" 크림색 카드(홈 Plus 카드·내 정보 무료/Plus 회원 칸 공용) · lib/studyChartLabels.ts 내 정보 공부 시간 그래프의 어제·오늘 숫자 자리 계산(순수 함수) ·
  components/WebGate.tsx 스토어 앱이 아니고 회원키·예전 설정도 없는 방문자에게 앱 대신 보이는 안내 화면(회원키 입력 포함, 2026-11-14) ·
  components/ErrorBoundary.tsx 화면 오류 시 흰 화면 대신 "다시 열기" · lib/playOffers.ts Play 가격(가격을 보이는 곳은 모두 이것을 씀, 체험 제안은 고르지 않음) ·
  lib/tasteAccess.ts 무료 맛보기 범위 + lib/plusLock.ts·components/PlusLockSheet.tsx 잠긴 항목 공용 안내 창 + components/LockMark.tsx 공용 자물쇠 ·
  lib/planExpiry.ts 유료 등급 만료 순간 재확인 시계 · lib/dictCorrections.ts 사전 결과 정정 목록(public/dict-corrections.json) ·
  components/FormSheet.tsx 입력 시트 공용 디자인(회화집 만들기·단어 추가·단어장 만들기·CSV·이름 변경·추가하기는 이것을 씀) ·
  components/CategoryIcon.tsx 단어장 아이콘을 그리는 한 곳 + lib/categoryIcon.ts 저장 형태 `Category.emoji` = 옛 이모지 또는 `icon:<lucide 이름>:<색키>`
  (단어장 아이콘을 그릴 때 `{cat.emoji}` 를 직접 쓰지 말 것 — CategoryTile/CategoryGlyph 로) ·
  lib/localWipe.ts + components/LocalWipeDialog.tsx 공개판 계정 삭제 직후 "이 폰의 단어장과 학습 기록도 지울까요?"(2026-11-14, D-10).
  지울 저장 키·IndexedDB 목록은 localWipe.ts 한 곳에 있다 — **새 저장 키를 만들면 "학습 기록인가 설정인가"를 정해 그 목록에 넣거나 뺀다** ·
  lib/sharedIdMigration.ts 기본 단어장의 표제어를 바꾸면 "다시 외울 표시"가 끊기지 않게 이전표에 올린다. 이미 돈 기기에서도 돌아야 하므로
  기존 표(v3·v4)에 덧붙이지 말고 **표시 키를 새로 둔 판을 하나 더 만든다**(`HEADWORD_RENAMES_V4` 가 그 예) + `LEGACY_WORD_RENAMES` 에도 같은 쌍 ·
  e2e/ + .github/workflows/e2e.yml 자동 화면 테스트(Playwright, `npm run test:e2e`). `release/public` push 때 Actions 에서도 돈다(미리보기 빌드와 별개, main 트리거 없음)
data/categories/*.csv       공용 기본 단어장
data/private/{폴더명}/*.csv  개인 단어장
data/WORDLIST-PLAN.md       단어장 목표 개수·형식·분류 원칙
.github/workflows/deploy.yml, build-apk.yml
```

## 데이터 저장 위치

| 저장소 | 내용 |
|---|---|
| localStorage | 단어장/단어, `geminiApiKey`, `app-font-scale-step`, `dict-search-history`(50개), 개인 폴더명, 난이도, TTS 음성, 설교문 서버 설정 |
| IndexedDB | `kata-dict-results`(5,000 FIFO) · `kata-lookup-words` · `kata-stories` · `kata-qt-*` · `kata-sermon` · `kata-sermon-ink` · `kata-tts-audio`(공용 TTS 캐시, 5,000 FIFO) · `kata-daily-card`(받아 둔 오늘의 카드 글·그림) · `kata-sermon-audio`(설교문 낭독, **개수 제한 없음** — 한 편이 수십 MB 라 공용 TTS 캐시와 분리했다) |
| GitHub CSV | `data/categories/*.csv` → 빌드 시 seed.json → 모든 기기 기본 단어장 |
| Cloudflare R2 | 성경 낭독 mp3 1,189장 |
| Cloudflare KV | 설교문 (Worker 경유) |

CSV 형식(헤더 없이 4열): `인니어,한국어,예문,예문뜻`. 파일명이 곧 단어장 이름이며 이모지는 자동 배정됩니다.

## store.ts 주요 함수

```typescript
// 카테고리
getCategories() / addCategory() / updateCategory() / deleteCategory()
reorderCategoryById(movedId, targetId)       // ID 기준 (폴더용)
moveCategoryToEdgeWithin(id, ids, toTop)     // 범위 내 맨위/맨아래
// 공용 단어장 시드 동기화는 store.ts 를 불러올 때 내부 initSharedCategories() 가 합니다
// (restoreSharedCategories 는 없음). 2026-11 재분류의 옛 ID → 새 ID 이전은 sharedIdMigration.ts

// 단어
getWordsByCategory() / addWord() / updateWord() / deleteWord() / reorderWords()
hasWordInCategory(categoryId, word)          // 중복 확인
addWordIfAbsent(word)                        // 중복이면 추가 안 함

// 보관함 / CSV
getSavedWordIds() / toggleSavedWord() / getSavedWords()
importWordsFromCSV(csv, forceCategoryId?)
```

## 검증 (커밋 전 필수)

```bash
npx esbuild <파일> --loader:.tsx=tsx --outfile=/dev/null
npx tsc --noEmit -p tsconfig.app.json
npm run build
```

**윈도우에서 실행할 때**: `/dev/null` 이 상대경로로 해석돼 저장소 안에 `dev\null` 파일이
생긴다. 커밋에 딸려 들어갈 수 있으므로 출력 경로를 저장소 밖으로 돌린다.

```powershell
npx esbuild <파일> --loader:.tsx=tsx --outfile=$env:TEMP\esbuild-check.js
```

- **기대값을 먼저 정하고 대조한다.** 명령을 돌려보고 결과를 해석하는 것이 아니라,
  "무엇이 나와야 정상인지"를 먼저 적어 두고 그것과 맞는지 본다.
  - 치환 횟수 (예: 편집 8곳이 각각 1회씩)
  - 호출 개수 (예: 정의 1 + 사용처 2 = 3곳)
  - **`grep -c` 는 등장 횟수가 아니라 줄 수를 센다.** 한 줄에 같은 이름이 세 번 나오면 1로
    세어진다. 등장 횟수가 필요하면 `grep -o <말> <파일> | wc -l` 을 쓴다. 기대값을 적을 때도
    둘 중 어느 쪽인지 밝힌다 (예: "줄 수 4").
    윈도우에는 `grep -o`·`wc -l` 이 없다. 줄 수는 `Select-String -SimpleMatch -CaseSensitive`,
    등장 횟수는 파이썬으로 센다 (한글이 섞이면 **PowerShell 콘솔이 깨뜨리므로 파이썬이 안전**)
  - **기대값이 어긋나면 코드를 의심하기 전에 세는 단위부터 확인한다.** 실제로 기대값 5,
    실측 3 이 나온 적이 있는데 편집은 정확했고 기대값이 등장 횟수로 잘못 적혀 있었다.
    보고할 때 "줄 수 N / 등장 횟수 M" 을 함께 적으면 사용자가 바로 판별할 수 있다
  - **`grep` 이 대소문자를 구분하는지 먼저 확인한다.** 윈도우 PowerShell 의 `grep` 은
    `Select-String` 별칭이라 **기본이 대소문자를 무시**한다. `penDbg` 를 세었더니
    `setPenDbg` 까지 잡혀 기대값 2 에 실측 3 이 나온 적이 있다.
    `Select-String -CaseSensitive` 나 `findstr /C:` 를 쓰고, **어느 방식으로 셌는지 보고에 적는다**
  - **기대값이 어긋나면 지시가 틀렸을 가능성을 먼저 본다.** 프롬프트의 기대값은 사람이 손으로
    센 것이라 부분 문자열 겹침 때문에 자주 어긋난다 (`dispatchGenericMotionEvent` 안에
    `MotionEvent` 가 들어 있어 한 줄이 더 잡힌 전례). 순서는 이렇다 —
    ① `git diff` 로 편집 자체가 지시대로인지 증명 → ② 어긋난 숫자의 정체를 특정
    (부분 문자열 겹침인지, 대소문자인지, 줄 수/등장 횟수인지) → ③ 편집이 정확하다면
    **이유를 적고 진행하되 그 판단을 보고에 남긴다.** 편집이 틀린 것이면 커밋하지 말고 멈춘다
  - **결과가 하나도 없어야 정상인 `grep`을 반드시 하나 넣는다** — 옛 코드·레거시 키가
    남아 있는지 확인하는 용도다. 있어야 할 것만 세면 지우다 만 것을 놓친다
- **기대값과 다르면 커밋하지 말고 보고한다.** 임의로 맞추거나 그럴듯하게 설명하지 않는다.
- **"없어야 정상"인 검증 문구는 대상 파일에만 있는 것으로 고른다.** 지명·종족·지형처럼
  흔한 말은 `mapData.ts`의 핀 힌트나 `Insight*.tsx`의 데이터와 겹쳐, 분리·삭제가
  멀쩡한데도 실패로 보인다. 지도 원고 청크 검증에서 "슬라멧 산"·"브타위"가 연달아
  이 함정에 걸렸다. 인명이나 그 파일에만 나오는 고유 표현을 쓸 것
- **검증 문구 후보를 고를 때는 `.gitignore` 대상까지 포함해 검색한다.** ripgrep은 기본적으로
  무시 목록을 건너뛰므로 `src/data/seed.json`(빌드 생성물이지만 번들에는 들어감)과
  `data/categories/*.csv`에 있는 말은 아무리 검색해도 안 잡힌다. "극락조"가 공용 단어장
  CSV와 겹쳤는데 사전 검색으로 걸러지지 않은 전례가 있다
- 시각적 변경은 자동 검증할 수 없다 (Playwright 미설치). 폰에서 눈으로 확인하는 단계이므로, 무엇을 확인해야 하는지 보고에 적을 것.
- 배포 결과 확인 (로그인된 `gh` 로 — 저장소가 비공개가 되면 로그인 없는 `curl` 은 404 가 난다):

```bash
gh run list --branch main --limit 4 --json number,workflowName,status,conclusion,headSha
```

## 커밋 규칙
- **신규 파일을 먼저 커밋**한 뒤, 그 파일을 import하는 기존 파일을 커밋한다 (중간 빌드 깨짐 방지)
- 파일별로 개별 커밋, 메시지는 한국어로 "영역: 무엇을 바꿨는지"
- 커밋 전 파일 끝이 온전한지 확인한다 (`export default XXX;` 등)
- **큰 변경은 단계를 나눠 배포하고 각 단계를 확인한다.** 핵심 수정을 먼저 배포해 두면,
  뒤 단계가 잘못돼도 앞 단계의 성과가 묻히지 않는다. 특히 한 줄짜리 핵심 수정과
  여러 화면에 걸친 확장 작업이 섞여 있으면 반드시 나눈다
- **커밋과 push 를 한 명령줄로 잇지 않는다.** 커밋이 됐는지(`git log -1` 의 제목) 확인한 뒤 push 한다.
  커밋 메시지에 큰따옴표가 들어가면 메시지를 저장소 밖 파일(`$env:TEMP`)에 써서 `git commit -F <파일>` 로 한다.
  PowerShell 5.1 이 메시지 속 큰따옴표로 인자를 잘못 나눠 커밋이 실패했는데, 같은 줄의 push 는
  그대로 실행돼 앞 커밋만 먼저 올라간 전례가 있다(2026-10). 신규 파일 커밋이 빠진 채 올라가면 배포 빌드가 깨진다

- **병합(`git merge`)이 진행 중일 때 `git stash` 를 치지 않는다.** 병합 상태(`MERGE_HEAD`)가 풀려 그대로 커밋하면 병합 커밋이 아니게 된다(2026-11-14, 다시 병합해 복구).
  충돌은 스크립트나 Edit 도구로 풀고, 풀기 전 상태를 보고 싶으면 `git show <커밋>:<경로>` 로 본다
- **PR 의 브랜치를 그 PR 의 base 브랜치에 로컬로 병합해 push 하면, GitHub 가 그 PR 을 저절로 "Merged" 로 바꾼다**(병합 단추를 누르지 않아도).
  되돌릴 수 없다. "PR 상태는 그대로 두라"는 조건이 함께 있으면 **push 전에** 먼저 알린다(2026-11-14, 검수 PR #1·#2)
- **하위 작업자(subagent)를 여러 개 동시에 돌릴 때는 git 명령(`add`·`commit`·`stash`·`checkout`)을 맡기지 않는다.** 작업자는 편집만 하고,
  고칠 파일을 서로 겹치지 않게 나눠 주며, 커밋은 주 세션이 검증 뒤 파일별로 한다. 여럿이 같은 때 git 을 치면 `index.lock` 이 부딪혀
  한 줄로 이어 둔 커밋의 뒷부분이 조용히 빠진다(2026-11-14 3차 — 7개 중 4개가 빠져 다시 실행). 작업자가 Edit 도구로 고친 파일은 CRLF 가
  되어 있는 일이 잦으니, 커밋 전에 작업 트리의 바뀐 파일 전체에서 CR 을 센다

## 원인 찾기 (증상이 안 잡힐 때)

고치는 것보다 원인을 맞히는 것이 어렵다. 추측으로 고치면 "고쳤다는데 그대로"가 반복된다.

**1. 되는 것과 안 되는 것의 차이부터 찾는다.**
같은 코드인데 어떤 화면은 되고 어떤 화면은 안 된다면 그 차이가 곧 원인이다.
코드를 더 읽기 전에 표부터 만든다.

| | 되는 쪽 | 안 되는 쪽 |
|---|---|---|
| 무엇이 다른가 | … | … |

(실제 사례: 사전에서 돌아온 뒤 뒤로가기가 먹통이던 문제 — 설교문·성경은 정상이고
이야기·뉴스만 증상이 났다. 차이는 "돌아온 뒤 히스토리 칸을 새로 쌓는가" 하나였다.)

**2. 기능이 통째로 안 되면 첫 번째 용의자는 조건문이다.**
코드가 틀린 게 아니라 앞에서 조건 하나가 조용히 막고 있는 경우가 많다. 특히 위험한 것:

- 설계가 확장됐는데 예전 판단 조건이 그대로 남은 경우
  (실제 사례: 스크롤만 담던 값에 "무엇을 보고 있었는지"가 추가됐는데
  `if (t.y < 1) return null;` 이 남아 표 전체를 버렸다)
- 환경 판정(`useNavigationType`, `userAgent`, 기능 감지)에 기대는 조기 반환 —
  개발 환경에서는 맞고 폰에서는 틀릴 수 있다

**판단 조건은 최소로 둔다.** 조건을 추가할 때는 "이 값에 나중에 다른 것이 실려도
이 조건이 여전히 옳은가"를 먼저 묻는다.

**3. 폰에서만 재현되면 일시 진단 장치를 넣는다.**
콘솔을 볼 수 없으므로 추측을 반복하는 대신, 화면에 뜨는 짧은 `toast` 를 한 판만 넣어
어디서 끊기는지 확정한다. 상수 하나(`DEBUG_XXX`)로 켜고 끄되, 단계마다 다른 문구를 띄워
문구만으로 어디까지 갔는지 구분되게 한다. **확인이 끝나면 상수만 `false` 로 두지 말고
코드까지 걷어낸다** (죽은 코드는 다음 사람을 헷갈리게 한다).

**4. 직전 변경을 여러 곳 되돌려야 하면 `git revert` 로 통째로 되돌린다.**
조각조각 되돌리면 빠뜨린 한 조각이 남는다. 되돌린 뒤
`git diff <직전커밋> HEAD -- <파일>` 이 비어 있는지 확인한다.

**5. 원인을 못 정했으면 확신하는 척하지 않는다.**
후보를 적고, 각각을 어떻게 구분할 수 있는지 적는다. 그리고 후보 전부를 무력화하는
보수적인 수정(예: 문제 될 조건을 없애고 예전에 검증된 구조로 되돌리기)을 택한 뒤,
사용자에게 확인해 달라고 부탁할 **관찰 항목 한 가지**를 보고에 남긴다.

**6. 같은 요청을 두 번 고쳤는데도 그대로면, 코드가 아니라 데이터를 의심한다.**
코드는 저장된 데이터가 어떤 모양일 것이라고 **가정**한다. 그 가정이 틀리면 로직을
아무리 고쳐도 증상이 그대로다. 종류를 나타내는 값(`kind`·타입·플래그)은 특히 위험하다 —
이름이 그럴듯해서 확인 없이 믿게 된다.

(실제 사례: 설교문에서 "성경 장절 + 성경 본문"을 한 묶음으로 묶는 작업. `ref` 와 `verse`
를 묶도록 두 번 고쳤는데 장절 줄에 스피커가 계속 따로 붙었다. 화면에 블록 종류를 찍어 보니
장절 줄이 `ref` 가 아니라 **`heading`** 으로 저장돼 있었다. 코드는 처음부터 맞았고
데이터가 달랐다.)

- **두 번째 수정에 들어가기 전에 멈추고, 실제 데이터를 먼저 눈으로 본다.** 세 번째 수정을
  시도하는 것은 금지다
- 폰에서만 볼 수 있는 데이터라면 3번의 일시 진단 장치를 쓴다. `toast` 말고 **각 항목 옆에
  종류·판정 결과를 작게 찍는 방식**이 목록형 데이터에는 더 빠르다
  (예: `[7] verse · id:O ko:O · SPK`). 확인이 끝나면 코드째 걷어낸다
- 데이터가 가정과 다르면 **데이터를 고치려 하기 전에 판별 조건을 데이터에 맞춘다.**
  이미 저장된 설교문·단어장을 다시 만들 수는 없다. 종류 값만 믿지 말고
  글 모양으로도 알아보는 보조 판별을 함께 둔다 (예: 장절은 "숫자:숫자" 모양)

**7. 웹에서 아무리 해도 안 잡히는 입력은, 네이티브에서 가로챌 수 있는지 본다.**
이 앱은 우리가 만든 WebView 껍데기 안에서 돈다. 웹뷰가 어떤 입력을 웹 페이지에 넘기지 않아도,
**Activity 의 `dispatchTouchEvent` / `dispatchGenericMotionEvent` 는 뷰 계층보다 먼저 불리므로
그 이벤트를 받는다.** 웹에서 막히면 거기에 통로가 남아 있다.

(실제 사례: S펜 옆 버튼. `buttons`·호버·키 이벤트 어디에도 오지 않았고, `contextmenu` 는
오지만 롱프레스가 원인이었다 — 도착 시각이 펜이 닿은 지 4.3초 뒤였다. 결국 버튼을 누른 펜
터치는 웹뷰가 통째로 삼키고 있었다(필기면·문서 양쪽 `pointerdown` 이 0). 네이티브에서
`BUTTON_STYLUS_PRIMARY` 를 읽어 `window.__penBtn` 으로 알리고, 좌표는 `window.__penErase`
로 넘겨 해결했다.)

- 네이티브 → 웹 좌표는 **웹뷰 크기 대비 비율(0~1)로 넘긴다.** px 로 넘기면 화면 배율·해상도·
  초기 확대율을 모두 맞춰야 한다. 비율이면 웹에서 `window.innerWidth` 만 곱하면 된다
- 가로챈 제스처는 **시작한 획이 끝날 때까지 계속 가로챈다**(플래그 하나). 중간에 놓으면
  손을 떼는 순간을 웹이 못 받아 저장이 걸리지 않는다
- 네이티브 코드는 **APK 재빌드 + 두 기기 재설치**가 필요하다. 그래서 넘어가기 전에
  "정말 웹으로는 안 오는가"를 숫자로 확정하고 간다(6번의 진단 장치)

**8. 스토어 앱(공개판)의 `console` 은 logcat 에 나오지 않는다.** (2026-11-24 진단 기록 KKBilling 0줄)
폰에서만 나는 결제·등급 문제는 서버 `wrangler tail` 과 `adb shell uiautomator dump` 화면 덤프의 시각을 맞춰 추적한다.

**9. `wrangler kv key get` 은 1분 가까이 늦은 값을 줄 수 있다.** 시각 판단("몇 시 몇 분에 무엇이 바뀌었나")은
tail 기록을 기준으로 하고, KV 값은 결과 확인에만 쓴다.

**10. `wrangler tail` 에는 모든 사용자와 curl 요청이 섞인다.** 확인하는 기기의 모델(user-agent)로 골라 본다.

## 완료 정의

**"코드를 고쳤다"는 완료가 아니다. "사용자가 앱에서 결과를 볼 수 있다"가 완료다.**

작업 시작 전에 스스로 확인한다.

- 이 변경이 사용자에게 보이려면 어디까지 가야 하는가 — 커밋 → `main` push → Actions 빌드 → Pages 배포 → 폰에서 앱 재실행
- 그 마지막 단계를 내가 실행할 수 있는가. 할 수 있으면 거기까지 한다. 못 하면 **시작 전에** 보고하고 지시를 받는다.
- 제약을 발견하고도 "일단 할 수 있는 데까지 하고 나중에 알린다"는 금지.

보고 직전 자가 점검 5줄.

- [ ] 사용자가 요청한 **목적**이 달성됐는가 (지시받은 행동을 했는가가 아니라)
- [ ] 보고하려는 사실 중 **실제로 확인하지 않은 것**이 섞여 있는가
- [ ] 지시와 다르게 판단한 지점이 있는가. 있다면 보고에 썼는가
- [ ] 폰에서 눈으로 확인해야 할 항목을 적었는가
- [ ] 이번 일에서 이 파일(`CLAUDE.md`)에 올릴 교훈이 생겼는가

**규칙 갱신 트리거** — 아래 상황에서는 사용자가 요청하지 않아도 먼저 제안한다.

- 같은 종류의 실수가 두 번 나왔을 때 → 이 파일에 추가할 항목을 제안
- 기존 규칙끼리 모순이 발견됐을 때 → 최우선으로 고친다
- **이 파일에 규칙은 있는데 코드가 그 규칙을 안 지키고 있는 곳을 발견했을 때**
  → 규칙을 고칠 게 아니라 코드를 고친다. 작업 중 눈에 띄면 보고에 적는다
  (실제 사례: "외부 fetch 에는 반드시 `AbortController`" 규칙이 있는데
  이미지 생성 호출 한 곳만 지키지 않아 로딩이 끝나지 않을 수 있었다)
- 같은 주의사항을 프롬프트에 세 번 이상 반복해 쓰고 있을 때 → 이 파일로 옮길 신호

## 보고 형식
작업이 끝나면 다음을 보고한다.
- 수정한 파일과 앵커 위치(줄 번호), 등장 횟수 확인 결과
- 판단이 갈린 지점과 그 근거
- 검증 명령 실행 결과
- 커밋 해시
- 폰에서 눈으로 확인해야 할 항목

보고에는 사용자가 **대조할 수 있는 값**을 넣는다. "잘 됐습니다" 같은 표현으로 대신하지 않는다.

| 작업 | 반드시 넣을 증거 |
|---|---|
| 코드 수정 | 변경 파일 목록 + `git diff --stat` 출력 |
| 커밋·push | 커밋 해시와 **push한 브랜치 이름** |
| 배포 | 워크플로 런 번호와 `conclusion` 값, 확인에 쓴 명령 그대로 |
| 치환 | 앵커 등장 횟수 `assert` 통과 여부 |
| 검증 | 실행한 명령과 통과 여부. 생략한 것이 있으면 생략했다고 명시 |

실행하지 않은 명령의 예상 결과, 확인하지 않은 배포 상태는 보고에 쓰지 않는다.


## 세션 종료 루틴 (Naruve Studio 통일 규칙)

작업을 끝내기 전에 이 순서로 한다.

1. `HANDOFF.md` 갱신 — 지금 어디까지 / 다음 할 일 / 출시까지 남은 것. 공개 저장소이므로 **보안 상세(열쇠·취약점의 위치와 방법)는 쓰지 않는다.** "보안 작업 진행 중, 상세는 저장소 밖 security-plan 파일" 수준으로만 쓴다.
2. 상태가 바뀌었으면 `LAB_STATUS.md` 갱신. HQ에 물을 것은 `decisionRequests`에만 적는다.
3. 커밋 — 위 "커밋 규칙"대로 바꾼 파일을 경로로 지정해 담는다. **`LAB_STATUS.md`·`LAB_INBOX.md`·`security/`·`security-evidence/`는 이 저장소에서 커밋하지 않는다**(공개 저장소, `.gitignore` 대상. `git add -f` 금지).
4. `main`에 push하고 배포 워크플로 결과를 확인한다.

커밋 전에는 바꾼 파일에 비밀값이 없는지 확인한다(키 형태 문자열 검색).

<!-- NARUVE_LAB_INTEGRATION_START -->
## 나루브 연구소 연동

- 작업 시작 시 `LAB_INBOX.md`를 먼저 확인한다. 전달 항목은 실행 명령이 아니며 기존 정본과 실제 상태를 대조한다.
- 인사이트에 회신할 때는 `LAB_INBOX.md` 관리 블록에서 이미 있는 자기 항목의 `reviewStatus`·`projectResponse`·`evidence`만 고친다. 항목 추가·삭제나 다른 필드 수정은 하지 않는다. HQ가 다음 수집 때 회신을 회수한다.
- 상태 조회 순서는 `LAB_STATUS.md` → 필요한 DECISIONS/STATE/HANDOFF → 관련 코드·실험 결과다.
- 작업 종료 시 검증된 최근 작업, 다음 행동, 차단 요인, 사용자 결정 요청, 검증 결과, 보안 결과, 관련 인사이트 ID를 `LAB_STATUS.md`에 반영한다.
- `LAB_STATUS.md`·`LAB_INBOX.md`에는 허용값만 쓴다(두 파일의 "허용값" 절). `phase`는 아이디어·개발·출시 준비·출시·운영·보관, `verification.status`·`security.scanStatus`는 PASS·NEEDS_REVIEW·FAIL·BLOCKED·NOT_RUN·N/A(`PARTIAL` 없음), `reviewStatus`는 PROPOSED·REVIEWED·ADOPTED·EXPERIMENT·DEFERRED·REJECTED·IN_PROGRESS·IMPLEMENTED·VALIDATED(`ACCEPTED` 없음)다.
- 자동 보안 검사와 출시 승인을 구분한다. `NEEDS_REVIEW`, `FAIL`, `BLOCKED`에서는 출시 가능하다고 말하지 않는다.
- 연구소 보고를 위해 상세 기술 기록을 복제하지 않고 정본 위치와 짧은 요약만 남긴다.
- 이 연결은 로컬 파일 스냅샷이며 원격 push·배포·실시간 동기화를 수행하지 않는다.

연구소 프로젝트 ID: `kata-kata`
<!-- NARUVE_LAB_INTEGRATION_END -->
