import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { VitePWA } from "vite-plugin-pwa";
import fs from "fs";
import type { Plugin } from "vite";

// .well-known 폴더를 빌드 output에 복사하는 플러그인
function copyWellKnown(): Plugin {
  return {
    name: "copy-well-known",
    closeBundle() {
      const src = "public/.well-known";
      const dest = "dist/.well-known";
      if (fs.existsSync(src)) {
        fs.mkdirSync(dest, { recursive: true });
        fs.readdirSync(src).forEach((file) => {
          fs.copyFileSync(`${src}/${file}`, `${dest}/${file}`);
        });
      }
    },
  };
}

// @fontsource 글꼴 CSS 는 woff2 뒤에 woff(옛 형식) 대체 주소를 함께 적어 둡니다. 앱이 도는 웹뷰·브라우저는
// 모두 woff2 를 읽으므로 woff 주소를 걷어내 빌드(=APK)에 woff 파일이 들어가지 않게 합니다(약 1.6MB 절약).
// 글꼴 CSS 는 src/fonts.ts 에서 JS import 로 불러야 이 변환을 거칩니다(CSS @import 로 넣으면 거치지 않음).
function woff2Only(): Plugin {
  const woffSrc = new RegExp(",\\s*url\\([^)]*\\.woff\\)\\s*format\\(['\"]woff['\"]\\)", "g");
  return {
    name: "woff2-only",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("/@fontsource/") || !id.endsWith(".css")) return null;
      return { code: code.replace(woffSrc, ""), map: null };
    },
  };
}

/**
 * 화면 쪽 빌드 번호(2026-11-25 Arga 승인 ⑥) — 앱 정보의 "Kata kata 1.0.11 · 11.25-877" 뒷부분.
 * 앞의 1.0.11 은 앱 껍데기 번호라 main 배포로 화면을 고쳐도 바뀌지 않으므로, 오류 신고 때 어느 화면 판인지 가리려고 붙입니다.
 *   "월.일(한국 시간, 빌드한 날)-GitHub Actions 실행 번호". 미리보기 빌드(VITE_PREVIEW=1)는 그 워크플로의 번호라 끝에 "p".
 *   Actions 밖(이 PC 의 개발·빌드)은 "dev". GITHUB_RUN_NUMBER 는 Actions 가 모든 단계에 넣어 주는 값이라 워크플로를 고치지 않습니다.
 */
function webBuildLabel(): string {
  const run = String(process.env.GITHUB_RUN_NUMBER || "").trim();
  if (!run) return "dev";
  const kst = new Date(Date.now() + 9 * 3600 * 1000);
  const md = kst.getUTCMonth() + 1 + "." + String(kst.getUTCDate()).padStart(2, "0");
  return md + "-" + run + (process.env.VITE_PREVIEW === "1" ? "p" : "");
}

export default defineConfig(({ mode }) => ({
  base: '/idkr-buddy/',
  define: {
    __WEB_BUILD__: JSON.stringify(webBuildLabel()),
    // 이 빌드가 기기에 Gemini 키를 둘 수 있는가(2026-12-07 W2, Tu tu DECISIONS 35장 방식). VITE_STORE_BUNDLE=1 로 만든
    // 스토어 앱 전용 번들만 false — 그 번들에는 키 저장 이름·읽기·쓰기 코드가 들어가지 않는다(src/lib/gemini.ts·geminiText.ts·preview.ts).
    // 지금은 그 값을 넣는 워크플로가 없다: GitHub Pages(관리자판·회원판·스토어 앱 1.0.13 까지 공용)·미리보기는 true 로 예전과 같다.
    // 스토어 앱이 자기 주소(1.0.14 kata.naruve.app)로 옮겨 따로 빌드될 때 그 빌드에 붙인다.
    __GEMINI_KEY_STORE__: JSON.stringify(process.env.VITE_STORE_BUNDLE !== "1"),
  },
  server: {
    // 개발 서버는 이 PC 에서만 열립니다. 예전 값 "::" 는 같은 와이파이의 다른 기기에서도 접속됐고,
    // vite 개발 서버의 알려진 취약점(파일 읽기 등)이 그대로 드러났습니다(2026-11-14 보안 재검토).
    // 폰에서 개발 서버를 직접 봐야 할 때만 `npx vite --host` 로 잠깐 엽니다.
    host: "localhost",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [
    woff2Only(),
    react(),
    mode === "development" && componentTagger(),
    copyWellKnown(),
    VitePWA({
      // 미리보기 APK(VITE_PREVIEW=1)는 APK 안의 파일을 바로 엽니다. 서비스워커를 만들지도,
      // 등록하지도 않습니다(registerSW.js 가 index.html 에 들어가지 않음).
      disable: process.env.VITE_PREVIEW === "1",
      registerType: "autoUpdate",
      workbox: {
        globPatterns: ["**/*.{js,mjs,css,html,ico,png,svg,woff2,json}"],
        // 메인 번들이 기본 한도(2MiB)에 닿아 넘으면 캐시에서 빠지고 빌드가 실패합니다.
        // 오프라인에서도 앱이 열리도록 메인 번들은 반드시 캐시돼야 하므로 한도를 올립니다.
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        // 단어장 색연필 그림(src/data/illust → assets/illust-*.json)은 설치 때 한꺼번에 받지 않고,
        // 그 단어장을 열 때 받은 것만 폰에 남깁니다(src/lib/illust.ts).
        // 글꼴(약 2.5MB, Gowun Dodum 은 95조각)도 설치 때 한꺼번에 받지 않습니다. 화면에 나온 글자가 든
        // 조각만 처음 볼 때 받아 "kata-fonts" 에 남깁니다. 파일 이름에 해시가 있어 글꼴이 바뀔 때만 새로 받습니다.
        // (미리보기 APK 는 웹 파일을 APK 안에 담아 이 캐시와 상관없이 오프라인에서도 글꼴이 나옵니다. 스토어 앱은
        //  GitHub Pages 를 원격으로 열기 때문에 이 캐시에 받아 둔 글꼴 조각만 오프라인에서 나옵니다 — C-26.)
        // 사전 정정 목록(dict-corrections.json)도 미리 담지 않습니다 — 담으면 배포 전 사본을 계속 주어
        // "하루 한 번 새로 받기"가 의미가 없어집니다(2026-11-23, src/lib/dictCorrections.ts 가 no-store 로 받음).
        globIgnores: ["**/illust-*.json", "**/*.woff2", "**/*.woff", "**/dict-corrections.json"],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.includes("/assets/") && url.pathname.endsWith(".woff2"),
            handler: "CacheFirst",
            options: {
              cacheName: "kata-fonts",
              expiration: { maxEntries: 160 },
            },
          },
          {
            urlPattern: ({ url }) => url.pathname.includes("/assets/illust-") && url.pathname.endsWith(".json"),
            handler: "CacheFirst",
            options: {
              cacheName: "kata-illust",
              expiration: { maxEntries: 80 },
            },
          },
        ],
        // 저장소 규칙: 정규식 리터럴 대신 new RegExp (C-27)
        navigateFallbackDenylist: [new RegExp("^/~oauth"), new RegExp("^/\\.well-known/")],
      },
      manifest: {
        name: "Kata kata - 인도네시아어 단어장",
        short_name: "Kata kata",
        description: "인도네시아어-한국어 단어 학습 앱",
        theme_color: "#F3EFEA",
        background_color: "#F3EFEA",
        display: "standalone",
        orientation: "portrait",
        start_url: "/idkr-buddy/",
        icons: [
          {
            src: "/idkr-buddy/icon-192x192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any maskable"
          },
          {
            src: "/idkr-buddy/icon-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any maskable"
          }
        ],
      },
    }),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
