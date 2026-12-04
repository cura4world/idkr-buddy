// src/lib/inAppReview.ts
// 1.0.13 인앱 평가 요청 — Google Play 공식 인앱 리뷰 API (2026-12-03 Arga 승인, 2026-12-04 08:52 순간·조건 변경, DECISIONS.md 34장)
//
// 스토어 앱 1.0.13 부터 네이티브가 window.KataReview 를 넣습니다(.github/workflows/build-store.yml 의 ReviewBridge).
//   isAvailable() → true · installedAt() → 처음 설치 시각(ms — 지금은 조건에 쓰지 않음) · request() → Play 리뷰 흐름 요청
// Google 이 실제로 창을 띄울지는 Google 이 정합니다. 떴는지는 알 수 없고, 안 떠도 아무 표시 없이 지나갑니다.
//
// 맨 먼저: 스토어 앱 + 다리가 있을 때만. 아니면(1.0.12 스토어 앱·관리자판·회원판·브라우저) 아무것도 하지 않고 기록도 남기지 않습니다.
// 순간: 사전(Dictionary) 검색 결과가 화면에 다 나오고 2초 뒤(useSearchReviewMoment). 그 2초 안에 새 검색 입력·다른 화면 이동·결과 바뀜이 있으면 취소.
//   불러오는 중·오류·결과 없음(오류로 나옴)은 순간이 아닙니다. 퀴즈·카드·퍼즐에서는 요청하지 않습니다(1단계의 세 곳은 2026-12-04 뺌).
// 조건(모두 참일 때만 request): decideReview() 한 곳 — 순수 함수, src/test/inAppReview.test.ts 가 모든 갈래를 덮습니다.
//   ① 누적 사전 검색 10번 이상(이번 검색 포함) ② 사전을 쓴 날(한국 날짜) 3일 이상(오늘 포함)
//   ③ 온라인 ④ 소리 재생 중이 아님·결제 확인 중 아님·로그인 10분 안 아님·화면이 보임
//   ⑤ 마지막 요청 뒤 90일 안이면 안 함, 최근 365일에 3번이면 안 함 ⑥ 심사용(review) 계정이면 안 함
// 점수로 거르지 않습니다. 묻는 창·버튼·보상·별점 문구를 만들지 않습니다.
//
// 저장 키(설정 성격 — 계정 삭제 뒤 "학습 기록 지우기"(localWipe) 목록에 넣지 않음: 지워지면 다시 묻게 되므로)
//   kata-review-asked       요청을 보낸 시각 배열(최근 10개까지)
//   kata-review-dict-count  누적 사전 검색 횟수
//   kata-review-dict-days   사전을 쓴 날(한국 날짜 "YYYY-MM-DD") 목록 — 최근 30일치까지
// 처음 한 번(다리가 있는데 횟수 기록이 없을 때) 사전 결과 저장분(IndexedDB kata-dict-results)의 건수·저장 날짜로 채웁니다(읽기만).

import { useEffect, useRef } from "react";
import { isStoreApp } from "@/lib/platform";
import { isReviewAccount } from "@/lib/plan";
import { getSession } from "@/lib/account";
import { isVerifyingPurchase } from "@/lib/billing";
import { listCachedResultStamps } from "@/lib/dictStore";
import { audioPlaying } from "@/lib/usageTimer";

export const REVIEW_ASKED_KEY = "kata-review-asked";
export const REVIEW_DICT_COUNT_KEY = "kata-review-dict-count";
export const REVIEW_DICT_DAYS_KEY = "kata-review-dict-days";

const DAY_MS = 24 * 60 * 60 * 1000;
const KST_MS = 9 * 60 * 60 * 1000;
export const REVIEW_MIN_SEARCHES = 10;
export const REVIEW_MIN_DICT_DAYS = 3;
export const REVIEW_DAYS_KEEP = 30;
export const REVIEW_GAP_DAYS = 90;
export const REVIEW_YEAR_MAX = 3;
export const REVIEW_DELAY_MS = 2000;
export const REVIEW_AFTER_LOGIN_MS = 10 * 60 * 1000;

export type ReviewGateReason =
  | "OK"
  | "REVIEW_ACCOUNT"
  | "OFFLINE"
  | "PLAYING"
  | "BUSY"
  | "FEW_SEARCHES"
  | "FEW_DAYS"
  | "GAP_90"
  | "YEAR_LIMIT";

export interface ReviewGateInput {
  now: number;
  /** 누적 사전 검색 횟수(이번 검색 포함) */
  dictCount: number;
  /** 사전을 쓴 날(한국 날짜) 목록(오늘 포함) */
  dictDays: string[];
  /** 요청을 보낸 시각들 */
  asked: number[];
  online: boolean;
  playing: boolean;
  /** 결제 확인 중·로그인 직후·화면이 숨겨짐 */
  busy: boolean;
  reviewAccount: boolean;
}

/** 한국 날짜 "YYYY-MM-DD" — 기기 시간대와 상관없이 UTC+9 */
export function kstDateKey(t: number): string {
  const d = new Date(t + KST_MS);
  const m = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  return d.getUTCFullYear() + "-" + (m < 10 ? "0" + m : String(m)) + "-" + (day < 10 ? "0" + day : String(day));
}

const DAY_SHAPE = new RegExp("^\\d{4}-\\d{2}-\\d{2}$");

/** 날짜 목록 정리 — 모양이 맞는 것만, 겹침 없이, 오래된 것부터, 최근 REVIEW_DAYS_KEEP 개까지 */
export function tidyDays(list: unknown[]): string[] {
  const seen: Record<string, true> = {};
  const out: string[] = [];
  for (const x of list) {
    if (typeof x !== "string" || !DAY_SHAPE.test(x) || seen[x]) continue;
    seen[x] = true;
    out.push(x);
  }
  out.sort();
  return out.slice(-REVIEW_DAYS_KEEP);
}

/** 저장된 날짜 목록 읽기 */
export function parseDays(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? tidyDays(v) : [];
  } catch (e) {
    return [];
  }
}

/** 저장된 횟수 읽기 — 없거나 이상하면 null(= 아직 기록 없음) */
export function parseCount(raw: string | null): number | null {
  if (raw === null || raw === "") return null;
  const n = Number(raw);
  return isFinite(n) && n >= 0 ? Math.floor(n) : null;
}

/** 저장된 요청 기록 읽기 — 숫자 배열만 */
export function parseAsked(raw: string | null): number[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    if (!Array.isArray(v)) return [];
    return v.filter((x) => typeof x === "number" && isFinite(x) && x > 0);
  } catch (e) {
    return [];
  }
}

/**
 * 처음 채우기 — 사전 결과 저장분(키·저장 시각)에서 건수와 날짜를 셉니다. 순수 함수.
 * 이번 검색의 저장분(currentKey)은 건수에서 뺍니다(이번 검색은 따로 +1 하므로). 날짜는 모두 셉니다.
 * 저장 시각이 없거나 이상한 것은 날짜에서만 빠집니다.
 */
export function backfillFrom(stamps: { key: string; savedAt: unknown }[], currentKey: string): { count: number; days: string[] } {
  let count = 0;
  const days: string[] = [];
  for (const s of stamps) {
    if (s.key !== currentKey) count += 1;
    const t = s.savedAt;
    if (typeof t === "number" && isFinite(t) && t > 0) days.push(kstDateKey(t));
  }
  return { count, days: tidyDays(days) };
}

/** 평가 요청을 해도 되는가. 순수 함수 — "OK" 일 때만 요청합니다. */
export function decideReview(i: ReviewGateInput): ReviewGateReason {
  if (i.reviewAccount) return "REVIEW_ACCOUNT";
  if (!i.online) return "OFFLINE";
  if (i.playing) return "PLAYING";
  if (i.busy) return "BUSY";
  if (!(i.dictCount >= REVIEW_MIN_SEARCHES)) return "FEW_SEARCHES";
  if (!(tidyDays(i.dictDays).length >= REVIEW_MIN_DICT_DAYS)) return "FEW_DAYS";
  const past = i.asked.filter((t) => t <= i.now);
  const last = past.length > 0 ? Math.max.apply(null, past) : 0;
  if (last > 0 && i.now - last < REVIEW_GAP_DAYS * DAY_MS) return "GAP_90";
  const inYear = past.filter((t) => i.now - t < 365 * DAY_MS).length;
  if (inYear >= REVIEW_YEAR_MAX) return "YEAR_LIMIT";
  return "OK";
}

// ── 다리 ────────────────────────────────────────────────────────
interface KataReviewBridge {
  isAvailable?: () => boolean;
  /** 앱 쪽에는 있으나(1단계) 지금 조건에는 쓰지 않습니다 */
  installedAt?: () => number;
  request?: () => void;
}

/** 스토어 앱이고 네이티브 다리가 "쓸 수 있음"이라고 답할 때만 다리를 돌려줍니다 */
export function reviewBridge(): KataReviewBridge | null {
  try {
    if (!isStoreApp()) return null;
    const b = (window as unknown as { KataReview?: KataReviewBridge }).KataReview;
    if (!b || typeof b.isAvailable !== "function" || typeof b.request !== "function") return null;
    return b.isAvailable() === true ? b : null;
  } catch (e) {
    return null;
  }
}

function readLs(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch (e) {
    return null;
  }
}

function writeLs(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch (e) {
    // 저장이 안 되면 다음에도 같은 판단을 하게 될 뿐입니다
  }
}

// ── 사전 검색 기록 ───────────────────────────────────────────────
// 기록이 끝나기 전에 판단하지 않도록 차례로 잇습니다(처음 채우기는 IndexedDB 를 읽어 시간이 걸림).
let noteChain: Promise<void> = Promise.resolve();

async function writeDictSearch(cacheKey: string): Promise<void> {
  const now = Date.now();
  let count = parseCount(readLs(REVIEW_DICT_COUNT_KEY));
  let days = parseDays(readLs(REVIEW_DICT_DAYS_KEY));
  if (count === null) {
    // 처음 한 번 — 이 폰에 이미 있는 사전 결과 저장분으로 채웁니다(읽기만)
    let filled = { count: 0, days: [] as string[] };
    try {
      filled = backfillFrom(await listCachedResultStamps(), cacheKey);
    } catch (e) {
      // 읽지 못하면 0 부터
    }
    count = filled.count;
    days = tidyDays(days.concat(filled.days));
  }
  writeLs(REVIEW_DICT_COUNT_KEY, String(count + 1));
  writeLs(REVIEW_DICT_DAYS_KEY, JSON.stringify(tidyDays(days.concat([kstDateKey(now)]))));
}

/**
 * 사전 검색 결과가 화면에 나왔을 때 한 번 부릅니다(같은 결과를 다시 그리는 것은 부르지 않음 — Dictionary.tsx 가 거름).
 * 다리가 없으면 아무것도 적지 않습니다.
 */
export function noteDictSearch(cacheKey: string): void {
  try {
    if (!reviewBridge()) return;
  } catch (e) {
    return;
  }
  noteChain = noteChain.then(() => writeDictSearch(cacheKey)).catch(() => {});
}

function busyNow(now: number): boolean {
  try {
    if (typeof document !== "undefined" && document.visibilityState === "hidden") return true;
  } catch (e) {}
  try {
    if (isVerifyingPurchase()) return true;
  } catch (e) {}
  try {
    const s = getSession();
    if (s && typeof s.savedAt === "number" && now - s.savedAt >= 0 && now - s.savedAt < REVIEW_AFTER_LOGIN_MS) return true;
  } catch (e) {}
  return false;
}

/** 지금 조건을 모아 판단하고, 되면 요청을 보냅니다. 모든 실패는 조용히. */
export async function runReviewCheck(): Promise<ReviewGateReason | "NO_BRIDGE"> {
  try {
    const b = reviewBridge();
    if (!b) return "NO_BRIDGE";
    await noteChain;
    const now = Date.now();
    const dictCount = parseCount(readLs(REVIEW_DICT_COUNT_KEY)) || 0;
    const dictDays = parseDays(readLs(REVIEW_DICT_DAYS_KEY));
    const asked = parseAsked(readLs(REVIEW_ASKED_KEY));
    let online = true;
    try {
      online = typeof navigator === "undefined" || navigator.onLine !== false;
    } catch (e) {}
    let playing = false;
    try {
      playing = audioPlaying();
    } catch (e) {}
    let reviewAccount = false;
    try {
      reviewAccount = isReviewAccount();
    } catch (e) {}
    const reason = decideReview({
      now,
      dictCount,
      dictDays,
      asked,
      online,
      playing,
      busy: busyNow(now),
      reviewAccount,
    });
    if (reason !== "OK") return reason;
    writeLs(REVIEW_ASKED_KEY, JSON.stringify(asked.concat([now]).slice(-10)));
    try {
      b.request!();
    } catch (e) {}
    return reason;
  } catch (e) {
    return "NO_BRIDGE";
  }
}

/**
 * 사전 화면에서 부릅니다.
 *   tick  — 센 검색 결과가 화면에 나올 때마다 1씩 오르는 번호(0 이면 아직 없음)
 *   shown — 결과가 다 나와 있음(불러오는 중·오류·최근 검색 목록 열림이 아님)
 *   input — 검색창 글자
 * tick 이 오른 뒤 2초 동안 shown 이 계속 참이고 input 이 그대로면 조건을 봅니다.
 * 그 사이 shown 이 한 번이라도 거짓이 되거나(결과 바뀜·새 검색 시작) input 이 바뀌면(새 검색 입력) 그 번호의 순간은 취소 —
 * 되돌아와도 다시 걸지 않습니다. 화면을 떠나면 타이머가 풀립니다. 다리가 없으면 타이머도 걸지 않습니다.
 */
export function useSearchReviewMoment(tick: number, shown: boolean, input: string): void {
  const live = useRef({ tick: 0, input: "", broken: true });
  if (live.current.tick !== tick) live.current = { tick, input, broken: !shown };
  else if (!shown || input !== live.current.input) live.current.broken = true;

  useEffect(() => {
    if (tick <= 0) return;
    if (!reviewBridge()) return;
    const t = window.setTimeout(() => {
      if (live.current.tick !== tick || live.current.broken) return;
      void runReviewCheck();
    }, REVIEW_DELAY_MS);
    return () => window.clearTimeout(t);
  }, [tick]);
}
