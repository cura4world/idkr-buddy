// AI 쪽 401·403 이 사용자를 로그아웃시키지 않는가 — 2026-12-08 DECISIONS 36장.
// 서버(kata-public)는 AI 쪽 401·403 을 404 + {"error":"ai_upstream_auth"} 로 넘깁니다. 앱은
//   · 서버 자신의 401(세션 만료)일 때만 기기 세션을 지우고
//   · 404 는 "다음 모델"로 다루다 모든 후보가 끝나면 MODEL_NOT_FOUND → 공개판 "지금은 사용할 수 없습니다" 문장
// 이어야 합니다(Tu tu f8ee4c78 와 같은 목록).

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const env = vi.hoisted(() => ({ store: true, preview: false }));

vi.mock("@/lib/platform", async (orig) => {
  const real = await orig<typeof import("@/lib/platform")>();
  return { ...real, isStoreApp: () => env.store };
});
vi.mock("@/lib/plan", async (orig) => {
  const real = await orig<typeof import("@/lib/plan")>();
  return { ...real, isPreviewBuild: () => env.preview };
});
// 글 호출이 공개판 서버를 거치는 것으로 둡니다(실제 판정은 스토어 앱 + 로그인 세션).
vi.mock("@/lib/aiProxy", async (orig) => {
  const real = await orig<typeof import("@/lib/aiProxy")>();
  return {
    ...real,
    geminiTarget: (model: string) => ({
      url: "https://kata-public.test/ai/gemini/" + model + ":generateContent",
      headers: { "content-type": "application/json" },
      viaProxy: true,
      publicProxy: true,
    }),
  };
});

import { publicAiErrorText, aiErrorText, AI_UNAVAILABLE_TEXT, SESSION_EXPIRED_TEXT } from "@/lib/aiErrors";
import { publicProxyError } from "@/lib/aiProxy";
import { hasPublicSession } from "@/lib/account";
import { callGeminiText, TEXT_MODEL_CANDIDATES } from "@/lib/geminiText";

const SESSION = {
  token: "tok",
  user: { id: "u1", email: "a@b.c", name: "A", picture: "" },
  plan: { tier: "free", until: 0 },
  accountId: "acc",
  savedAt: 1,
};
const PUB = { url: "x", headers: {}, viaProxy: true, publicProxy: true };
const upstream = (s: number) =>
  new Response(JSON.stringify({ error: "ai_upstream_auth", upstreamStatus: s }), { status: 404, headers: { "content-type": "application/json" } });

beforeEach(() => {
  localStorage.setItem("kata-public-session", JSON.stringify(SESSION));
});
afterEach(() => {
  env.store = true;
  env.preview = false;
  localStorage.clear();
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

describe("publicAiErrorText — 404 계열", () => {
  it("공개판: MODEL_NOT_FOUND·REQUEST_FAILED_404 → 사용할 수 없음 문장", () => {
    expect(publicAiErrorText("MODEL_NOT_FOUND")).toBe(AI_UNAVAILABLE_TEXT);
    expect(publicAiErrorText("REQUEST_FAILED_404")).toBe(AI_UNAVAILABLE_TEXT);
    expect(aiErrorText("MODEL_NOT_FOUND", "Gemini API 키가 맞지 않습니다")).toBe(AI_UNAVAILABLE_TEXT);
    expect(AI_UNAVAILABLE_TEXT).toBe("지금은 사용할 수 없습니다. 잠시 뒤 다시 시도하세요.");
  });
  it("공개판: 기존 코드는 그대로", () => {
    expect(publicAiErrorText("NOT_AVAILABLE")).toBe(AI_UNAVAILABLE_TEXT);
    expect(publicAiErrorText("SESSION_EXPIRED")).toBe(SESSION_EXPIRED_TEXT);
    expect(publicAiErrorText("SERVER_ERROR")).toBeNull();
  });
  it("관리자판·회원판(공개판 아님): null — 화면이 넘긴 문구 그대로", () => {
    env.store = false;
    expect(publicAiErrorText("MODEL_NOT_FOUND")).toBeNull();
    expect(publicAiErrorText("REQUEST_FAILED_404")).toBeNull();
    expect(aiErrorText("MODEL_NOT_FOUND", "관리자 문구")).toBe("관리자 문구");
  });
  it("미리보기: 끝에 \" (코드)\"", () => {
    env.preview = true;
    expect(publicAiErrorText("MODEL_NOT_FOUND")).toBe(AI_UNAVAILABLE_TEXT + " (MODEL_NOT_FOUND)");
    expect(publicAiErrorText("REQUEST_FAILED_404")).toBe(AI_UNAVAILABLE_TEXT + " (REQUEST_FAILED_404)");
  });
});

describe("publicProxyError — 세션은 서버 자신의 401 때만 지움", () => {
  it("401 → SESSION_EXPIRED + 세션 지움", () => {
    expect(hasPublicSession()).toBe(true);
    expect(publicProxyError(new Response("{}", { status: 401 }), PUB)).toBe("SESSION_EXPIRED");
    expect(hasPublicSession()).toBe(false);
  });
  it("404 ai_upstream_auth(AI 쪽 401·403) → 코드 없음(다음 모델로) + 세션 그대로", () => {
    expect(publicProxyError(upstream(401), PUB)).toBe("");
    expect(publicProxyError(upstream(403), PUB)).toBe("");
    expect(hasPublicSession()).toBe(true);
  });
  it("403 → NOT_AVAILABLE + 세션 그대로", () => {
    expect(publicProxyError(new Response("{}", { status: 403 }), PUB)).toBe("NOT_AVAILABLE");
    expect(hasPublicSession()).toBe(true);
  });
  it("공개판 서버가 아니면(회원키 경로) 아무것도 하지 않음 — 401 이어도 공개판 세션을 건드리지 않음", () => {
    expect(publicProxyError(new Response("{}", { status: 401 }), { url: "x", headers: {}, viaProxy: true })).toBe("");
    expect(hasPublicSession()).toBe(true);
  });
});

describe("callGeminiText — 서버가 계속 404 ai_upstream_auth 를 줄 때", () => {
  it("후보 모델을 한 번씩만 부르고 MODEL_NOT_FOUND 로 끝남, 세션 그대로", async () => {
    const urls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      urls.push(String(url));
      return upstream(403);
    }));
    await expect(callGeminiText("hi", { timeoutMs: 2000 })).rejects.toThrow("MODEL_NOT_FOUND");
    expect(urls.length).toBe(TEXT_MODEL_CANDIDATES.length);
    TEXT_MODEL_CANDIDATES.forEach((m, i) => expect(urls[i]).toContain(m));
    expect(hasPublicSession()).toBe(true);
    expect(publicAiErrorText("MODEL_NOT_FOUND")).toBe(AI_UNAVAILABLE_TEXT);
  });
  it("서버 자신의 401 이면 한 번에 멈추고 SESSION_EXPIRED, 세션 지움", async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ error: "NO_SESSION" }), { status: 401 }));
    vi.stubGlobal("fetch", f);
    await expect(callGeminiText("hi", { timeoutMs: 2000 })).rejects.toThrow("SESSION_EXPIRED");
    expect(f).toHaveBeenCalledTimes(1);
    expect(hasPublicSession()).toBe(false);
  });
});
