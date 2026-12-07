import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react-swc";
import path from "path";

export default defineConfig({
  plugins: [react()],
  // 시험은 지금의 GitHub Pages 번들(관리자판·회원판·스토어 앱 공용)과 같게 — 키를 둘 수 있음(vite.config.ts 와 같은 이름)
  define: {
    __GEMINI_KEY_STORE__: "true",
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
});
