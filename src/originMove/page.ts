// src/originMove/page.ts
// 주소 옮김용 작은 페이지(스토어 앱 1.0.13 의 APK 안에 담김). 앱 코드는 하나도 불러오지 않습니다.
// scripts/build-origin-move.mjs 가 이 파일을 HTML 한 장(kata_move/index.html)으로 묶고,
// 네이티브가 옛 주소·새 주소의 "/__kata_move/index.html" 요청을 가로채 이 페이지를 돌려줍니다(인터넷 불필요).
//   ?m=export : 옛 주소에서 — 저장분을 묶어 KataMove.put 으로 조각을 넘기고 finish("export", 지문, 요약)
//               (&lite=1 이면 다시 만들 수 있는 글을 뺀 가벼운 묶음)
//   ?m=import : 새 주소에서 — KataMove 에서 묶음을 받아 그대로 넣고 finish("import", 지문, {plan})
// 설계: docs/release/10-cloudflare-move.md 5장

import {
  countDump,
  exportOrigin,
  getBridge,
  importRaw,
  liteMoveDbs,
  planImport,
  pullDumpFromBridge,
  pushDumpToBridge,
} from "@/lib/originMove";

function codeOf(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e);
  return (m || "FAILED").slice(0, 80);
}

async function run(): Promise<void> {
  const b = getBridge();
  if (!b || !b.finish || !b.fail) return; // 앱 밖에서 열린 경우 — 아무것도 하지 않음
  let mode = "";
  let lite = false;
  try {
    const q = new URLSearchParams(location.search);
    mode = q.get("m") || "";
    lite = q.get("lite") === "1";
  } catch (e) {
    mode = "";
  }
  if (mode === "export") {
    try {
      // lite=1: 다시 만들 수 있는 글(사전 결과 등)을 빼고 묶음 — 큰 묶음으로 실패했을 때 네이티브가 다시 부름
      const dump = await exportOrigin({ from: location.origin, dbs: lite ? liteMoveDbs() : undefined });
      const hash = pushDumpToBridge(b, dump);
      b.finish("export", hash, JSON.stringify({ counts: countDump(dump) }));
    } catch (e) {
      b.fail("export", codeOf(e));
    }
    return;
  }
  if (mode === "import") {
    try {
      const { dump, hash } = pullDumpFromBridge(b);
      const plan = planImport(localStorage, hash);
      if (plan === "raw") {
        const mark = await importRaw(dump, hash);
        b.finish("import", hash, JSON.stringify({ plan: "raw", how: mark.how, counts: mark.counts }));
      } else {
        // done: 이미 끝남 / merge: 앱이 켜진 뒤 합치기(originMoveMerge.ts)로 넘김
        b.finish("import", hash, JSON.stringify({ plan }));
      }
    } catch (e) {
      b.fail("import", codeOf(e));
    }
    return;
  }
  b.fail("page", "BAD_MODE");
}

void run();
