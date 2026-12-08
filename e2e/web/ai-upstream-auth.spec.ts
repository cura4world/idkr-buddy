// AI 쪽 401·403 이 사용자를 로그아웃시키지 않는가 — 2026-12-08 DECISIONS 36장.
// 일반 빌드를 스토어 앱처럼 열고(window.KataStore 흉내 + 저장된 Plus 세션), 서버(kata-public)의 AI 응답만 가짜로 줍니다.
//   · 서버 자신의 401(세션 만료)            → 로그인 화면 + "로그인이 풀렸습니다" (예전 그대로)
//   · 404 + {"error":"ai_upstream_auth"}    → 로그인 유지 + "지금은 사용할 수 없습니다" (서버가 AI 쪽 401·403 을 이렇게 바꿔 넘김)
// 그 밖의 바깥 요청은 fixtures 의 guard 가 막습니다(서버 확인 /me 실패 → 저장된 세션으로 화면이 열림).

import { Page } from "@playwright/test";
import { test, expect, openApp, appPath, seedStorage, SESSION_KEY } from "../fixtures";

const DAY = 24 * 60 * 60 * 1000;
const WORD = "kesemutan";
const UNAVAILABLE = "지금은 사용할 수 없습니다. 잠시 뒤 다시 시도하세요.";
const EXPIRED = "로그인이 풀렸습니다. 다시 로그인하세요.";

async function asStorePlus(page: Page): Promise<void> {
  await page.addInitScript(() => {
    (window as unknown as { KataStore: { version: () => string } }).KataStore = { version: () => "1.0.0" };
  });
  const session = {
    token: "e2e-token",
    user: { id: "u-e2e", email: "e2e@example.com", name: "Tes Akun", picture: "" },
    plan: { tier: "plus", until: Date.now() + 30 * DAY },
    accountId: "acc-e2e",
    savedAt: 1,
  };
  const kv: Record<string, string> = {};
  kv[SESSION_KEY] = JSON.stringify(session);
  await seedStorage(page, kv);
}

/** 서버의 AI 호출(/ai/gemini/…) 응답을 정합니다. 부른 모델 주소를 모아 돌려줍니다. */
async function mockAi(page: Page, status: number, body: unknown): Promise<string[]> {
  const urls: string[] = [];
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
  await page.route("**/ai/gemini/**", (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    urls.push(route.request().url());
    return route.fulfill({ status, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
  });
  return urls;
}

async function searchWord(page: Page): Promise<void> {
  await openApp(page, "dictionary?q=" + WORD);
}

test("AI 쪽 401·403 → 서버가 404 ai_upstream_auth: 로그인 유지 + 사용할 수 없음 안내", async ({ page }) => {
  await asStorePlus(page);
  const urls = await mockAi(page, 404, { error: "ai_upstream_auth", upstreamStatus: 403 });
  await searchWord(page);
  await expect(page.getByText(UNAVAILABLE).first()).toBeVisible({ timeout: 15000 });
  // 로그인 화면으로 가지 않음 — 사전 화면 그대로, 세션도 남아 있음
  expect(appPath(page)).toBe("/dictionary");
  await expect(page.getByRole("heading", { name: "KAMUS BAHASA INDONESIA" })).toBeVisible();
  await expect(page.getByRole("button", { name: new RegExp("Google") })).toHaveCount(0);
  await expect(page.getByText(EXPIRED)).toHaveCount(0);
  expect(await page.evaluate((k) => window.localStorage.getItem(k) !== null, SESSION_KEY)).toBe(true);
  // 모델을 끝없이 돌지 않음 — 후보 모델 수(3) 안에서 끝남
  expect(urls.length).toBeGreaterThanOrEqual(1);
  expect(urls.length).toBeLessThanOrEqual(3);
});

test("서버 자신의 401(세션 만료) → 로그인 화면 + 로그인이 풀렸습니다", async ({ page }) => {
  await asStorePlus(page);
  const urls = await mockAi(page, 401, { error: "NO_SESSION" });
  await searchWord(page);
  await expect(page.getByRole("button", { name: new RegExp("Google") })).toBeVisible({ timeout: 15000 });
  await expect(page.getByText(EXPIRED).first()).toBeVisible();
  expect(await page.evaluate((k) => window.localStorage.getItem(k), SESSION_KEY)).toBeNull();
  expect(urls.length).toBe(1);
});
