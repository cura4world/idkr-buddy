// 1.0.13 인앱 평가 요청 — 조건 판단(decideReview)의 모든 갈래 + 도우미(kstDateKey·tidyDays·parseDays·parseCount·parseAsked·backfillFrom)
// + 다리 없음(기록도 요청도 없음). 2026-12-04 08:52 Arga 결정: 사전 검색에서만, 누적 10번 + 사전 쓴 날 3일.
// 판단 순서: 심사용 → 오프라인 → 재생 중 → 바쁨 → 검색 횟수 → 사전 쓴 날 → 90일 간격 → 1년 3번
import { afterEach, describe, expect, it } from "vitest";
import {
  backfillFrom,
  decideReview,
  kstDateKey,
  noteDictSearch,
  parseAsked,
  parseCount,
  parseDays,
  runReviewCheck,
  tidyDays,
  REVIEW_ASKED_KEY,
  REVIEW_DAYS_KEEP,
  REVIEW_DELAY_MS,
  REVIEW_DICT_COUNT_KEY,
  REVIEW_DICT_DAYS_KEY,
  REVIEW_GAP_DAYS,
  REVIEW_MIN_DICT_DAYS,
  REVIEW_MIN_SEARCHES,
  REVIEW_YEAR_MAX,
} from "@/lib/inAppReview";
import type { ReviewGateInput } from "@/lib/inAppReview";

const DAY = 24 * 60 * 60 * 1000;
// 2026-12-10 12:00 한국 시각
const NOW = Date.UTC(2026, 11, 10, 3, 0, 0);
const TODAY = "2026-12-10";

function base(over: Partial<ReviewGateInput> = {}): ReviewGateInput {
  return {
    now: NOW,
    dictCount: 10,
    dictDays: ["2026-12-08", "2026-12-09", TODAY],
    asked: [],
    online: true,
    playing: false,
    busy: false,
    reviewAccount: false,
    ...over,
  };
}

describe("decideReview — 사전 검색 조건", () => {
  it("상수는 승인된 값 그대로", () => {
    expect(REVIEW_MIN_SEARCHES).toBe(10);
    expect(REVIEW_MIN_DICT_DAYS).toBe(3);
    expect(REVIEW_GAP_DAYS).toBe(90);
    expect(REVIEW_YEAR_MAX).toBe(3);
    expect(REVIEW_DELAY_MS).toBe(2000);
  });

  it("모두 채우면 OK", () => {
    expect(decideReview(base())).toBe("OK");
  });

  it("① 누적 검색 9번이면 안 함, 10번이면 됨", () => {
    expect(decideReview(base({ dictCount: 9 }))).toBe("FEW_SEARCHES");
    expect(decideReview(base({ dictCount: 0 }))).toBe("FEW_SEARCHES");
    expect(decideReview(base({ dictCount: NaN }))).toBe("FEW_SEARCHES");
    expect(decideReview(base({ dictCount: 10 }))).toBe("OK");
    expect(decideReview(base({ dictCount: 500 }))).toBe("OK");
  });

  it("② 사전 쓴 날 2일이면 안 함, 3일이면 됨", () => {
    expect(decideReview(base({ dictCount: 15, dictDays: ["2026-12-09", TODAY] }))).toBe("FEW_DAYS");
    expect(decideReview(base({ dictDays: ["2026-11-01", "2026-12-09", TODAY] }))).toBe("OK");
  });

  it("② 오늘이 처음 쓴 날이면(검색을 많이 해도) 안 함", () => {
    expect(decideReview(base({ dictCount: 40, dictDays: [TODAY] }))).toBe("FEW_DAYS");
    expect(decideReview(base({ dictCount: 40, dictDays: [] }))).toBe("FEW_DAYS");
  });

  it("② 같은 날이 여러 번 적혀 있거나 모양이 틀린 날은 하루로·빼고 셈", () => {
    expect(decideReview(base({ dictDays: [TODAY, TODAY, TODAY] }))).toBe("FEW_DAYS");
    expect(decideReview(base({ dictDays: ["2026-12-09", TODAY, "어제"] }))).toBe("FEW_DAYS");
  });

  it("⑥ 심사용 계정이면 다른 조건이 다 맞아도 안 함", () => {
    expect(decideReview(base({ reviewAccount: true }))).toBe("REVIEW_ACCOUNT");
  });

  it("③ 오프라인이면 안 함", () => {
    expect(decideReview(base({ online: false }))).toBe("OFFLINE");
  });

  it("④ 소리 재생 중이면 안 함", () => {
    expect(decideReview(base({ playing: true }))).toBe("PLAYING");
  });

  it("④ 로그인 10분 안·결제 확인 중·화면 숨김(busy)이면 안 함", () => {
    expect(decideReview(base({ busy: true }))).toBe("BUSY");
  });

  it("⑤ 마지막 요청 뒤 90일 안이면 안 함, 90일이면 됨", () => {
    expect(decideReview(base({ asked: [NOW - 10 * DAY] }))).toBe("GAP_90");
    expect(decideReview(base({ asked: [NOW - 89 * DAY] }))).toBe("GAP_90");
    expect(decideReview(base({ asked: [NOW - 90 * DAY] }))).toBe("OK");
  });

  it("⑤ 방금 보낸 요청(같은 시각)이 있으면 안 함 — 다시 검색해도 한 번뿐", () => {
    expect(decideReview(base({ asked: [NOW] }))).toBe("GAP_90");
  });

  it("⑤ 최근 365일에 3번이면 안 함(간격은 모두 90일 넘게)", () => {
    expect(decideReview(base({ asked: [NOW - 100 * DAY, NOW - 200 * DAY, NOW - 300 * DAY] }))).toBe("YEAR_LIMIT");
  });

  it("⑤ 365일이 지난 요청은 세지 않음", () => {
    expect(decideReview(base({ asked: [NOW - 100 * DAY, NOW - 200 * DAY, NOW - 400 * DAY] }))).toBe("OK");
  });

  it("⑤ 앞날(시계가 되돌려진 기기)에 적힌 요청은 무시", () => {
    expect(decideReview(base({ asked: [NOW + 5 * DAY] }))).toBe("OK");
  });

  it("판단 순서 — 여러 조건이 함께 틀리면 앞의 것", () => {
    expect(decideReview(base({ reviewAccount: true, online: false }))).toBe("REVIEW_ACCOUNT");
    expect(decideReview(base({ online: false, playing: true }))).toBe("OFFLINE");
    expect(decideReview(base({ playing: true, busy: true }))).toBe("PLAYING");
    expect(decideReview(base({ busy: true, dictCount: 0 }))).toBe("BUSY");
    expect(decideReview(base({ dictCount: 9, dictDays: [] }))).toBe("FEW_SEARCHES");
    expect(decideReview(base({ dictDays: [TODAY], asked: [NOW] }))).toBe("FEW_DAYS");
    expect(decideReview(base({ asked: [NOW, NOW - 100 * DAY, NOW - 200 * DAY] }))).toBe("GAP_90");
  });

  it("입력에 점수·설치 시각·공부한 날은 없음 — 사전 검색 횟수·사전 쓴 날만", () => {
    expect(Object.keys(base()).sort()).toEqual(
      ["asked", "busy", "dictCount", "dictDays", "now", "online", "playing", "reviewAccount"],
    );
  });
});

describe("kstDateKey — 한국 날짜", () => {
  it("UTC 15:00 은 한국 다음 날 00:00", () => {
    expect(kstDateKey(Date.UTC(2026, 11, 9, 14, 59, 59))).toBe("2026-12-09");
    expect(kstDateKey(Date.UTC(2026, 11, 9, 15, 0, 0))).toBe("2026-12-10");
  });
  it("한 자리 달·날은 0 을 붙임", () => {
    expect(kstDateKey(Date.UTC(2026, 0, 4, 3, 0, 0))).toBe("2026-01-04");
  });
});

describe("tidyDays / parseDays", () => {
  it("겹침을 없애고 오래된 것부터 정렬", () => {
    expect(tidyDays(["2026-12-10", "2026-12-08", "2026-12-10", "2026-12-09"])).toEqual(["2026-12-08", "2026-12-09", "2026-12-10"]);
  });
  it("모양이 틀린 것·문자열 아닌 것은 버림", () => {
    expect(tidyDays(["2026-12-1", "x", 20261210, null, "2026-12-10"])).toEqual(["2026-12-10"]);
  });
  it("최근 날짜만 남김(길이 상한)", () => {
    const many: string[] = [];
    for (let i = 0; i < 50; i++) many.push(kstDateKey(NOW - i * DAY));
    const t = tidyDays(many);
    expect(t.length).toBe(REVIEW_DAYS_KEEP);
    expect(t[t.length - 1]).toBe(TODAY);
    expect(t[0]).toBe(kstDateKey(NOW - (REVIEW_DAYS_KEEP - 1) * DAY));
  });
  it("저장값이 비었거나 깨졌거나 배열이 아니면 빈 배열", () => {
    expect(parseDays(null)).toEqual([]);
    expect(parseDays("")).toEqual([]);
    expect(parseDays("{oops")).toEqual([]);
    expect(parseDays(JSON.stringify({ a: 1 }))).toEqual([]);
    expect(parseDays(JSON.stringify([TODAY, "2026-12-09"]))).toEqual(["2026-12-09", TODAY]);
  });
});

describe("parseCount", () => {
  it("없으면 null(= 아직 기록 없음 → 처음 채우기)", () => {
    expect(parseCount(null)).toBeNull();
    expect(parseCount("")).toBeNull();
  });
  it("숫자 아님·음수는 null, 소수는 내림", () => {
    expect(parseCount("abc")).toBeNull();
    expect(parseCount("-1")).toBeNull();
    expect(parseCount("7.9")).toBe(7);
    expect(parseCount("0")).toBe(0);
    expect(parseCount("12")).toBe(12);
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

describe("backfillFrom — 처음 채우기(사전 결과 저장분의 키·저장 시각)", () => {
  const stamps = [
    { key: "id_word:apel", savedAt: NOW - 5 * DAY },
    { key: "id_word:buku", savedAt: NOW - 5 * DAY + 60 * 1000 },
    { key: "ko_word:사과", savedAt: NOW - 2 * DAY },
    { key: "id_word:rumah", savedAt: NOW },
  ];
  it("건수는 이번 검색의 저장분을 빼고, 날짜는 모두(겹침 없이)", () => {
    expect(backfillFrom(stamps, "id_word:rumah")).toEqual({ count: 3, days: ["2026-12-05", "2026-12-08", TODAY] });
  });
  it("이번 검색이 저장분에 없으면 건수는 전부", () => {
    expect(backfillFrom(stamps, "id_word:kucing").count).toBe(4);
  });
  it("저장 시각이 없거나 이상하면 날짜에서만 빠짐", () => {
    expect(backfillFrom([{ key: "a", savedAt: undefined }, { key: "b", savedAt: "x" }, { key: "c", savedAt: 0 }], "z")).toEqual({ count: 3, days: [] });
  });
  it("저장분이 없으면 0 부터", () => {
    expect(backfillFrom([], "id_word:apel")).toEqual({ count: 0, days: [] });
  });
});

describe("다리 없음 — 기록도 요청도 없음", () => {
  afterEach(() => {
    delete (window as unknown as { KataReview?: unknown }).KataReview;
    localStorage.clear();
  });

  it("스토어 앱이 아니면(다리 없음) 검색을 여러 번 세어도 저장 키가 생기지 않고 판단도 하지 않음", async () => {
    for (let i = 0; i < 12; i++) noteDictSearch("id_word:kata" + i);
    expect(await runReviewCheck()).toBe("NO_BRIDGE");
    expect(localStorage.getItem(REVIEW_DICT_COUNT_KEY)).toBeNull();
    expect(localStorage.getItem(REVIEW_DICT_DAYS_KEY)).toBeNull();
    expect(localStorage.getItem(REVIEW_ASKED_KEY)).toBeNull();
  });

  it("window.KataReview 가 있어도 스토어 앱이 아니면 똑같이 아무것도 안 함", async () => {
    let calls = 0;
    (window as unknown as { KataReview: unknown }).KataReview = {
      isAvailable: () => true,
      installedAt: () => NOW - 30 * DAY,
      request: () => { calls += 1; },
    };
    for (let i = 0; i < 12; i++) noteDictSearch("id_word:kata" + i);
    expect(await runReviewCheck()).toBe("NO_BRIDGE");
    expect(calls).toBe(0);
    expect(localStorage.getItem(REVIEW_DICT_COUNT_KEY)).toBeNull();
  });
});
