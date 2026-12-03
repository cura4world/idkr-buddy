// 1.0.13 인앱 평가 요청 — 조건 판단(decideReview)의 모든 갈래 + 도우미(validInstalledAt·parseAsked·isStudyDay)
// 판단 순서: 심사용 → 오프라인 → 재생 중 → 바쁨 → 시작 시각 없음 → 3일 안 → 공부한 날 부족 → 90일 간격 → 1년 3번
import { describe, expect, it } from "vitest";
import {
  decideReview,
  parseAsked,
  validInstalledAt,
  REVIEW_GAP_DAYS,
  REVIEW_MIN_DAYS,
  REVIEW_MIN_STUDY_DAYS,
  REVIEW_YEAR_MAX,
} from "@/lib/inAppReview";
import type { ReviewGateInput } from "@/lib/inAppReview";
import { isStudyDay } from "@/lib/medali";

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 10, 3, 0, 0);

function base(over: Partial<ReviewGateInput> = {}): ReviewGateInput {
  return {
    now: NOW,
    installedAt: NOW - 4 * DAY,
    firstSeenAt: null,
    studyDays: 3,
    asked: [],
    online: true,
    playing: false,
    busy: false,
    reviewAccount: false,
    ...over,
  };
}

describe("decideReview — 조건 ①~⑦", () => {
  it("상수는 승인된 값 그대로", () => {
    expect(REVIEW_MIN_DAYS).toBe(3);
    expect(REVIEW_MIN_STUDY_DAYS).toBe(3);
    expect(REVIEW_GAP_DAYS).toBe(90);
    expect(REVIEW_YEAR_MAX).toBe(3);
  });

  it("모두 채우면 OK", () => {
    expect(decideReview(base())).toBe("OK");
  });

  it("⑦ 심사용 계정이면 다른 조건이 다 맞아도 안 함", () => {
    expect(decideReview(base({ reviewAccount: true }))).toBe("REVIEW_ACCOUNT");
  });

  it("④ 오프라인이면 안 함", () => {
    expect(decideReview(base({ online: false }))).toBe("OFFLINE");
  });

  it("⑤ 소리 재생 중이면 안 함", () => {
    expect(decideReview(base({ playing: true }))).toBe("PLAYING");
  });

  it("⑤ 결제 확인 중·로그인 직후·화면 숨김(busy)이면 안 함", () => {
    expect(decideReview(base({ busy: true }))).toBe("BUSY");
  });

  it("① 설치 시각도 처음 본 시각도 없으면 안 함", () => {
    expect(decideReview(base({ installedAt: null, firstSeenAt: null }))).toBe("NO_START");
  });

  it("① 설치 3일 안이면 안 함(1일·2일 23시간)", () => {
    expect(decideReview(base({ installedAt: NOW - 1 * DAY }))).toBe("TOO_NEW");
    expect(decideReview(base({ installedAt: NOW - 3 * DAY + 60 * 60 * 1000 }))).toBe("TOO_NEW");
  });

  it("① 정확히 3일이면 됨", () => {
    expect(decideReview(base({ installedAt: NOW - 3 * DAY }))).toBe("OK");
  });

  it("① 설치 시각이 없으면 처음 본 시각으로", () => {
    expect(decideReview(base({ installedAt: null, firstSeenAt: NOW - 5 * DAY }))).toBe("OK");
    expect(decideReview(base({ installedAt: null, firstSeenAt: NOW - 2 * DAY }))).toBe("TOO_NEW");
  });

  it("① 설치 시각이 있으면 처음 본 시각은 보지 않음", () => {
    expect(decideReview(base({ installedAt: NOW - 1 * DAY, firstSeenAt: NOW - 30 * DAY }))).toBe("TOO_NEW");
  });

  it("② 공부한 날 2일이면 안 함, 3일이면 됨", () => {
    expect(decideReview(base({ studyDays: 2 }))).toBe("FEW_STUDY_DAYS");
    expect(decideReview(base({ studyDays: 0 }))).toBe("FEW_STUDY_DAYS");
    expect(decideReview(base({ studyDays: 3 }))).toBe("OK");
    expect(decideReview(base({ studyDays: NaN }))).toBe("FEW_STUDY_DAYS");
  });

  it("⑥ 마지막 요청 뒤 90일 안이면 안 함, 90일이면 됨", () => {
    expect(decideReview(base({ asked: [NOW - 10 * DAY] }))).toBe("GAP_90");
    expect(decideReview(base({ asked: [NOW - 89 * DAY] }))).toBe("GAP_90");
    expect(decideReview(base({ asked: [NOW - 90 * DAY] }))).toBe("OK");
  });

  it("⑥ 방금 보낸 요청(같은 시각)이 있으면 안 함 — 같은 결과 화면에 다시 와도 한 번뿐", () => {
    expect(decideReview(base({ asked: [NOW] }))).toBe("GAP_90");
  });

  it("⑥ 최근 365일에 3번이면 안 함(간격은 모두 90일 넘게)", () => {
    expect(decideReview(base({ asked: [NOW - 100 * DAY, NOW - 200 * DAY, NOW - 300 * DAY] }))).toBe("YEAR_LIMIT");
  });

  it("⑥ 365일이 지난 요청은 세지 않음", () => {
    expect(decideReview(base({ asked: [NOW - 100 * DAY, NOW - 200 * DAY, NOW - 400 * DAY] }))).toBe("OK");
  });

  it("⑥ 앞날(시계가 되돌려진 기기)에 적힌 요청은 무시", () => {
    expect(decideReview(base({ asked: [NOW + 5 * DAY] }))).toBe("OK");
  });

  it("판단 순서 — 여러 조건이 함께 틀리면 앞의 것", () => {
    expect(decideReview(base({ reviewAccount: true, online: false }))).toBe("REVIEW_ACCOUNT");
    expect(decideReview(base({ online: false, playing: true }))).toBe("OFFLINE");
    expect(decideReview(base({ playing: true, busy: true }))).toBe("PLAYING");
    expect(decideReview(base({ busy: true, installedAt: null }))).toBe("BUSY");
    expect(decideReview(base({ installedAt: NOW - DAY, studyDays: 0 }))).toBe("TOO_NEW");
    expect(decideReview(base({ studyDays: 0, asked: [NOW] }))).toBe("FEW_STUDY_DAYS");
  });

  it("점수는 입력에 없음 — 퀴즈를 몇 개 맞혔는지로 거르지 않는다", () => {
    expect(Object.keys(base()).sort()).toEqual(
      ["asked", "busy", "firstSeenAt", "installedAt", "now", "online", "playing", "reviewAccount", "studyDays"],
    );
  });
});

describe("validInstalledAt", () => {
  it("정상 시각은 그대로", () => {
    expect(validInstalledAt(NOW - 5 * DAY, NOW)).toBe(NOW - 5 * DAY);
  });
  it("0·음수·2020년 전·미래(1분 넘게)·숫자 아님은 null", () => {
    expect(validInstalledAt(0, NOW)).toBeNull();
    expect(validInstalledAt(-1, NOW)).toBeNull();
    expect(validInstalledAt(Date.UTC(2019, 5, 1), NOW)).toBeNull();
    expect(validInstalledAt(NOW + 2 * 60 * 1000, NOW)).toBeNull();
    expect(validInstalledAt(NaN, NOW)).toBeNull();
    expect(validInstalledAt("abc", NOW)).toBeNull();
    expect(validInstalledAt(undefined, NOW)).toBeNull();
  });
  it("1분 안의 미래(기기 시계 오차)는 받아 줌", () => {
    expect(validInstalledAt(NOW + 30 * 1000, NOW)).toBe(NOW + 30 * 1000);
  });
});

describe("parseAsked", () => {
  it("숫자 배열만", () => {
    expect(parseAsked(JSON.stringify([1, 2, 3]))).toEqual([1, 2, 3]);
  });
  it("비었거나 깨졌거나 배열이 아니면 빈 배열", () => {
    expect(parseAsked(null)).toEqual([]);
    expect(parseAsked("")).toEqual([]);
    expect(parseAsked("{oops")).toEqual([]);
    expect(parseAsked(JSON.stringify({ a: 1 }))).toEqual([]);
  });
  it("숫자가 아닌 칸·0·음수는 버림", () => {
    expect(parseAsked(JSON.stringify([5, "x", null, 0, -3, 7]))).toEqual([5, 7]);
  });
});

describe("isStudyDay (훈장 일일 기록)", () => {
  it("점수가 있으면 공부한 날", () => {
    expect(isStudyDay({ date: "2026-12-01", points: { quiz: 5 }, total: 5 })).toBe(true);
    expect(isStudyDay({ date: "2026-12-01", points: { game: 3 } })).toBe(true);
  });
  it("공부 시간 1분 이상이면 공부한 날, 1분 미만은 아님", () => {
    expect(isStudyDay({ date: "2026-12-01", points: {}, usageMs: 60 * 1000 })).toBe(true);
    expect(isStudyDay({ date: "2026-12-01", points: {}, usageMs: 59 * 1000 })).toBe(false);
  });
  it("빈 기록·없음은 아님", () => {
    expect(isStudyDay({ date: "2026-12-01", points: {}, total: 0 })).toBe(false);
    expect(isStudyDay(null)).toBe(false);
    expect(isStudyDay(undefined)).toBe(false);
  });
});
