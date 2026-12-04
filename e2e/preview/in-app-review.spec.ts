// 1.0.13 인앱 평가 요청 (2026-12-03 Arga 승인, 2026-12-04 08:52 순간·조건 변경 — src/lib/inAppReview.ts, DECISIONS.md 34장)
//
// 순간 = 사전 검색 결과가 다 나오고 2초 뒤. 조건 = 누적 사전 검색 10번 이상(이번 포함) + 사전 쓴 날(한국 날짜) 3일 이상(오늘 포함).
// · 다리 없음(지금 1.0.12 스토어 앱·관리자판과 같은 상태): 사전 검색을 여러 번 해도 호출·기록 모두 없음
// · 가짜 다리(window.KataReview — isAvailable·installedAt·request 흉내, request 횟수를 셈) + 기록 9번·3일:
//     10번째 검색 결과가 나오고 2초 전 0번 → 2초 뒤 1번 → 다시 검색해도 90일 안이라 없음
// · 기록 15번·2일(오늘 포함) → 없음 · 결과 뒤 2초 안에 새 검색 입력 → 그 순간 취소 · 오프라인 → 없음
// · 처음 채우기: 기록 없이 다리가 처음 생기면 사전 결과 저장분(kata-dict-results)의 건수·날짜로 채움(저장분은 그대로)
// · 퀴즈 결과·카드 끝·퍼즐 맞힘에서는 이제 아무 호출이 없음
//
// 사전 검색은 저장분(kata-dict-results)에 넣어 둔 결과로 뜬다(바깥 네트워크 없음). 검색 가능 표시용 키는 가짜 시험값.
// 시각은 2026-12-10 정오(한국 시각)로 고정(타이머는 그대로 흐름).

import type { Page } from "@playwright/test";
import { test, expect, setupPreview, openApp, seedStorage } from "../fixtures";
import { seedMyWordbookWords } from "../madeByMe";
import { KATA_ANSWERS, KATA_EPOCH_DAY } from "../../src/data/kataHariIniWords";

const NOW = Date.UTC(2026, 11, 10, 3, 0, 0);
const DAY_MS = 24 * 60 * 60 * 1000;
const ASKED_KEY = "kata-review-asked";
const COUNT_KEY = "kata-review-dict-count";
const DAYS_KEY = "kata-review-dict-days";
const TERMS = ["kata1", "kata2", "kata3"];

/** 스토어 앱 1.0.13 의 window.KataReview 흉내 */
async function installFakeReview(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as { __reviewCalls: number; KataReview: unknown };
    w.__reviewCalls = 0;
    w.KataReview = {
      isAvailable: () => true,
      installedAt: () => Date.now() - 30 * 24 * 60 * 60 * 1000,
      request: () => { w.__reviewCalls += 1; },
    };
  });
}

/** 사전 결과 저장분(src/lib/dictStore.ts 와 같은 모양)에 인니어 단어 결과를 넣음 */
async function seedDictResults(page: Page, recs: { term: string; savedAt: number }[]): Promise<void> {
  await page.evaluate((list) => new Promise<void>((resolve) => {
    const req = indexedDB.open("kata-dict-results", 1);
    req.onupgradeneeded = () => {
      const s = req.result.createObjectStore("results", { keyPath: "key" });
      s.createIndex("savedAt", "savedAt", { unique: false });
    };
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction("results", "readwrite");
      const st = tx.objectStore("results");
      list.forEach((r) => {
        st.put({
          key: "id_word:" + r.term,
          kind: "id_word",
          term: r.term,
          savedAt: r.savedAt,
          data: {
            word: r.term, meaning: "뜻" + r.term, meaningDetail: "", examples: [], root: "", affix: "", register: "",
            etymology: [], activeForms: [], passiveForms: [], opposites: [], similar: [], derived: [], frequency: 3, difficulty: 2,
          },
        });
      });
      tx.oncomplete = () => { db.close(); resolve(); };
    };
  }), recs);
}

/** 저장분의 키·저장 시각 전부(처음 채우기가 저장분을 바꾸지 않았는지 보려고) */
async function dictStamps(page: Page): Promise<string[]> {
  return page.evaluate(() => new Promise<string[]>((resolve) => {
    const req = indexedDB.open("kata-dict-results", 1);
    req.onsuccess = () => {
      const db = req.result;
      const r = db.transaction("results", "readonly").objectStore("results").getAll();
      r.onsuccess = () => {
        const out = (r.result as { key: string; savedAt: number }[]).map((x) => x.key + "@" + x.savedAt).sort();
        db.close();
        resolve(out);
      };
    };
  }));
}

async function prepare(
  page: Page,
  o: { bridge: boolean; count?: number; days?: string[]; dict?: { term: string; savedAt: number }[] },
): Promise<void> {
  await page.clock.setFixedTime(new Date(NOW));
  if (o.bridge) await installFakeReview(page);
  await setupPreview(page, { tier: "plus" });
  await seedStorage(page, { geminiApiKey: "e2e-test-key-not-real" });
  await openApp(page, "wordbooks");
  await seedDictResults(page, o.dict || TERMS.map((t) => ({ term: t, savedAt: NOW - 20 * DAY_MS })));
  await page.evaluate(([ck, dk, c, d]) => {
    if (c !== null) localStorage.setItem(ck as string, String(c));
    if (d !== null) localStorage.setItem(dk as string, JSON.stringify(d));
  }, [COUNT_KEY, DAYS_KEY, o.count === undefined ? null : o.count, o.days === undefined ? null : o.days] as const);
  await openApp(page, "dictionary");
}

async function calls(page: Page): Promise<number> {
  return page.evaluate(() => (window as unknown as { __reviewCalls?: number }).__reviewCalls || 0);
}

async function stored(page: Page): Promise<{ asked: string | null; count: string | null; days: string | null }> {
  return page.evaluate(([a, c, d]) => ({
    asked: localStorage.getItem(a),
    count: localStorage.getItem(c),
    days: localStorage.getItem(d),
  }), [ASKED_KEY, COUNT_KEY, DAYS_KEY]);
}

/** 검색창에 적고 검색 → 결과(뜻)가 보일 때까지 */
async function search(page: Page, term: string): Promise<void> {
  const input = page.getByPlaceholder("단어·문장 검색");
  await input.click();
  await input.fill(term);
  await input.press("Enter");
  await expect(page.getByText("뜻" + term, { exact: true }).first()).toBeVisible();
}

test("다리 없음 — 사전 검색을 여러 번 해도 호출·기록 모두 없음", async ({ page }) => {
  await prepare(page, { bridge: false });
  for (const t of TERMS) {
    await search(page, t);
    await page.waitForTimeout(400);
  }
  await page.waitForTimeout(2500);
  expect(await stored(page)).toEqual({ asked: null, count: null, days: null });
  expect(await page.evaluate(() => typeof (window as unknown as { KataReview?: unknown }).KataReview)).toBe("undefined");
});

test("가짜 다리 + 기록 9번·3일 — 10번째 검색 결과 2초 전 0번 → 2초 뒤 1번 → 다시 검색해도 90일 안이라 없음", async ({ page }) => {
  await prepare(page, { bridge: true, count: 9, days: ["2026-12-08", "2026-12-09", "2026-12-10"] });
  await search(page, "kata1");
  expect(await calls(page)).toBe(0);
  await page.waitForTimeout(1200);
  expect(await calls(page)).toBe(0); // 아직 2초 안
  await expect.poll(() => calls(page), { timeout: 4000 }).toBe(1);
  const s = await stored(page);
  expect(s.count).toBe("10");
  expect(JSON.parse(s.days || "[]")).toEqual(["2026-12-08", "2026-12-09", "2026-12-10"]);
  expect(JSON.parse(s.asked || "[]")).toEqual([NOW]);
  // 다른 말을 다시 검색 — 세기는 하지만 90일 안이라 호출 없음
  await search(page, "kata2");
  await page.waitForTimeout(2800);
  expect(await calls(page)).toBe(1);
  expect((await stored(page)).count).toBe("11");
  expect(JSON.parse((await stored(page)).asked || "[]")).toEqual([NOW]);
});

test("가짜 다리 + 기록 15번·2일(오늘 포함) — 호출 없음", async ({ page }) => {
  await prepare(page, { bridge: true, count: 15, days: ["2026-12-09", "2026-12-10"] });
  await search(page, "kata1");
  await page.waitForTimeout(2800);
  expect(await calls(page)).toBe(0);
  const s = await stored(page);
  expect(s.count).toBe("16");
  expect(JSON.parse(s.days || "[]")).toEqual(["2026-12-09", "2026-12-10"]);
  expect(s.asked).toBeNull();
});

test("가짜 다리 + 기록 9번·3일 — 결과가 나온 뒤 2초 안에 새 검색 입력을 시작하면 그 순간은 취소", async ({ page }) => {
  await prepare(page, { bridge: true, count: 9, days: ["2026-12-08", "2026-12-09", "2026-12-10"] });
  await search(page, "kata1");
  await page.waitForTimeout(500);
  const input = page.getByPlaceholder("단어·문장 검색");
  await input.click();
  await input.pressSequentially("ka");
  await page.waitForTimeout(2800);
  expect(await calls(page)).toBe(0);
  expect((await stored(page)).count).toBe("10"); // 검색은 셈
  expect((await stored(page)).asked).toBeNull();
});

test("처음 채우기 — 기록 없이 다리가 처음 생기면 사전 결과 저장분의 건수·날짜로 채우고(저장분은 그대로) 조건이 되면 1번", async ({ page }) => {
  // 저장분: 이번에 찾을 kata1(12-08) + 다른 말 9개(12-05·12-07·12-08) → 건수 9(이번 검색 빼고) + 이번 1 = 10, 날짜 12-05·07·08 + 오늘 = 4일
  const KST = 9 * 3600 * 1000;
  const at = (y: number, m: number, d: number) => Date.UTC(y, m - 1, d, 10, 0, 0) - KST;
  const dict = [{ term: "kata1", savedAt: at(2026, 12, 8) }];
  for (let i = 0; i < 9; i++) dict.push({ term: "lama" + i, savedAt: i < 3 ? at(2026, 12, 5) : i < 6 ? at(2026, 12, 7) : at(2026, 12, 8) });
  await prepare(page, { bridge: true, dict });
  const before = await dictStamps(page);
  expect(await stored(page)).toEqual({ asked: null, count: null, days: null });
  await search(page, "kata1");
  await expect.poll(() => calls(page), { timeout: 5000 }).toBe(1);
  const s = await stored(page);
  expect(s.count).toBe("10");
  expect(JSON.parse(s.days || "[]")).toEqual(["2026-12-05", "2026-12-07", "2026-12-08", "2026-12-10"]);
  expect(await dictStamps(page)).toEqual(before);
});

test("가짜 다리 — 주소로 들어온 자동 검색(이야기 \"사전에서 보기\")·최근 검색어 누름도 한 번씩 셈, 뒤로가기로 되돌아온 결과는 세지 않음", async ({ page }) => {
  await prepare(page, { bridge: true, count: 7, days: ["2026-12-08", "2026-12-09", "2026-12-10"] });
  // 자동 검색: /dictionary?q=kata1 → 8
  await openApp(page, "dictionary?q=kata1&from=story");
  await expect(page.getByText("뜻kata1", { exact: true }).first()).toBeVisible();
  await expect.poll(async () => (await stored(page)).count, { timeout: 3000 }).toBe("8");
  // 새 검색 kata2 → 9, 뒤로가기로 kata1 결과가 다시 그려짐 → 그대로 9
  await search(page, "kata2");
  await expect.poll(async () => (await stored(page)).count, { timeout: 3000 }).toBe("9");
  await page.goBack();
  await expect(page.getByText("뜻kata1", { exact: true }).first()).toBeVisible();
  await page.waitForTimeout(2500);
  expect((await stored(page)).count).toBe("9");
  expect(await calls(page)).toBe(0); // 아직 9번
  // 사전 첫 화면에서 최근 검색어 kata2 누름 → 10 → 2초 뒤 1번
  await openApp(page, "dictionary");
  await page.getByText("kata2", { exact: true }).first().click();
  await expect(page.getByText("뜻kata2", { exact: true }).first()).toBeVisible();
  await expect.poll(() => calls(page), { timeout: 4000 }).toBe(1);
  expect((await stored(page)).count).toBe("10");
});

test("가짜 다리 + 기록 9번·3일 + 오프라인 — 호출 없음", async ({ page, context }) => {
  await prepare(page, { bridge: true, count: 9, days: ["2026-12-08", "2026-12-09", "2026-12-10"] });
  await context.setOffline(true);
  await search(page, "kata1");
  await page.waitForTimeout(2800);
  expect(await calls(page)).toBe(0);
  expect((await stored(page)).asked).toBeNull();
  await context.setOffline(false);
});

// ── 퀴즈·카드·퍼즐에서는 이제 요청하지 않는다 ─────────────────────

/** 문제 2개를 정답으로 풀어 결과 화면까지 */
async function answerQuiz(page: Page): Promise<void> {
  for (let i = 0; i < 2; i++) {
    const word = page.getByText(new RegExp("^kata[01]$")).first();
    await expect(word).toBeVisible();
    const t = ((await word.textContent()) || "").trim();
    await page.getByRole("button", { name: "뜻" + t.slice(4), exact: true }).click();
    if (i === 0) await expect(page.getByText(new RegExp("^kata[01]$")).first()).not.toHaveText(t, { timeout: 5000 });
  }
  await expect(page.getByText("수고하셨습니다")).toBeVisible({ timeout: 6000 });
}

/** 카드 2장: 다음 카드로 넘겨 마지막 카드를 뒤집음 */
async function finishCards(page: Page): Promise<void> {
  await openApp(page, "study/my-wordbook");
  await page.getByRole("button", { name: "다음 카드", exact: true }).click();
  await expect(page.getByText("kata1", { exact: true }).first()).toBeVisible();
  await page.waitForTimeout(400); // 넘어오는 움직임이 끝난 뒤 누름(움직이는 중에는 뒤집지 않음)
  await page.getByText("kata1", { exact: true }).first().click();
  await expect(page.locator(".rotate-y-180").first()).toBeVisible();
}

/** 오늘의 단어 퍼즐을 한 번에 맞힘(5글자 단계, 정답은 단어 목록에서 계산) */
async function winPuzzle(page: Page): Promise<void> {
  const day = Math.floor((NOW + 9 * 3600 * 1000) / DAY_MS);
  const n = KATA_ANSWERS.length;
  const answer = KATA_ANSWERS[(((day - KATA_EPOCH_DAY) % n) + n) % n][0];
  await page.addInitScript(() => {
    if (!sessionStorage.getItem("e2e-kata-seeded")) {
      localStorage.setItem("kata-hari-ini", JSON.stringify({ days: {}, level: { cur: 5, fails: 0, fasts: 0 } }));
      sessionStorage.setItem("e2e-kata-seeded", "1");
    }
  });
  await openApp(page, "permainan/kata");
  await expect(page.locator("[data-kata-grid]")).toBeVisible();
  for (const ch of answer) await page.keyboard.press(ch);
  await page.keyboard.press("Enter");
  await expect(page.getByText("정답입니다")).toBeVisible();
}

test("가짜 다리 + 조건을 넘는 기록(50번·5일) — 퀴즈 결과·카드 끝·퍼즐 맞힘에서는 호출 없음", async ({ page }) => {
  test.setTimeout(60000);
  await prepare(page, { bridge: true, count: 50, days: ["2026-12-01", "2026-12-03", "2026-12-05", "2026-12-08", "2026-12-09"] });
  await seedMyWordbookWords(page, 2);
  await openApp(page, "quiz/my-wordbook");
  await answerQuiz(page);
  await page.waitForTimeout(2500);
  expect(await calls(page)).toBe(0);
  await finishCards(page);
  await page.waitForTimeout(2500);
  expect(await calls(page)).toBe(0);
  await winPuzzle(page);
  await page.waitForTimeout(4000);
  expect(await calls(page)).toBe(0);
  const s = await stored(page);
  expect(s.asked).toBeNull();
  expect(s.count).toBe("50"); // 사전을 쓰지 않았으니 그대로
});
