// 1.0.13 인앱 평가 요청 (2026-12-03 Arga 승인, src/lib/inAppReview.ts)
//
// · 다리 없음(지금 1.0.12 스토어 앱·관리자판과 같은 상태): 퀴즈 결과·카드 끝·퍼즐 맞힘에서 아무 일도 없고 기록도 남지 않는다
// · 가짜 다리(window.KataReview — isAvailable·installedAt·request 흉내, request 횟수를 셈) + 설치 4일 전 + 공부한 날 3일:
//     퀴즈 결과에서 1초 뒤 request 1번 → 같은 상태로 다시 퀴즈 결과 → 90일 안이라 호출 없음
//     카드 끝(마지막 카드 뒤집기)·퍼즐 맞힘에서도 1번
// · 설치 1일 전이면 없음, 오프라인이면 없음
//
// 시각은 2026-12-10 정오(한국 시각)로 고정(타이머는 그대로 흐름). 공부한 날은 훈장 일일 기록에 12-07·08·09 각 10분.

import type { Page } from "@playwright/test";
import { test, expect, setupPreview, openApp } from "../fixtures";
import { seedUsage, dayKey } from "../myInfoSeed";
import { seedMyWordbookWords } from "../madeByMe";
import { KATA_ANSWERS, KATA_EPOCH_DAY } from "../../src/data/kataHariIniWords";

const NOW = Date.UTC(2026, 11, 10, 3, 0, 0);
const DAY_MS = 24 * 60 * 60 * 1000;
const ASKED_KEY = "kata-review-asked";
const FIRST_SEEN_KEY = "kata-review-first-seen";

/** 스토어 앱 1.0.13 의 window.KataReview 흉내 */
async function installFakeReview(page: Page, installedDaysAgo: number): Promise<void> {
  await page.addInitScript((d) => {
    const w = window as unknown as { __reviewCalls: number; KataReview: unknown };
    w.__reviewCalls = 0;
    w.KataReview = {
      isAvailable: () => true,
      installedAt: () => Date.now() - d * 24 * 60 * 60 * 1000,
      request: () => { w.__reviewCalls += 1; },
    };
  }, installedDaysAgo);
}

async function prepare(page: Page, o: { bridge: boolean; installedDaysAgo?: number }): Promise<void> {
  await page.clock.setFixedTime(new Date(NOW));
  if (o.bridge) await installFakeReview(page, o.installedDaysAgo === undefined ? 4 : o.installedDaysAgo);
  await setupPreview(page, { tier: "plus" });
  await openApp(page, "wordbooks");
  const usage: Record<string, number> = {};
  usage[dayKey(2026, 12, 7)] = 10;
  usage[dayKey(2026, 12, 8)] = 10;
  usage[dayKey(2026, 12, 9)] = 10;
  await seedUsage(page, usage);
  await seedMyWordbookWords(page, 2);
}

async function calls(page: Page): Promise<number> {
  return page.evaluate(() => (window as unknown as { __reviewCalls?: number }).__reviewCalls || 0);
}

async function stored(page: Page): Promise<{ asked: string | null; firstSeen: string | null }> {
  return page.evaluate(([a, f]) => ({ asked: localStorage.getItem(a), firstSeen: localStorage.getItem(f) }), [ASKED_KEY, FIRST_SEEN_KEY]);
}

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

async function finishQuiz(page: Page): Promise<void> {
  await openApp(page, "quiz/my-wordbook");
  await answerQuiz(page);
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

test("다리 없음 — 퀴즈 결과·카드 끝·퍼즐 맞힘에서 아무 일도 없고 기록도 남지 않는다", async ({ page }) => {
  test.setTimeout(60000);
  await prepare(page, { bridge: false });
  await finishQuiz(page);
  await page.waitForTimeout(1600);
  await finishCards(page);
  await page.waitForTimeout(1600);
  await winPuzzle(page);
  await page.waitForTimeout(1600);
  expect(await stored(page)).toEqual({ asked: null, firstSeen: null });
  expect(await page.evaluate(() => typeof (window as unknown as { KataReview?: unknown }).KataReview)).toBe("undefined");
});

test("가짜 다리 + 설치 4일 전 + 공부한 날 3일 — 퀴즈 결과 1초 뒤 1번, 다시 끝내도 90일 안이라 없음", async ({ page }) => {
  test.setTimeout(60000);
  await prepare(page, { bridge: true, installedDaysAgo: 4 });
  await finishQuiz(page);
  // 결과 화면이 뜬 직후에는 아직(1초 기다림)
  expect(await calls(page)).toBe(0);
  await expect.poll(() => calls(page), { timeout: 4000 }).toBe(1);
  const s = await stored(page);
  expect(JSON.parse(s.asked || "[]")).toEqual([NOW]);
  expect(s.firstSeen).toBeNull(); // 설치 시각을 받았으므로 처음 본 날은 적지 않음
  // 다시 하기 → 결과 화면
  await page.getByRole("button", { name: "다시 하기" }).click();
  await answerQuiz(page);
  await page.waitForTimeout(2500);
  expect(await calls(page)).toBe(1);
  expect(JSON.parse((await stored(page)).asked || "[]")).toEqual([NOW]);
});

test("가짜 다리 — 카드 끝(마지막 카드 뒤집기)에서도 1번", async ({ page }) => {
  await prepare(page, { bridge: true, installedDaysAgo: 4 });
  await finishCards(page);
  await expect.poll(() => calls(page), { timeout: 4000 }).toBe(1);
});

test("가짜 다리 — 오늘의 단어 퍼즐을 맞히면 1번(정답 읽기 소리가 끝난 뒤)", async ({ page }) => {
  test.setTimeout(45000);
  await prepare(page, { bridge: true, installedDaysAgo: 4 });
  await winPuzzle(page);
  await expect.poll(() => calls(page), { timeout: 9000 }).toBe(1);
});

test("가짜 다리 + 설치 1일 전 — 호출 없음", async ({ page }) => {
  await prepare(page, { bridge: true, installedDaysAgo: 1 });
  await finishQuiz(page);
  await page.waitForTimeout(2500);
  expect(await calls(page)).toBe(0);
  expect((await stored(page)).asked).toBeNull();
});

test("가짜 다리 + 오프라인 — 호출 없음", async ({ page, context }) => {
  await prepare(page, { bridge: true, installedDaysAgo: 4 });
  await openApp(page, "quiz/my-wordbook");
  await context.setOffline(true);
  await answerQuiz(page);
  await page.waitForTimeout(2500);
  expect(await calls(page)).toBe(0);
  expect((await stored(page)).asked).toBeNull();
  await context.setOffline(false);
});
