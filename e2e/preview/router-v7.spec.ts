// react-router 6.30 → 7.18 이전(2026-12-07 W2 B2) — 주소로 바로 들어오기·?q= 진입·첫 칸 뒤로가기·앱 안 이동 뒤 뒤로가기·없는 주소·옮긴 주소
//
// 7 은 라우터 상태 바꿈을 React.startTransition 으로 감싸고(화면이 바뀌는 순서), 첫 칸의 location.key 는 6 과 같은 "default" 입니다.
// goBackOr(src/lib/nav.ts)는 그 "default" 에 기대어 첫 진입이면 폴백, 아니면 navigate(-1) 을 고릅니다 — 두 갈래를 모두 봅니다.

import { test, expect, setupPreview, openApp, appPath } from "../fixtures";

const H1 = "header h1";

test("주소로 바로 들어오기 — 진입 화면 헤더가 그대로 뜬다", async ({ page }) => {
  await setupPreview(page, { tier: "plus" });
  const cases: [string, string][] = [
    ["wordbooks", "KOSAKATA"],
    ["dictionary", "KAMUS BAHASA INDONESIA"],
    ["insight", "WAWASAN INDONESIA"],
  ];
  for (const [path, title] of cases) {
    await openApp(page, path);
    await expect(page.locator(H1).first()).toHaveText(title);
    expect(appPath(page)).toBe("/" + path);
  }
});

test("?q= 로 들어온 사전 — 검색창에 그 말이 적힌다(주소 검색어를 읽음)", async ({ page }) => {
  await setupPreview(page, { tier: "plus" });
  await openApp(page, "dictionary?q=rumah");
  await expect(page.getByPlaceholder("단어·문장 검색")).toHaveValue("rumah");
  expect(appPath(page)).toBe("/dictionary");
});

test("첫 칸에서 화면의 뒤로 — 들어오기 전 화면이 없으니 홈으로(location.key = default)", async ({ page }) => {
  await setupPreview(page, { tier: "plus" });
  await openApp(page, "wordbooks");
  await page.locator('button[title="뒤로"]').first().click();
  await expect.poll(() => appPath(page)).toBe("/");
});

test("앱 안에서 옮긴 뒤 화면의 뒤로·폰 뒤로·앞으로 — 기록이 그대로 쌓이고 되돌아간다", async ({ page }) => {
  await setupPreview(page, { tier: "plus" });
  await openApp(page, "");
  await page.getByText("단어장", { exact: true }).first().click();
  await expect.poll(() => appPath(page)).toBe("/wordbooks");
  await expect(page.locator(H1).first()).toHaveText("KOSAKATA");
  // 화면의 뒤로(goBackOr → navigate(-1))
  await page.locator('button[title="뒤로"]').first().click();
  await expect.poll(() => appPath(page)).toBe("/");
  // 브라우저 앞으로·뒤로(폰 뒤로가기와 같은 popstate)
  await page.goForward();
  await expect.poll(() => appPath(page)).toBe("/wordbooks");
  await expect(page.locator(H1).first()).toHaveText("KOSAKATA");
  await page.goBack();
  await expect.poll(() => appPath(page)).toBe("/");
});

test("없는 주소는 404 화면, 홈으로(replace) 뒤 뒤로가기는 404 로 돌아가지 않음 · 옮긴 주소 /insight/tips → /insight/cards", async ({ page }) => {
  await setupPreview(page, { tier: "plus" });
  await openApp(page, "");
  await openApp(page, "no-such-page-w2");
  await expect(page.locator(H1).first()).toHaveText("HALAMAN TIDAK DITEMUKAN");
  await expect(page.getByText("404", { exact: true })).toBeVisible();
  await page.getByText("홈으로", { exact: true }).click();
  await expect.poll(() => appPath(page)).toBe("/");
  // 홈으로는 replace 라 404 칸이 홈으로 바뀜 — 뒤로가면 그 앞 칸(첫 홈)
  await page.goBack();
  await expect.poll(() => appPath(page)).toBe("/");

  await openApp(page, "insight/tips");
  await expect.poll(() => appPath(page)).toBe("/insight/cards");
});
