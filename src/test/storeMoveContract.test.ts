// 스토어 앱 1.0.13 의 네이티브(워크플로 안 Java)와 웹 쪽 주소 옮김 코드가 같은 약속을 쓰는지 봅니다.
// 네이티브는 CI 의 Android 빌드에서만 컴파일되므로, 여기서는 글자로 대조합니다(docs/release/10-cloudflare-move.md 5장).

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { moveHash, splitChunks } from "@/lib/originMove";

const root = process.cwd();
const storeYml = readFileSync(join(root, ".github", "workflows", "build-store.yml"), "utf8");
const apkYml = readFileSync(join(root, ".github", "workflows", "build-apk.yml"), "utf8");
const page = readFileSync(join(root, "src", "originMove", "page.ts"), "utf8");
const buildScript = readFileSync(join(root, "scripts", "build-origin-move.mjs"), "utf8");
const java = storeYml.split("MainActivity.java << 'JAVA'")[1].split("\n          JAVA\n")[0];

function javaString(name: string): string {
  const m = new RegExp("static final String " + name + " = \"([^\"]+)\"").exec(java);
  return m ? m[1] : "";
}

describe("스토어 앱 주소", () => {
  it("스토어 앱은 새 주소, 관리자판·회원판은 옛 주소 그대로", () => {
    expect(javaString("APP_BASE")).toBe("https://kata.naruve.app/idkr-buddy/");
    expect(javaString("NEW_ORIGIN")).toBe("https://kata.naruve.app");
    expect(javaString("OLD_ORIGIN")).toBe("https://cura4world.github.io");
    expect(javaString("APP_BASE").indexOf(javaString("NEW_ORIGIN") + "/")).toBe(0);
    expect(apkYml).toContain("webView.loadUrl(\"https://cura4world.github.io/idkr-buddy/\");");
    expect(apkYml).not.toContain("kata.naruve.app");
  });
});

describe("옮김 페이지", () => {
  it("가로채는 경로·APK 안 파일 이름·빌드 스크립트 출력이 같다", () => {
    expect(javaString("MOVE_PATH")).toBe("/__kata_move/index.html");
    expect(java).toContain("getAssets().open(\"kata_move/index.html\")");
    expect(buildScript).toContain("\"kata_move\"");
    expect(buildScript).toContain("\"index.html\"");
    expect(storeYml).toContain("node scripts/build-origin-move.mjs app/src/main/assets");
    // 페이지가 읽는 질의(m=export·m=import·lite=1)를 네이티브가 그대로 붙임
    expect(java).toContain("MOVE_PATH + \"?m=export\"");
    expect(java).toContain("\"&lite=1\"");
    expect(java).toContain("MOVE_PATH + \"?m=import\"");
    expect(page).toContain("q.get(\"m\")");
    expect(page).toContain("q.get(\"lite\") === \"1\"");
  });

  it("다리 이름과 메서드가 웹의 KataMoveBridge 와 같다", () => {
    expect(java).toContain("addJavascriptInterface(new MoveBridge(), \"KataMove\")");
    for (const sig of [
      "public void put(int i, int n, String text)",
      "public int chunkCount()",
      "public String chunk(int i)",
      "public String hash()",
      "public String pending()",
      "public void finish(final String stage, final String hash, final String resultJson)",
      "public void fail(final String stage, final String code)",
    ]) {
      const at = java.indexOf(sig);
      expect(at, sig).toBeGreaterThan(0);
      expect(java.slice(Math.max(0, at - 80), at), sig).toContain("@JavascriptInterface");
    }
  });

  it("조각 크기와 지문 끝(글 길이 36진수)이 두 쪽에서 같다", () => {
    expect(java).toContain("MOVE_CHUNK_CHARS = 256 * 1024");
    expect(splitChunks("x".repeat(256 * 1024 + 1)).length).toBe(2);
    expect(java).toContain("hash.endsWith(\"-\" + Long.toString(sb.length(), 36))");
    const t = "가".repeat(70000);
    expect(moveHash(t).endsWith("-" + t.length.toString(36))).toBe(true);
  });

  it("네이티브가 읽는 결과 모양(plan: raw·done·merge)을 페이지가 보낸다", () => {
    expect(java).toContain("optString(\"plan\", \"\")");
    expect(page).toContain("plan: \"raw\"");
    expect(page).toContain("JSON.stringify({ plan })");
  });
});

describe("실패 흉내 스위치", () => {
  it("손으로 돌린 빌드에서만 켜지고, 켠 빌드는 이름·산출물이 다르다", () => {
    expect(storeYml).toContain("github.event_name == 'workflow_dispatch' && inputs.failsim && '1' || '0'");
    expect(storeYml).toContain("def failSim = System.getenv('KATA_MOVE_FAILSIM') == '1'");
    expect(storeYml).toContain("(failSim ? '-failsim' : '')");
    expect(storeYml).toContain("buildConfigField 'boolean', 'MOVE_FAIL_SIM', failSim ? 'true' : 'false'");
    expect(storeYml).toContain("name: kata-kata-store-aab-FAILSIM-internal-only");
    expect(storeYml).toContain("if: env.SIGNED == '1' && env.KATA_MOVE_FAILSIM != '1'");
  });

  it("흉내 코드는 모두 상수 조건 안에 있어 꺼진 빌드에서 컴파일되지 않는다 · 빌드 끝 검사가 있다", () => {
    const marker = "KATA_MOVE_FAILSIM_USED";
    let from = 0;
    let n = 0;
    for (;;) {
      const at = java.indexOf(marker, from);
      if (at < 0) break;
      n++;
      const before = java.slice(Math.max(0, at - 400), at);
      expect(before).toContain("if (BuildConfig.MOVE_FAIL_SIM) {");
      from = at + marker.length;
    }
    expect(n).toBe(2);
    // 흉내 안내 글자와 FAILSIM 실패 코드도 조건 안에만
    for (const s of ["기록 옮기기 실패 흉내 켜짐", "\"FAILSIM\""]) {
      const at = java.indexOf(s);
      expect(at, s).toBeGreaterThan(0);
      expect(java.slice(Math.max(0, at - 500), at), s).toContain("if (BuildConfig.MOVE_FAIL_SIM) {");
    }
    expect(storeYml).toContain("grep -a -o KATA_MOVE_FAILSIM_USED | wc -l");
    expect(storeYml).toContain("흉내가 꺼진 빌드에 흉내 코드가 들어 있습니다");
  });
});

describe("워크플로 안 Java 규칙", () => {
  it("큰따옴표 이스케이프가 없다 (CLAUDE.md 금지 사항)", () => {
    expect(java.indexOf("\\\"")).toBe(-1);
  });

  it("상단바 색은 여전히 setContentView 뒤에서 정한다", () => {
    expect(java.indexOf("setContentView(root);")).toBeGreaterThan(0);
    expect(java.indexOf("WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView())"))
      .toBeGreaterThan(java.indexOf("setContentView(root);"));
  });
});
