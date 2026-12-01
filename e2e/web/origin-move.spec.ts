// 화면 주소 옮김(1.0.13) — APK 안에 담길 작은 페이지를 실제 Chromium 에서 돌려 봅니다(docs/release/10-cloudflare-move.md 8장).
// 네이티브의 요청 가로채기(shouldInterceptRequest)는 context.route 로, KataMove 다리는 addInitScript 로 흉내 냅니다.
// 바깥 요청은 모두 막아 "인터넷 없이 옮겨지는지"도 함께 봅니다. 앱 서버(web 프로젝트의 4318)는 쓰지 않습니다.

import { test, expect, BrowserContext } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const OLD = "https://cura4world.github.io";
const NEW = "https://kata.naruve.app";
let MOVE_HTML = "";

test.beforeAll(() => {
  const out = join(process.cwd(), "test-results", "kata-move-page");
  execFileSync(process.execPath, [join(process.cwd(), "scripts", "build-origin-move.mjs"), out], { stdio: "ignore" });
  MOVE_HTML = readFileSync(join(out, "kata_move", "index.html"), "utf8");
});

interface Ev { stage: string; hash?: string; result?: Record<string, unknown>; fail?: string }

async function setup(ctx: BrowserContext) {
  const events: Ev[] = [];
  const parts: string[] = [];
  let hash = "";
  await ctx.route("**/*", (route) => {
    const u = new URL(route.request().url());
    if (u.pathname === "/__kata_move/index.html") return route.fulfill({ status: 200, contentType: "text/html", body: MOVE_HTML });
    if (u.pathname === "/seed.html") return route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>s</title>" });
    return route.abort();
  });
  await ctx.exposeBinding("__nativePut", (_s, i: number, n: number, t: string) => { parts[i] = t; parts.length = n; });
  await ctx.exposeBinding("__nativeFinish", (_s, stage: string, h: string, r: string) => {
    events.push({ stage, hash: h, result: JSON.parse(r) });
    if (stage === "export") hash = h;
  });
  await ctx.exposeBinding("__nativeFail", (_s, stage: string, code: string) => { events.push({ stage, fail: code }); });
  return { events, snapshot: () => ({ parts: parts.slice(), hash }) };
}

test("옛 출처에서 묶어 새 출처에 넣고, 다시 돌려도 두 배가 되지 않으며, 옛 출처는 그대로", async ({ browser }) => {
  const ctx = await browser.newContext();
  const { events, snapshot } = await setup(ctx);

  // 1) 옛 출처에 기록
  const p1 = await ctx.newPage();
  await p1.goto(OLD + "/seed.html");
  await p1.evaluate(async () => {
    localStorage.setItem("kata-words", JSON.stringify([{ id: "u1", word: "bandara", meaning: "공항", categoryId: "c1" }]));
    localStorage.setItem("kata-public-session", "{\"token\":\"t\"}");
    await new Promise<void>((res, rej) => {
      const r = indexedDB.open("kata-medali", 1);
      r.onupgradeneeded = () => { r.result.createObjectStore("daily", { keyPath: "date" }); };
      r.onsuccess = () => {
        const tx = r.result.transaction("daily", "readwrite");
        tx.objectStore("daily").put({ date: "2026-12-01", points: { game: 30 }, total: 30, at: new Date(5) });
        tx.oncomplete = () => { r.result.close(); res(); };
      };
      r.onerror = () => rej(r.error);
    });
    await new Promise<void>((res) => {
      const r = indexedDB.open("kata-tts-audio", 1);
      r.onupgradeneeded = () => { r.result.createObjectStore("a", { keyPath: "k" }); };
      r.onsuccess = () => {
        const tx = r.result.transaction("a", "readwrite");
        tx.objectStore("a").put({ k: "x", b: new Blob(["abc"]) });
        tx.oncomplete = () => { r.result.close(); res(); };
      };
    });
  });

  // 2) 내보내기
  await p1.addInitScript(() => {
    const w = window as unknown as Record<string, (...a: unknown[]) => void> & { KataMove?: unknown };
    w.KataMove = {
      put: (i: number, n: number, t: string) => w.__nativePut(i, n, t),
      finish: (s: string, h: string, r: string) => w.__nativeFinish(s, h, r),
      fail: (s: string, c: string) => w.__nativeFail(s, c),
    };
  });
  await p1.goto(OLD + "/__kata_move/index.html?m=export");
  await expect.poll(() => events.filter((e) => e.stage === "export").length).toBe(1);
  expect(events.find((e) => e.stage === "export")?.fail).toBeUndefined();
  const oldDbs = await p1.evaluate(async () => (await indexedDB.databases()).map((d) => d.name).sort());
  expect(oldDbs).toEqual(["kata-medali", "kata-tts-audio"]); // 없는 DB 를 새로 만들지 않음
  expect(await p1.evaluate(() => localStorage.getItem("kata-origin-move"))).toBeNull(); // 옛 출처에 아무것도 쓰지 않음

  // 3) 받아 넣기 (두 번)
  const snap = snapshot();
  const p2 = await ctx.newPage();
  await p2.addInitScript((s: { parts: string[]; hash: string }) => {
    const w = window as unknown as Record<string, (...a: unknown[]) => void> & { KataMove?: unknown };
    w.KataMove = {
      chunkCount: () => s.parts.length,
      chunk: (i: number) => s.parts[i],
      hash: () => s.hash,
      finish: (st: string, h: string, r: string) => w.__nativeFinish(st, h, r),
      fail: (st: string, c: string) => w.__nativeFail(st, c),
    };
  }, snap);
  await p2.goto(NEW + "/__kata_move/index.html?m=import");
  await expect.poll(() => events.filter((e) => e.stage === "import").length).toBe(1);
  await p2.goto(NEW + "/__kata_move/index.html?m=import");
  await expect.poll(() => events.filter((e) => e.stage === "import").length).toBe(2);

  const imports = events.filter((e) => e.stage === "import");
  expect(imports[0].result?.plan).toBe("raw");
  expect(imports[1].result?.plan).toBe("done");

  const state = await p2.evaluate(async () => {
    const daily = await new Promise<unknown[]>((res) => {
      const r = indexedDB.open("kata-medali");
      r.onsuccess = () => {
        const q = r.result.transaction("daily").objectStore("daily").getAll();
        q.onsuccess = () => { r.result.close(); res(q.result); };
      };
    });
    const d0 = daily[0] as { total: number; at: unknown };
    return {
      words: localStorage.getItem("kata-words"),
      session: localStorage.getItem("kata-public-session"),
      dbs: (await indexedDB.databases()).map((d) => d.name).sort(),
      days: daily.length,
      total: d0.total,
      atIsDate: d0.at instanceof Date,
    };
  });
  expect(state.words).toContain("bandara");
  expect(state.session).toBe("{\"token\":\"t\"}");
  expect(state.dbs).toEqual(["kata-medali"]); // 소리 캐시는 옮기지 않음
  expect(state.days).toBe(1);
  expect(state.total).toBe(30);
  expect(state.atIsDate).toBe(true);
  await ctx.close();
});

test("새 출처를 이미 쓰고 있으면 그대로 넣지 않고 합치기로 넘긴다", async ({ browser }) => {
  const ctx = await browser.newContext();
  const { events, snapshot } = await setup(ctx);
  const p1 = await ctx.newPage();
  await p1.goto(OLD + "/seed.html");
  await p1.evaluate(() => { localStorage.setItem("kata-words", "[{\"id\":\"u1\",\"word\":\"a\",\"categoryId\":\"c\"}]"); });
  await p1.addInitScript(() => {
    const w = window as unknown as Record<string, (...a: unknown[]) => void> & { KataMove?: unknown };
    w.KataMove = {
      put: (i: number, n: number, t: string) => w.__nativePut(i, n, t),
      finish: (s: string, h: string, r: string) => w.__nativeFinish(s, h, r),
      fail: (s: string, c: string) => w.__nativeFail(s, c),
    };
  });
  await p1.goto(OLD + "/__kata_move/index.html?m=export");
  await expect.poll(() => events.filter((e) => e.stage === "export").length).toBe(1);

  const p2 = await ctx.newPage();
  await p2.goto(NEW + "/seed.html");
  await p2.evaluate(() => { localStorage.setItem("kata-categories", "[]"); }); // 앱이 한 번 열린 새 출처
  await p2.addInitScript((s: { parts: string[]; hash: string }) => {
    const w = window as unknown as Record<string, (...a: unknown[]) => void> & { KataMove?: unknown };
    w.KataMove = {
      chunkCount: () => s.parts.length,
      chunk: (i: number) => s.parts[i],
      hash: () => s.hash,
      finish: (st: string, h: string, r: string) => w.__nativeFinish(st, h, r),
      fail: (st: string, c: string) => w.__nativeFail(st, c),
    };
  }, snapshot());
  await p2.goto(NEW + "/__kata_move/index.html?m=import");
  await expect.poll(() => events.filter((e) => e.stage === "import").length).toBe(1);
  expect(events.find((e) => e.stage === "import")?.result?.plan).toBe("merge");
  expect(await p2.evaluate(() => localStorage.getItem("kata-words"))).toBeNull(); // 덮어쓰지 않음
  await ctx.close();
});
