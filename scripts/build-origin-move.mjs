// scripts/build-origin-move.mjs
// 주소 옮김용 작은 페이지(src/originMove/page.ts)를 스크립트가 안에 든 HTML 한 장으로 묶습니다.
// 스토어 앱 1.0.13 빌드(build-store.yml)가 이 결과를 app/src/main/assets/kata_move/index.html 로 넣습니다.
// 설계: docs/release/10-cloudflare-move.md 5장
//
//   node scripts/build-origin-move.mjs <출력 폴더>
//   (출력 폴더를 주지 않으면 저장소 밖 임시 폴더에 만들고 경로를 알려 줍니다)

import { build } from "esbuild";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = process.argv[2] ? resolve(process.argv[2]) : join(tmpdir(), "kata-move-build");

const result = await build({
  entryPoints: [join(root, "src", "originMove", "page.ts")],
  bundle: true,
  write: false,
  format: "iife",
  // Android 7(최소 SDK 24)의 웹뷰도 Play 로 갱신되지만, 갱신 안 된 기기를 위해 낮게 둡니다
  target: ["es2017", "chrome60"],
  minify: true,
  legalComments: "none",
  alias: { "@": join(root, "src") },
  logLevel: "warning",
});

const js = result.outputFiles[0].text;
// 스크립트 안에 닫는 태그 글자가 있으면 HTML 이 끊기므로 막습니다
if (js.toLowerCase().indexOf("</script") !== -1) {
  console.error("묶은 스크립트에 </script 글자가 있습니다 — HTML 에 넣을 수 없습니다");
  process.exit(1);
}

const html =
  "<!doctype html><html><head><meta charset=\"utf-8\">" +
  "<meta name=\"robots\" content=\"noindex\"><title>Kata kata</title></head>" +
  "<body><script>" + js + "</script></body></html>\n";

const dir = join(outDir, "kata_move");
mkdirSync(dir, { recursive: true });
const file = join(dir, "index.html");
writeFileSync(file, html, "utf8");
console.log("만듦: " + file + " (" + html.length + " bytes)");
