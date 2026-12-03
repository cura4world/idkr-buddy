// 카드 자동 재생 중 폰 뒤로가기 — 화면을 떠나면 읽기가 더 이어지지 않아야 한다 (2026-12-04 W1 B1)
//
// 증상: 단어장 → 카드로 외우기 → ▶ 자동 재생 중 폰 뒤로가기 → 화면은 바뀌는데 읽기가 계속되고 다른 메뉴 소리와 겹침.
// 폰 뒤로가기는 화면의 뒤로 단추(handleBack → cancelOperations)를 거치지 않고 화면 닫힘 정리만 돕니다.
// 예전 닫힘 정리는 "재생 중" 표시를 끄지 않아, 멈춘 소리가 "읽기 끝"으로 처리되며 다음 카드 읽기가 예약됐습니다.
//
// 방법: 폰 내장 음성 통로(window.KataNativeTTS)를 흉내 내 읽기 요청을 적어 둡니다. 낱말을 읽는 데 3초가 걸리게 해
// 읽는 도중에 history.back() 을 부르고, 그 뒤 9초 동안 새 읽기 요청(폰 음성·Gemini 음성 주소)이 없어야 합니다.
// 예전 코드에서는 2~6초 안에 뒷면 한국어 음성 요청과 다음 카드 낱말 읽기가 이어졌습니다.

import { Page } from "@playwright/test";
import { test, expect, setupPreview, openApp, appPath } from "../fixtures";

/** 폰 내장 음성 흉내 — speak 는 적어 두고 3초 뒤 다 읽었다고 알림, stop 은 횟수만 셉니다 */
async function installFakeNativeTts(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as {
      __ttsLog: { speaks: string[]; stops: number };
      __kataNativeTtsDone?: (id: string) => void;
      KataNativeTTS: unknown;
    };
    w.__ttsLog = { speaks: [], stops: 0 };
    w.KataNativeTTS = {
      isReady: () => true,
      speak: (text: string, _lang: string, id: string) => {
        w.__ttsLog.speaks.push(text);
        setTimeout(() => {
          try { if (w.__kataNativeTtsDone) w.__kataNativeTtsDone(id); } catch (e) { /* 무시 */ }
        }, 3000);
        return true;
      },
      stop: () => { w.__ttsLog.stops += 1; },
    };
  });
}

async function nativeLog(page: Page): Promise<{ speaks: string[]; stops: number }> {
  return page.evaluate(() => {
    const w = window as unknown as { __ttsLog: { speaks: string[]; stops: number } };
    return { speaks: w.__ttsLog.speaks.slice(), stops: w.__ttsLog.stops };
  });
}

/** Gemini 음성 요청(모델 이름에 tts 가 들어감) 수를 셉니다. 바깥 주소는 fixtures 가 끊지만 요청 자체는 잡힙니다 */
function countTtsRequests(page: Page): { n: number } {
  const c = { n: 0 };
  const tts = new RegExp("tts", "i");
  page.on("request", (r) => {
    let host = "";
    try { host = new URL(r.url()).hostname; } catch (e) { host = ""; }
    if (host !== "127.0.0.1" && host !== "localhost" && tts.test(r.url())) c.n += 1;
  });
  return c;
}

async function expectSilentAfterBack(page: Page, req: { n: number }, leftPath: string): Promise<void> {
  // 첫 낱말을 읽기 시작할 때까지(자동 재생 시작 → 0.3 + 0.35 + 1초 뒤)
  await expect.poll(async () => (await nativeLog(page)).speaks.length, { timeout: 8000 }).toBeGreaterThanOrEqual(1);
  const before = await nativeLog(page);
  const reqBefore = req.n;
  // 낱말을 읽는 도중(3초짜리)에 폰 뒤로가기
  await page.evaluate(() => window.history.back());
  await expect.poll(() => appPath(page)).not.toBe(leftPath);
  await page.waitForTimeout(9000);
  const after = await nativeLog(page);
  expect(after.speaks, "뒤로 간 뒤 새 낱말 읽기가 없어야 합니다").toEqual(before.speaks);
  expect(req.n - reqBefore, "뒤로 간 뒤 새 Gemini 음성 요청이 없어야 합니다").toBe(0);
  expect(after.stops, "화면을 닫을 때 폰 음성을 멈춰야 합니다").toBeGreaterThan(before.stops);
}

test("카드 학습 — 자동 재생 중 뒤로 가면 다음 읽기가 이어지지 않는다", async ({ page }) => {
  test.setTimeout(45000);
  await installFakeNativeTts(page);
  await setupPreview(page, { tier: "plus" });
  const req = countTtsRequests(page);
  await openApp(page, "wordbooks");
  const row = page.locator("div").filter({ has: page.getByText("인사·기본 표현", { exact: false }) }).filter({ has: page.getByRole("button", { name: "카드", exact: true }) }).last();
  await row.getByRole("button", { name: "카드", exact: true }).click();
  await expect.poll(() => appPath(page)).toMatch(new RegExp("^/study/"));
  const studyPath = appPath(page);
  await page.getByRole("button", { name: "자동 재생", exact: true }).click();
  await expectSilentAfterBack(page, req, studyPath);
  expect(appPath(page)).toBe("/wordbooks");
});

test("다시 외울 단어 카드 — 자동 재생 중 뒤로 가면 다음 읽기가 이어지지 않는다", async ({ page }) => {
  test.setTimeout(45000);
  await installFakeNativeTts(page);
  await setupPreview(page, { tier: "plus" });
  const req = countTtsRequests(page);
  await openApp(page, "wordbooks");
  // 기본 단어장 첫 세 낱말을 다시 외울 단어로 표시합니다(앱이 시드에서 채운 kata-words 를 읽어서)
  const marked = await page.evaluate(() => {
    const words = JSON.parse(localStorage.getItem("kata-words") || "[]") as { id: string; categoryId: string }[];
    const ids = words.filter((w) => w.categoryId === "shared_01_인사·기본_표현").slice(0, 3).map((w) => w.id);
    localStorage.setItem("kata-saved", JSON.stringify(ids));
    return ids.length;
  });
  expect(marked).toBe(3);
  // 앱 안 이동으로 들어갑니다(새로 불러오면 뒤로가기가 문서째 바뀌어 시험이 되지 않음)
  await page.evaluate(() => {
    window.history.pushState({}, "", "/idkr-buddy/saved/study");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  await expect.poll(() => appPath(page)).toBe("/saved/study");
  await page.getByRole("button", { name: "자동 재생", exact: true }).click();
  await expectSilentAfterBack(page, req, "/saved/study");
  expect(appPath(page)).toBe("/wordbooks");
});
