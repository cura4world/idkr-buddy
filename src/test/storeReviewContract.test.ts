/// <reference types="node" />
// (위 한 줄: 이 시험은 워크플로 파일을 직접 읽으므로 node 타입이 필요합니다)
// 1.0.13 인앱 평가 요청 — 네이티브 다리와 웹의 약속을 글자로 대조합니다.
//   · 스토어 앱(build-store.yml)에만 window.KataReview 가 있고, 메서드 3개에 @JavascriptInterface 가 붙어 있다
//   · Play 인앱 리뷰 라이브러리 줄이 있다
//   · 관리자판(build-apk.yml)·미리보기(build-preview.yml)에는 KataReview 가 없다(그 앱들에서는 웹이 아무것도 하지 않아야 함)
//   · YAML 안 Java 에 큰따옴표 이스케이프가 없다(CLAUDE.md 금지 사항)
//   · 웹(src/lib/inAppReview.ts)이 같은 이름을 쓴다

import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const read = (...p: string[]) => fs.readFileSync(path.join(ROOT, ...p), "utf8");

const store = read(".github", "workflows", "build-store.yml");
const apk = read(".github", "workflows", "build-apk.yml");
const preview = read(".github", "workflows", "build-preview.yml");
const web = read("src", "lib", "inAppReview.ts");

/** MainActivity.java 를 만드는 heredoc 부분만 */
function javaBlock(yml: string): string {
  const start = yml.indexOf("MainActivity.java << 'JAVA'");
  expect(start, "MainActivity.java heredoc 이 있어야 합니다").toBeGreaterThan(-1);
  const end = yml.indexOf("\n          JAVA", start);
  expect(end).toBeGreaterThan(start);
  return yml.slice(start, end);
}

/** class 이름부터 그 안쪽 끝까지(중괄호 짝) */
function classBody(java: string, name: string): string {
  const at = java.indexOf("private class " + name + " {");
  expect(at, name + " 클래스가 있어야 합니다").toBeGreaterThan(-1);
  let depth = 0;
  for (let i = java.indexOf("{", at); i < java.length; i++) {
    const c = java.charAt(i);
    if (c === "{") depth++;
    else if (c === "}") {
      depth--;
      if (depth === 0) return java.slice(at, i + 1);
    }
  }
  throw new Error("중괄호 짝이 맞지 않습니다");
}

describe("스토어 앱 KataReview 다리 (build-store.yml)", () => {
  const java = javaBlock(store);
  const bridge = classBody(java, "ReviewBridge");

  it("Play 인앱 리뷰 라이브러리 2.0.2", () => {
    expect(store).toContain("implementation 'com.google.android.play:review:2.0.2'");
  });

  it("리뷰 API import 3개", () => {
    for (const cls of ["ReviewInfo", "ReviewManager", "ReviewManagerFactory"]) {
      expect(java).toContain("import com.google.android.play.core.review." + cls + ";");
    }
  });

  it("window.KataReview 로 등록", () => {
    expect(java).toContain("webView.addJavascriptInterface(new ReviewBridge(), \"KataReview\");");
  });

  it("메서드 3개 모두 @JavascriptInterface", () => {
    const sigs = ["public boolean isAvailable()", "public long installedAt()", "public void request()"];
    for (const sig of sigs) {
      const re = new RegExp("@JavascriptInterface\\s+" + sig.replace(new RegExp("[()]", "g"), "\\$&"));
      expect(re.test(bridge), sig).toBe(true);
    }
    expect(bridge.split("@JavascriptInterface").length - 1).toBe(3);
  });

  it("설치 시각은 firstInstallTime, 요청은 UI 스레드에서 requestReviewFlow → launchReviewFlow", () => {
    expect(bridge).toContain("firstInstallTime");
    expect(bridge).toContain("runOnUiThread");
    expect(bridge).toContain("ReviewManagerFactory.create(MainActivity.this)");
    expect(bridge).toContain("requestReviewFlow()");
    expect(bridge).toContain("launchReviewFlow(MainActivity.this, info)");
    expect(bridge.indexOf("requestReviewFlow")).toBeLessThan(bridge.indexOf("launchReviewFlow"));
  });

  it("실패는 조용히 — 다리 안의 예외를 잡는다", () => {
    expect(bridge.split("catch (Exception e)").length - 1).toBeGreaterThanOrEqual(3);
  });

  it("YAML 안 Java 에 큰따옴표 이스케이프(\\\") 없음", () => {
    expect(java.indexOf("\\\"")).toBe(-1);
  });
});

describe("관리자판·미리보기에는 KataReview 가 없다", () => {
  it("build-apk.yml", () => {
    expect(apk).not.toContain("KataReview");
    expect(apk).not.toContain("play:review");
  });
  it("build-preview.yml", () => {
    expect(preview).not.toContain("KataReview");
    expect(preview).not.toContain("play:review");
  });
});

describe("웹이 같은 이름을 쓴다 (src/lib/inAppReview.ts)", () => {
  // 2026-12-04 1-2단계: 웹은 설치 시각을 조건에 쓰지 않아 installedAt 은 부르지 않음(앱 쪽 3개 메서드는 위에서 그대로 확인) — 사용자 결정
  it("window.KataReview 와 웹이 부르는 메서드 2개(isAvailable·request)", () => {
    expect(web).toContain("KataReview");
    for (const m of ["isAvailable", "request"]) expect(web).toContain("b." + m);
  });
  it("스토어 앱일 때만", () => {
    expect(web).toContain("isStoreApp()");
  });
});
