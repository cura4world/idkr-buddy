// src/lib/inAppReview.ts
// 1.0.13 인앱 평가 요청 — Google Play 공식 인앱 리뷰 API (2026-12-03 Arga 승인, DECISIONS.md 34장)
//
// 스토어 앱 1.0.13 부터 네이티브가 window.KataReview 를 넣습니다(.github/workflows/build-store.yml 의 ReviewBridge).
//   isAvailable() → true · installedAt() → 처음 설치 시각(ms, 업데이트해도 그대로) · request() → Play 리뷰 흐름 요청
// Google 이 실제로 창을 띄울지는 Google 이 정합니다. 떴는지는 알 수 없고, 안 떠도 아무 표시 없이 지나갑니다.
//
// 맨 먼저: 스토어 앱 + 다리가 있을 때만. 아니면(1.0.12 스토어 앱·관리자판·회원판·브라우저) 아무것도 하지 않고 기록도 남기지 않습니다.
// 조건(모두 참일 때만 request): decideReview() 한 곳 — 순수 함수, src/test/inAppReview.test.ts 가 모든 갈래를 덮습니다.
//   ① 처음 쓴 날로부터 3일 이상(설치 시각 우선, 없거나 이상하면 이 폰에서 처음 본 날 — 그것도 없으면 지금 적고 이번엔 안 함)
//   ② 공부한 날 3일 이상(훈장 일일 기록, medali.isStudyDay)
//   ③ "끝낸 순간"에서만 — 카드 한 묶음 끝·퀴즈 결과 화면·오늘의 단어 퍼즐 맞힘. 그 화면이 보이고 1초 뒤(useReviewMoment)
//   ④ 온라인 ⑤ 소리 재생 중이 아님·결제 확인 중 아님·로그인 10분 안 아님·화면이 보임(오류 화면은 화면째 바뀌어 타이머가 풀림)
//   ⑥ 마지막 요청 뒤 90일 안이면 안 함, 최근 365일에 3번이면 안 함 ⑦ 심사용(review) 계정이면 안 함
// 점수로 거르지 않습니다. 묻는 창·버튼·보상·별점 문구를 만들지 않습니다.
//
// 저장 키(설정 성격 — 계정 삭제 뒤 "학습 기록 지우기"(localWipe) 목록에 넣지 않음: 지워지면 다시 묻게 되므로)
//   kata-review-asked       요청을 보낸 시각 배열(최근 10개까지)
//   kata-review-first-seen  설치 시각을 못 받을 때만 쓰는 "이 폰에서 처음 본 시각"

import { useEffect } from "react";
import { isStoreApp } from "@/lib/platform";
import { isReviewAccount } from "@/lib/plan";
import { getSession } from "@/lib/account";
import { isVerifyingPurchase } from "@/lib/billing";
import { countStudyDays } from "@/lib/medali";
import { audioPlaying } from "@/lib/usageTimer";

export const REVIEW_ASKED_KEY = "kata-review-asked";
export const REVIEW_FIRST_SEEN_KEY = "kata-review-first-seen";

const DAY_MS = 24 * 60 * 60 * 1000;
export const REVIEW_MIN_DAYS = 3;
export const REVIEW_MIN_STUDY_DAYS = 3;
export const REVIEW_GAP_DAYS = 90;
export const REVIEW_YEAR_MAX = 3;
export const REVIEW_DELAY_MS = 1000;
export const REVIEW_AFTER_LOGIN_MS = 10 * 60 * 1000;
const EARLIEST_VALID = Date.UTC(2020, 0, 1);

export type ReviewGateReason =
  | "OK"
  | "REVIEW_ACCOUNT"
  | "OFFLINE"
  | "PLAYING"
  | "BUSY"
  | "NO_START"
  | "TOO_NEW"
  | "FEW_STUDY_DAYS"
  | "GAP_90"
  | "YEAR_LIMIT";

export interface ReviewGateInput {
  now: number;
  /** 다리가 준 처음 설치 시각 — 이상하면 null (validInstalledAt) */
  installedAt: number | null;
  /** 이 폰에서 처음 본 시각 — 설치 시각이 없을 때만 씀 */
  firstSeenAt: number | null;
  studyDays: number;
  /** 요청을 보낸 시각들 */
  asked: number[];
  online: boolean;
  playing: boolean;
  /** 결제 확인 중·로그인 직후·화면이 숨겨짐 */
  busy: boolean;
  reviewAccount: boolean;
}

/** 다리가 준 설치 시각이 쓸 만한가 — 2020년 이후이고 지금(1분 여유)보다 뒤가 아님 */
export function validInstalledAt(v: unknown, now: number): number | null {
  const n = typeof v === "number" ? v : Number(v);
  if (!isFinite(n) || n < EARLIEST_VALID || n > now + 60 * 1000) return null;
  return n;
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

/** 평가 요청을 해도 되는가. 순수 함수 — "OK" 일 때만 요청합니다. */
export function decideReview(i: ReviewGateInput): ReviewGateReason {
  if (i.reviewAccount) return "REVIEW_ACCOUNT";
  if (!i.online) return "OFFLINE";
  if (i.playing) return "PLAYING";
  if (i.busy) return "BUSY";
  const start = i.installedAt !== null ? i.installedAt : i.firstSeenAt;
  if (start === null || !isFinite(start)) return "NO_START";
  if (i.now - start < REVIEW_MIN_DAYS * DAY_MS) return "TOO_NEW";
  if (!(i.studyDays >= REVIEW_MIN_STUDY_DAYS)) return "FEW_STUDY_DAYS";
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
    const now = Date.now();
    let installedAt: number | null = null;
    try {
      installedAt = typeof b.installedAt === "function" ? validInstalledAt(b.installedAt(), now) : null;
    } catch (e) {
      installedAt = null;
    }
    let firstSeenAt: number | null = null;
    if (installedAt === null) {
      firstSeenAt = validInstalledAt(Number(readLs(REVIEW_FIRST_SEEN_KEY)), now);
      if (firstSeenAt === null) writeLs(REVIEW_FIRST_SEEN_KEY, String(now));
    }
    const studyDays = await countStudyDays();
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
      installedAt,
      firstSeenAt,
      studyDays,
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

/** 소리가 나는 중이면(퍼즐을 맞히면 정답을 읽어 줌) 그 화면에 머무는 동안 이만큼 간격으로 몇 번 더 봅니다 */
export const REVIEW_PLAYING_RETRY_MS = 1500;
export const REVIEW_PLAYING_RETRIES = 4;

/**
 * "끝낸 순간" 화면에서 부릅니다. active 가 참이 된 뒤 1초 동안 그 화면에 머물면 조건을 봅니다.
 * 소리 재생 중이라 못 했으면 같은 화면에 머무는 동안 몇 번만 더 봅니다(재생 중에는 절대 요청하지 않음).
 * 다리가 없으면 타이머도 걸지 않습니다. 화면을 떠나거나 active 가 거짓이 되면 취소.
 */
export function useReviewMoment(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    if (!reviewBridge()) return;
    let cancelled = false;
    let t = 0;
    let tries = 0;
    const tick = () => {
      void runReviewCheck().then((r) => {
        if (cancelled || r !== "PLAYING" || tries >= REVIEW_PLAYING_RETRIES) return;
        tries += 1;
        t = window.setTimeout(tick, REVIEW_PLAYING_RETRY_MS);
      });
    };
    t = window.setTimeout(tick, REVIEW_DELAY_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [active]);
}
