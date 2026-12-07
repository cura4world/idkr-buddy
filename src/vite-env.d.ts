/// <reference types="vite/client" />

/** 화면 쪽 빌드 번호 — vite.config.ts 의 define 이 넣습니다("11.25-877", 미리보기 "11.25-147p", Actions 밖 "dev"). 읽을 때는 platform.webBuildLabel() */
declare const __WEB_BUILD__: string;

/** 이 빌드가 기기에 Gemini 키를 둘 수 있는가 — vite.config.ts 의 define. VITE_STORE_BUNDLE=1(스토어 앱 전용 번들)일 때만 false(2026-12-07 W2) */
declare const __GEMINI_KEY_STORE__: boolean;
