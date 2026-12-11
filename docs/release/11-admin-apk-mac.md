# 관리자판·회원판 APK — 맥에서 빌드·받기·보관·설치 (2026-12-11)

관리자판·회원판 APK(`io.github.cura4world.twa`)는 웹 화면을 불러오는 껍데기다. 화면 변경은 main 배포로 끝나고,
APK 를 다시 만드는 것은 `.github/workflows/build-apk.yml`(네이티브 코드·매니페스트)을 바꿀 때뿐이다.
빌드는 GitHub Actions 가 하고, 맥은 실행·받기·보관·설치만 한다(맥에 Android SDK·서명 키가 없어도 됨).

## 1. 빌드
```bash
gh workflow run build-apk.yml --ref <가지>     # main 이 아니어도 됨
gh run list --workflow build-apk.yml --limit 1  # 실행 번호·ID 확인
gh run watch <ID> --exit-status
```
- main 에 push 하면 `public/manifest.json` 이 바뀌었을 때만 저절로 돈다. 그 밖에는 위처럼 손으로.
- versionCode = 실행 번호(`GITHUB_RUN_NUMBER`). 실행할 때마다 올라가므로 언제나 기존 앱보다 크다.
- 서명은 저장소 Secrets(`KEYSTORE_BASE64` 등)로 한다. 패키지 이름·서명 설정·versionCode 방식을 바꾸면 기존 앱 위에 덮어 설치가 안 된다.
- 공개 릴리스는 만들지 않는다(산출물 14일 보관만). `gh release list` 가 비어 있어야 정상.

## 2. 받기·보관
```bash
gh run download <ID> -n kata-kata-apk -D /tmp/apk<번호>
# 안에 kata-kata.apk 와 build-info.txt(패키지·판 번호·allowBackup·서명 인증서 SHA-256·커밋)
```
보관 위치는 저장소 밖 `/Users/arga/NaruveDev/_data/kata-kata/apk-builds/`:
`kata-kata-admin_<날짜>_run<번호>_<커밋7>.apk` + `<같은 이름>_build-info.txt`, 그리고 같은 폴더 `README.md` 표에 한 줄(크기·sha256·versionCode·인증서 SHA-256).
윈도우에서 옮겨 온 예전 APK 는 `../apk-backup/`(그대로 둠).

서명이 예전과 같은지(맥에는 apksigner 가 없어 openssl 로):
```bash
unzip -p <apk> META-INF/CERT.RSA | openssl pkcs7 -inform DER -print_certs | openssl x509 -outform DER | shasum -a 256
```
기준값: `29e84c7da84e4764716cfe158f146524e4e8dc28058dec05ac6bcd4a08e523e7`. 다르면 설치하지 말 것.

## 3. 설치 (폰을 만지기 전에 Arga 에게 먼저 묻는다 — 2026-12-08 결정)
```bash
brew install --cask android-platform-tools   # 한 번만
adb devices                                   # 폰에서 USB 디버깅 허용
adb install -r <apk>                          # -r: 기존 앱 위에 덮어 설치(데이터 유지)
```
- `INSTALL_FAILED_UPDATE_INCOMPATIBLE` 이면 서명이 다른 것 — 지우고 깔면 데이터가 사라지므로 멈추고 보고.
- `INSTALL_FAILED_VERSION_DOWNGRADE` 이면 폰의 앱이 더 새 판.

## 2026-12-11 에 바꾼 것 (가지 `admin-apk/mac-2026-12`)
- `setup-android@v3` 대신 `build-store.yml` 과 같은 "러너에 들어 있는 SDK" 단계, `build-tools;36.0.0`·`platforms;android-36`, 러너 `ubuntu-24.04`.
- compileSdk 34 → 36(설치한 플랫폼에 맞춤). **targetSdk 는 34 그대로** — 35 이상이면 화면이 상단바 밑까지 그려지는데(edge-to-edge 강제) 이 MainActivity 에는 그 처리가 없다.
  안드로이드 Gradle 플러그인은 8.2.2 그대로라 "compileSdk 36 은 더 새 플러그인 권장" 경고가 나오지만 빌드는 된다.
- `allowBackup` true → false(DECISIONS 15장 7차 S-05). 이미 설치된 앱에 덮어 설치해도 앱 안 데이터는 그대로이고, 안드로이드 자동 백업만 꺼진다.
- 빌드 뒤 `build-info.txt` 를 산출물에 함께 넣음.
- 첫 빌드: #29 성공, versionCode 29, 인증서는 윈도우 보존본(2026-11-14)과 같음.

## 홈 화면 아이콘 구분 — 관리자 · 스페셜 (2026-12-11, 시안 C-2, #30 부터)
스토어 앱과 관리자판이 이름("Kata kata")·아이콘이 같아 홈 화면에서 구별되지 않았다. 관리자판 APK 하나가 판에 따라 아이콘·이름을 바꾼다.
- **런처 항목 두 개(activity-alias)**: `.LauncherManager`(이름 "Kata 관리자", 파랑 "관리자" 스티커) · `.LauncherSpecial`(이름 "Kata 스페셜", 주황 "스페셜" 스티커).
  둘 다 `MainActivity` 를 연다. `MainActivity` 자체에는 LAUNCHER 필터가 없다. 처음 설치 때는 스페셜이 켜져 있다.
- **판 판단**(웹 코드는 고치지 않음): 페이지를 다 불러오면(`onPageFinished`), 그리고 화면에서 사라질 때 `evaluateJavascript` 로 localStorage 를 읽어 판 이름만 돌려받는다. 기준은 `src/lib/access.ts` `getEdition` 과 같다.
  - 관리자 = `sermon-base` 와 `sermon-key` 가 둘 다 있음(예전 설교문 설정) 또는 `kata-member-profile` 의 `role` 이 `admin`(그 프로필의 `key` 가 `kata-member-key` 와 같을 때만 유효)
  - 회원 = 위의 유효한 회원 프로필이 있음 또는 `bible-key`(예전 성경 키, 앞뒤 공백 빼고)가 있음
  - 어느 것도 없으면(공개판·처음 연 상태) 아무것도 바꾸지 않는다. 키 값은 네이티브로 넘어오지 않고 기록하지 않는다.
- **바뀌는 시점**: 앱이 화면에서 사라질 때(`onStop` — 홈으로 나가기·다른 앱으로 가기)만, 지금 켜진 항목과 판이 다를 때만 `setComponentEnabledSetting(..., DONT_KILL_APP)` 로 맞는 쪽을 먼저 켜고 다른 쪽을 끈다. 쓰는 도중에는 바꾸지 않는다.
- **처음 한 번은 홈 화면에서 다시 꺼내 놓아야 할 수 있다**: 런처 항목이 바뀌면 삼성 런처가 홈 화면에 놓아 둔 예전 아이콘을 지운다(앱 서랍에는 새 아이콘이 바로 생김).
  앱 서랍에서 새 아이콘을 길게 눌러 홈 화면에 다시 놓는다. 판이 바뀌지 않는 한 그 뒤로는 다시 바뀌지 않는다.
- 판을 바꾸면(관리자 회원키를 지우고 회원키를 넣는 등) 다음에 앱에서 나갈 때 아이콘이 따라 바뀐다.
- 그림: `android/icons/ic_launcher_{foreground_*_432,legacy_*_512}.png`(Pages 에 배포되지 않는 곳). 배경색은 #37C0D2 그대로.
- 미리보기 APK(`build-preview.yml`, release/public)는 같은 날 "미리보기" 보라 스티커 그림으로 바꿨다(이름은 그대로). 스토어 앱 아이콘은 그대로.
