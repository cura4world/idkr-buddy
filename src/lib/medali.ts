// src/lib/medali.ts
// Medali(훈장) 시스템 엔진.
// - Medali Api(불꽃)   : 이번 주(월~일) 노력 점수. 월요일에 0점부터 다시 시작한다.
//   (2026-11-24 까지는 주일 점수가 0 이고 streak 에서 주일을 건너뛰었다. 지금은 주일도 보통 날 — 쌓인 기록은 소급하지 않음)
// - Medali Bintang(별) : 누적 실력. "확정 단어"(시차를 두고 2회 맞힌 단어) 절대 개수 기반.
// 저장은 IndexedDB(kata-medali), 첫 페인트용 색만 localStorage에 캐시한다.
// 저장이 실패해도 화면은 정상 동작해야 하므로 모든 공개 함수를 try/catch로 감싼다.

// ── 상수 (나중에 실측으로 보정하는 값들) ───────────────────────────
export type MedaliColor = "tanah" | "perunggu" | "perak" | "emas" | "platina" | "permata";

// 색상값 v2 (라이트/다크 공용, 훈장 금속색이므로 고정 hex)
export const MEDALI_COLORS: Record<MedaliColor, string> = {
  tanah: "#5C4530",
  perunggu: "#B0713B",
  perak: "#838B93",
  emas: "#D9A420",
  platina: "#9BDCF2",
  permata: "#2BB3A3",
};

export type ApiCategory =
  | "reading" | "explore" | "game" | "quiz"
  | "percakapan" | "phrase" | "dict" | "popup" | "save";

// 하루 상한 (점수 테이블 v3)
export const DAILY_CAPS: Record<ApiCategory, number> = {
  reading: 20, explore: 5, game: 15, quiz: 10,
  percakapan: 9, phrase: 4, dict: 10, popup: 5, save: 5,
};

// Api 주간 커트라인 (이 점수 이상이면 해당 색)
export const API_CUTOFFS: { color: MedaliColor; min: number }[] = [
  { color: "permata", min: 400 },
  { color: "platina", min: 280 },
  { color: "emas", min: 180 },
  { color: "perak", min: 100 },
  { color: "perunggu", min: 30 },
  { color: "tanah", min: 0 },
];

// Bintang 커트라인 — 색6 × 세부3 = 18단계. 확정 단어 수 기준.
// tier: 3=III(하) 2=II 1=I(상). 값은 초안이며 상수만 고쳐 보정한다.
export const BINTANG_CUTOFFS: { color: MedaliColor; tier: 1 | 2 | 3; min: number }[] = [
  { color: "permata", tier: 1, min: 2600 }, { color: "permata", tier: 2, min: 2200 }, { color: "permata", tier: 3, min: 1800 },
  { color: "platina", tier: 1, min: 1500 }, { color: "platina", tier: 2, min: 1250 }, { color: "platina", tier: 3, min: 1000 },
  { color: "emas", tier: 1, min: 820 }, { color: "emas", tier: 2, min: 660 }, { color: "emas", tier: 3, min: 500 },
  { color: "perak", tier: 1, min: 380 }, { color: "perak", tier: 2, min: 280 }, { color: "perak", tier: 3, min: 200 },
  { color: "perunggu", tier: 1, min: 140 }, { color: "perunggu", tier: 2, min: 90 }, { color: "perunggu", tier: 3, min: 50 },
  { color: "tanah", tier: 1, min: 30 }, { color: "tanah", tier: 2, min: 12 }, { color: "tanah", tier: 3, min: 0 },
];

export const CONFIRM_GAP_MS = 3 * 24 * 60 * 60 * 1000; // 확정 판정: 3일 이상 간격 2회 정답
export const CONFIRM_EVIDENCE = 2;    // 확정에 필요한 누적 증거
const RECOVER_EVIDENCE = 1;    // 재검증 복귀에 필요한 증거
const RECHECK_AFTER_MS = 60 * 24 * 60 * 60 * 1000;  // 확정 후 60일 지나면 재검증 대상

const MAX_ROUNDS = 500; // rounds 스토어 FIFO 상한

// ── 레코드 타입 ───────────────────────────────────────────────────
export interface DailyLog {
  date: string;                               // "2026-08-04" (KST 로컬 날짜)
  points: Partial<Record<ApiCategory, number>>;
  total: number;
  usageMs?: number;                           // 그날 앱을 켜 둔 시간(ms). 점수와 무관하다.
}

export interface WordRecord {
  word: string;                               // 소문자
  // monitoring = recheck에서 또 틀린 상태. 별은 유지한 채 한 번 더 기회를 준다.
  status: "pending" | "confirmed" | "recheck" | "monitoring";
  corrects: number;
  firstCorrectAt: number;
  lastCorrectAt: number;
  source: string;                             // "bible" | "story" | "map" | "seed" ...
  confirmedAt?: number;
  // 처음 외운(pending → confirmed) 시각. 다시 확인을 통과한 복귀(recheck·monitoring → confirmed)에서는 바꾸지 않는다.
  // 내 정보의 "이번 달 별 +N개"가 처음 외운 단어만 세는 데 쓴다(2026-11-24 추가 — 그 전 기록에는 없다).
  firstConfirmedAt?: number;
  evidence?: number;                          // 확정용 누적 증거 (게임마다 가중치가 다름)
  recoverEvidence?: number;                   // 재검증 복귀용 누적 증거
}

// 확정 후 60일이 지난 단어는 저장값이 confirmed라도 "재검증 대기"로 본다.
// 배치로 훑지 않고 읽는 쪽에서 그때그때 판정한다 (gamePool·MedaliSheet·recordWordResult 공용).
// confirmedAt이 없는 옛 레코드는 기준 시각을 알 수 없으므로 만료시키지 않는다.
export function effectiveStatus(rec: WordRecord, now: number): WordRecord["status"] {
  if (!rec) return "pending";
  if (rec.status !== "confirmed" || !rec.confirmedAt) return rec.status;
  return now - rec.confirmedAt >= RECHECK_AFTER_MS ? "recheck" : rec.status;
}

export interface GameRound {
  id: string;                                 // String(Date.now()) + 난수 꼬리
  // match(짝맞추기)는 2026-11 게임방에서 뺐지만, 이미 저장된 판 기록을 읽을 수 있게 이름은 남겨 둡니다.
  // jodoh = 빠른 짝짓기, dengar = 듣고 고르기, kata = 오늘의 단어 퍼즐 (2026-11 추가)
  game: "match" | "ox" | "susun" | "eja" | "tangkap" | "jodoh" | "dengar" | "kata";
  date: string;
  durationSec: number;
  score: number;
  words: { word: string; correct: boolean; source: string }[];
}

// ── IndexedDB (wordStore.ts와 동일한 지연 프로미스 패턴) ────────────
const DB_NAME = "kata-medali";
const STORE_DAILY = "daily";
const STORE_WORDS = "words";
const STORE_ROUNDS = "rounds";

let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("NO_INDEXEDDB"));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_DAILY)) {
        db.createObjectStore(STORE_DAILY, { keyPath: "date" });
      }
      if (!db.objectStoreNames.contains(STORE_WORDS)) {
        db.createObjectStore(STORE_WORDS, { keyPath: "word" });
      }
      if (!db.objectStoreNames.contains(STORE_ROUNDS)) {
        db.createObjectStore(STORE_ROUNDS, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("DB_OPEN_FAILED"));
  });
  return dbPromise;
}

function getOne<T>(store: string, key: string): Promise<T | null> {
  return openDB().then(
    (db) =>
      new Promise<T | null>((resolve) => {
        const tx = db.transaction(store, "readonly");
        const req = tx.objectStore(store).get(key);
        req.onsuccess = () => resolve((req.result as T) || null);
        req.onerror = () => resolve(null);
      })
  );
}

function getAll<T>(store: string): Promise<T[]> {
  return openDB().then(
    (db) =>
      new Promise<T[]>((resolve) => {
        const tx = db.transaction(store, "readonly");
        const req = tx.objectStore(store).getAll();
        req.onsuccess = () => resolve((req.result as T[]) || []);
        req.onerror = () => resolve([]);
      })
  );
}

function putOne(store: string, value: unknown): Promise<void> {
  return openDB().then(
    (db) =>
      new Promise<void>((resolve) => {
        const tx = db.transaction(store, "readwrite");
        tx.objectStore(store).put(value);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      })
  );
}

// ── 날짜/주간 유틸 (전부 로컬 시간 = KST 기준) ─────────────────────
const pad2 = (n: number): string => (n < 10 ? "0" + n : String(n));

export const dateKey = (d: Date): string =>
  d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());

// 이번 주 월요일 00:00. 일요일이면 "다음" 월요일이 아니라 지나간 월요일(6일 전)이다.
export const mondayOf = (d: Date): Date => {
  const day = d.getDay(); // 0=일 1=월 ... 6=토
  const back = day === 0 ? 6 : day - 1;
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  m.setDate(m.getDate() - back);
  m.setHours(0, 0, 0, 0);
  return m;
};

const addDays = (d: Date, n: number): Date => {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() + n);
  return x;
};

// ── 커트라인 판정 ─────────────────────────────────────────────────
export function apiColorFor(points: number): MedaliColor {
  for (const c of API_CUTOFFS) if (points >= c.min) return c.color;
  return "tanah";
}

export function bintangFor(count: number): { color: MedaliColor; tier: 1 | 2 | 3 } {
  for (const c of BINTANG_CUTOFFS) if (count >= c.min) return { color: c.color, tier: c.tier };
  return { color: "tanah", tier: 3 };
}

// ── 캐시 (첫 페인트용. 색 이름 몇 개뿐이라 localStorage에 둔다) ─────
const CACHE_KEY = "medali-cache";

export interface MedaliCache {
  apiColor: MedaliColor;
  bintangColor: MedaliColor;
  bintangTier: 1 | 2 | 3;
  apiWeekPoints: number;   // 명찰 캡슐이 첫 페인트에 바로 보여 주는 숫자
  confirmedCount: number;
  updatedAt: number;
}

const DEFAULT_CACHE: MedaliCache = {
  apiColor: "tanah",
  bintangColor: "tanah",
  bintangTier: 3,
  apiWeekPoints: 0,
  confirmedCount: 0,
  updatedAt: 0,
};

// 예전 캐시에는 숫자 필드가 없으므로 없으면 0으로 봅니다 (파싱을 실패시키지 않습니다)
const num = (v: unknown): number => (typeof v === "number" && isFinite(v) && v > 0 ? v : 0);

function isColor(v: unknown): v is MedaliColor {
  return typeof v === "string" && Object.prototype.hasOwnProperty.call(MEDALI_COLORS, v);
}

export function loadMedaliCache(): MedaliCache {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return { ...DEFAULT_CACHE };
    const p = JSON.parse(raw) as Partial<MedaliCache>;
    const tier = p.bintangTier === 1 || p.bintangTier === 2 || p.bintangTier === 3 ? p.bintangTier : 3;
    return {
      apiColor: isColor(p.apiColor) ? p.apiColor : "tanah",
      bintangColor: isColor(p.bintangColor) ? p.bintangColor : "tanah",
      bintangTier: tier,
      apiWeekPoints: num(p.apiWeekPoints),
      confirmedCount: num(p.confirmedCount),
      updatedAt: typeof p.updatedAt === "number" ? p.updatedAt : 0,
    };
  } catch {
    return { ...DEFAULT_CACHE };
  }
}

function saveMedaliCache(c: MedaliCache): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(c));
  } catch {
    // 저장 실패해도 화면은 정상 동작 (다음 refresh에서 다시 계산됨)
  }
}

// ── 다른 기기 몫 (medaliSync가 서버에서 받아 여기에 적어 둔다) ─────
// 이 파일은 medaliSync를 import 하지 않는다(순환 방지). localStorage 한 칸으로만 주고받는다.
export const OTHERS_KEY = "medali-others";

export interface OthersDay {
  points: Partial<Record<ApiCategory, number>>;
  usageMs: number;
}

export interface OthersLogs {
  byDate: Record<string, OthersDay>;
  confirmedMax: number;
  savedAt: number;
}

const EMPTY_OTHERS: OthersLogs = { byDate: {}, confirmedMax: 0, savedAt: 0 };

export function loadOthers(): OthersLogs {
  try {
    const raw = localStorage.getItem(OTHERS_KEY);
    if (!raw) return { ...EMPTY_OTHERS, byDate: {} };
    const p = JSON.parse(raw) as Partial<OthersLogs>;
    const byDate = p && p.byDate && typeof p.byDate === "object" ? p.byDate : {};
    return {
      byDate: byDate as Record<string, OthersDay>,
      confirmedMax: num(p ? p.confirmedMax : 0),
      savedAt: num(p ? p.savedAt : 0),
    };
  } catch {
    return { ...EMPTY_OTHERS, byDate: {} };
  }
}

export function saveOthers(o: OthersLogs): void {
  try {
    localStorage.setItem(OTHERS_KEY, JSON.stringify(o));
  } catch {
    // 저장 실패해도 이번 실행 동안은 화면이 동작한다 (다음 동기화에서 다시 받는다)
  }
}

// 내 로그 한 날치와 다른 기기 몫을 합치고 카테고리별 하루 상한을 적용한다.
// 상한을 "합친 뒤에" 거는 것이 핵심 — 세 기기에 나눠 해도 하루 한도는 그대로다.
export function mergeDay(mine: DailyLog | null, others: OthersLogs, date: string): DailyLog {
  const o = others.byDate[date] || null;
  const mp = (mine && mine.points) || {};
  const op = (o && o.points) || {};

  const points: Partial<Record<ApiCategory, number>> = {};
  let total = 0;
  for (const key of Object.keys(DAILY_CAPS)) {
    const c = key as ApiCategory;
    const sum = (mp[c] || 0) + (op[c] || 0);
    if (sum <= 0) continue;
    const capped = Math.min(sum, DAILY_CAPS[c]);
    points[c] = capped;
    total += capped;
  }

  const usageMs = ((mine && mine.usageMs) || 0) + ((o && o.usageMs) || 0);
  return { date, points, total, usageMs };
}

// ── 공부한 날 (1.0.13 인앱 평가 요청 조건, lib/inAppReview.ts) ─────────
/** 공부한 날인가 — 점수가 있거나 공부 시간이 1분 이상인 날. 순수 함수. */
export function isStudyDay(log: Partial<DailyLog> | null | undefined): boolean {
  if (!log) return false;
  if (typeof log.total === "number" && log.total > 0) return true;
  const p = log.points || {};
  for (const k of Object.keys(p)) {
    const v = (p as Record<string, number | undefined>)[k];
    if (typeof v === "number" && v > 0) return true;
  }
  return typeof log.usageMs === "number" && log.usageMs >= 60 * 1000;
}

/** 이 기기 훈장 일일 기록 가운데 공부한 날 수. 읽지 못하면 0(평가 요청을 하지 않는 쪽). */
export async function countStudyDays(): Promise<number> {
  try {
    const all = await getAll<DailyLog>(STORE_DAILY);
    return all.filter((d) => isStudyDay(d)).length;
  } catch (e) {
    return 0;
  }
}

// ── 엔진 스냅샷 ───────────────────────────────────────────────────
export interface MedaliSnapshot {
  apiColor: MedaliColor;
  apiWeekPoints: number;
  streak: number;
  bintangColor: MedaliColor;
  bintangTier: 1 | 2 | 3;
  confirmedCount: number;
}

export interface MedaliSummary {
  apiColor: MedaliColor;
  bintangColor: MedaliColor;
  bintangTier: 1 | 2 | 3;
  weekPoints: number;
  confirmedCount: number;
  updatedAt: number;
}

type Listener = (s: MedaliSnapshot) => void;

class MedaliEngine {
  private listeners = new Set<Listener>();
  private snap: MedaliSnapshot;

  constructor() {
    const c = loadMedaliCache();
    this.snap = {
      apiColor: c.apiColor,
      apiWeekPoints: 0,
      streak: 0,
      bintangColor: c.bintangColor,
      bintangTier: c.bintangTier,
      confirmedCount: 0,
    };
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    fn(this.snap);
    return () => {
      this.listeners.delete(fn);
    };
  }

  getState(): MedaliSnapshot {
    return this.snap;
  }

  private emit(patch: Partial<MedaliSnapshot>) {
    this.snap = { ...this.snap, ...patch };
    this.listeners.forEach((l) => l(this.snap));
  }

  // 색이 바뀌었으면 첫 페인트용 캐시를 갱신한다.
  private syncCache() {
    const c = loadMedaliCache();
    if (
      c.apiColor === this.snap.apiColor &&
      c.bintangColor === this.snap.bintangColor &&
      c.bintangTier === this.snap.bintangTier &&
      c.apiWeekPoints === this.snap.apiWeekPoints &&
      c.confirmedCount === this.snap.confirmedCount
    ) {
      return;
    }
    saveMedaliCache({
      apiColor: this.snap.apiColor,
      bintangColor: this.snap.bintangColor,
      bintangTier: this.snap.bintangTier,
      apiWeekPoints: this.snap.apiWeekPoints,
      confirmedCount: this.snap.confirmedCount,
      updatedAt: Date.now(),
    });
  }

  // ── Api: 이번 주 점수 + streak 재계산 ───────────────────────────
  private async recomputeApi(): Promise<void> {
    const logs = await getAll<DailyLog>(STORE_DAILY);
    const others = loadOthers();
    const now = new Date();
    const from = dateKey(mondayOf(now));
    const today = dateKey(now);

    // 내 날짜 + 다른 기기 날짜를 한 벌로 모아, 날짜마다 합산 후 상한을 적용한다.
    const mineByDate: Record<string, DailyLog> = {};
    const dates = new Set<string>();
    for (const l of logs) {
      if (!l || typeof l.date !== "string") continue;
      mineByDate[l.date] = l;
      dates.add(l.date);
    }
    for (const d of Object.keys(others.byDate)) dates.add(d);

    let week = 0;
    const scored = new Set<string>();
    for (const date of dates) {
      const merged = mergeDay(mineByDate[date] || null, others, date);
      if (merged.total > 0) scored.add(date);
      if (date >= from && date <= today) week += merged.total;
    }

    this.emit({
      apiWeekPoints: week,
      apiColor: apiColorFor(week),
      streak: computeStreak(scored, now),
    });
    this.syncCache();
  }

  // ── Bintang: 확정 단어 수 재계산 ────────────────────────────────
  private async recomputeBintang(): Promise<void> {
    const words = await getAll<WordRecord>(STORE_WORDS);
    // recheck·monitoring은 "확정 취소"가 아니라 재검증 대기 단계라 확정 수에서 즉시 빼지 않는다.
    // 60일 만료로 recheck가 되어도 개수는 그대로이고, monitoring에서 또 틀려야 별이 하나 준다.
    let count = 0;
    for (const w of words) {
      if (w && (w.status === "confirmed" || w.status === "recheck" || w.status === "monitoring")) count++;
    }
    // 별은 아직 기기별로 합치지 않는다(단어 상태가 순서에 의존해서 단순 합산이 불가능하다).
    // 다른 기기가 올린 확정 수가 더 크면 그 값을 쓴다 — 세컨폰에서 별이 작아 보이지 않게 하는 조치.
    const othersMax = loadOthers().confirmedMax;
    if (othersMax > count) count = othersMax;

    const b = bintangFor(count);
    this.emit({ confirmedCount: count, bintangColor: b.color, bintangTier: b.tier });
    this.syncCache();
  }

  // 1) 점수 적립. 실제 반영된 점수를 반환한다(0이면 화면은 "+N"을 생략).
  async addPoints(category: ApiCategory, amount: number): Promise<number> {
    try {
      const now = new Date();
      const cap = DAILY_CAPS[category];
      if (!cap || !(amount > 0)) return 0;

      const key = dateKey(now);
      const log: DailyLog =
        (await getOne<DailyLog>(STORE_DAILY, key)) || { date: key, points: {}, total: 0 };
      if (!log.points) log.points = {};

      // 상한은 기기 합산 기준이다. 다른 기기 몫은 서버에서 받아 둔 값을 쓴다.
      // (오프라인이라 못 받은 동안은 잠시 느슨해지고, 다음 동기화 때 합산+상한으로 맞춰진다)
      const othersToday = loadOthers().byDate[key] || null;
      const had =
        (log.points[category] || 0) + ((othersToday && othersToday.points[category]) || 0);
      const gain = Math.min(amount, cap - had);
      if (gain <= 0) return 0;

      // 저장은 "내 기기 몫"만 — had에 섞인 다른 기기 몫을 여기 더하면 다음 업로드 때 부풀어 오른다
      log.points[category] = (log.points[category] || 0) + gain;
      let total = 0;
      for (const k of Object.keys(log.points)) {
        total += log.points[k as ApiCategory] || 0;
      }
      log.total = total;

      await putOne(STORE_DAILY, log);
      await this.recomputeApi();
      return gain;
    } catch {
      return 0;
    }
  }

  // 1-b) 앱을 켜 둔 시간 적립. 점수가 아니므로 상한이 없고
  //      log.total 을 건드리지 않는다 — 훈장 색 판정에는 전혀 영향이 없다.
  async addUsageMs(ms: number): Promise<void> {
    try {
      if (!(ms > 0)) return;
      const key = dateKey(new Date());
      const log: DailyLog =
        (await getOne<DailyLog>(STORE_DAILY, key)) || { date: key, points: {}, total: 0 };
      log.usageMs = (log.usageMs || 0) + Math.round(ms);
      await putOne(STORE_DAILY, log);
    } catch {}
  }

  // 2) 단어 정답/오답 기록 → 확정 판정
  // 반환: 이번 호출로 확정(confirmed)으로 새로 전환됐으면 becameConfirmed = true
  // weight: 정답 한 번의 증거 무게. 찍어서 맞힐 수 있는 게임(스피드OX·짝맞추기)만 0.5를 준다.
  async recordWordResult(
    word: string,
    correct: boolean,
    source: string,
    weight = 1
  ): Promise<{ becameConfirmed: boolean }> {
    try {
      const key = String(word || "").trim().toLowerCase();
      if (!key) return { becameConfirmed: false };
      const now = Date.now();

      const rec: WordRecord =
        (await getOne<WordRecord>(STORE_WORDS, key)) || {
          word: key,
          status: "pending",
          corrects: 0,
          firstCorrectAt: 0,
          lastCorrectAt: 0,
          source,
          evidence: 0,
        };
      if (source) rec.source = rec.source || source;
      // 가중치가 없던 시절의 레코드는 정답 횟수를 그대로 증거로 본다 (확정 단어는 그대로 유지된다)
      if (typeof rec.evidence !== "number") rec.evidence = rec.corrects || 0;

      // 확정 후 60일이 지났으면 이 시점에 재검증 상태로 실제 내려 적는다.
      const aged = effectiveStatus(rec, now);
      if (aged !== rec.status) {
        rec.status = aged;
        rec.recoverEvidence = 0;
      }

      const before = rec.status;
      const w = typeof weight === "number" && weight > 0 ? weight : 1;

      if (correct) {
        rec.corrects = (rec.corrects || 0) + 1;
        rec.lastCorrectAt = now;

        if (rec.status === "recheck" || rec.status === "monitoring") {
          // 재검증 통과 → 확정 복귀 (60일 시계도 다시 감는다)
          rec.recoverEvidence = (rec.recoverEvidence || 0) + w;
          if (rec.recoverEvidence >= RECOVER_EVIDENCE) {
            rec.status = "confirmed";
            rec.confirmedAt = now;
            rec.recoverEvidence = 0;
          }
        } else if (rec.status === "pending") {
          rec.evidence = (rec.evidence || 0) + w;
          if (!rec.firstCorrectAt) rec.firstCorrectAt = now; // 최초 정답 시각은 그대로 유지
          if (rec.evidence >= CONFIRM_EVIDENCE && now - rec.firstCorrectAt >= CONFIRM_GAP_MS) {
            rec.status = "confirmed";
            rec.confirmedAt = now;
            rec.firstConfirmedAt = now;
          }
        }
        // confirmed는 정답 횟수만 쌓고 상태는 그대로
      } else if (rec.status === "confirmed") {
        rec.status = "recheck";   // 확정 수에서 즉시 빼지 않고 재검증 대기
        rec.recoverEvidence = 0;
      } else if (rec.status === "recheck") {
        rec.status = "monitoring"; // 별은 유지한 채 마지막 유예
        rec.recoverEvidence = 0;
      } else if (rec.status === "monitoring") {
        // 여기서 또 틀리면 확정을 내려놓고 처음부터 다시 쌓는다 (별 -1)
        rec.status = "pending";
        rec.evidence = 0;
        rec.corrects = 0;
        rec.recoverEvidence = 0;
        rec.firstCorrectAt = 0;
        delete rec.confirmedAt;
      }
      // pending 오답은 변화 없음

      await putOne(STORE_WORDS, rec);
      // 상태가 바뀌었으면 다시 센다 (개수가 그대로인 전이도 있지만 호출 빈도상 비용 문제 없음)
      if (before !== rec.status) await this.recomputeBintang();
      // pending→confirmed, recheck/monitoring→confirmed 처럼 "이번에" 확정이 된 경우만 true
      return { becameConfirmed: before !== "confirmed" && rec.status === "confirmed" };
    } catch {
      // 기록 실패해도 게임 진행에는 영향 없음
      return { becameConfirmed: false };
    }
  }

  // 3) 게임 한 판 저장 (최근 500판 FIFO)
  async saveRound(round: Omit<GameRound, "id">): Promise<void> {
    try {
      const id = String(Date.now()) + "-" + Math.random().toString(36).slice(2, 8);
      await putOne(STORE_ROUNDS, { ...round, id } as GameRound);
      await evictRounds();
    } catch {
      // 저장 실패해도 게임 결과 화면은 정상 동작
    }
  }

  // 4) 요약 (훈장 말풍선 MedaliNudge 가 이번 주 점수를 봅니다. 두 사람 비교는 2026-11-24 뺐습니다)
  getSummary(): MedaliSummary {
    return {
      apiColor: this.snap.apiColor,
      bintangColor: this.snap.bintangColor,
      bintangTier: this.snap.bintangTier,
      weekPoints: this.snap.apiWeekPoints,
      confirmedCount: this.snap.confirmedCount,
      updatedAt: loadMedaliCache().updatedAt,
    };
  }

  // 5) 전체 재계산 (앱 시작 시 캡슐이 호출)
  async refresh(): Promise<void> {
    try {
      await this.recomputeApi();
      await this.recomputeBintang();
    } catch {
      // IndexedDB를 못 쓰는 환경이면 캐시 색 그대로 둔다
    }
  }
}

// 게임 출제 풀이 미확정/확정을 가르는 데 씁니다. (kata-medali는 이 파일 밖에서 열지 않습니다)
export async function listWordRecords(): Promise<WordRecord[]> {
  try {
    return await getAll<WordRecord>(STORE_WORDS);
  } catch {
    return [];
  }
}

// 이번 주(월요일~오늘)의 일별 로그. 없는 날은 포함되지 않습니다. 훈장 팝업의 요일 막대용.
export async function listWeekLogs(): Promise<DailyLog[]> {
  try {
    const from = dateKey(mondayOf(new Date()));
    const others = loadOthers();
    const all = await getAll<DailyLog>(STORE_DAILY);

    const mineByDate: Record<string, DailyLog> = {};
    const dates = new Set<string>();
    for (const l of all) {
      if (!l || typeof l.date !== "string" || l.date < from) continue;
      mineByDate[l.date] = l;
      dates.add(l.date);
    }
    for (const d of Object.keys(others.byDate)) {
      if (d >= from) dates.add(d);
    }

    return Array.from(dates)
      .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
      .map((d) => mergeDay(mineByDate[d] || null, others, d));
  } catch {
    return [];
  }
}

// 지난주 같은 기간의 불꽃 점수 — 내 정보의 "지난주보다 +N점"(2026-11-24).
// 이번 주 월요일~오늘과 맞대도록 지난주 월요일~같은 요일까지만 셉니다(월요일엔 월요일끼리, 일요일이면 지난주 전체).
// 이번 주 점수와 같은 방법(내 기기 + 다른 기기 몫, 날짜마다 합친 뒤 하루 상한)으로 셉니다.
// hasHistory: 이번 주 월요일보다 앞선 기록이 하나라도 있는가(없으면 첫 주라 비교하지 않음).
export async function lastWeekPoints(now: Date = new Date()): Promise<{ hasHistory: boolean; points: number }> {
  try {
    const thisMon = mondayOf(now);
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const elapsed = Math.round((today.getTime() - thisMon.getTime()) / 86400000); // 월=0 … 일=6
    const from = dateKey(addDays(thisMon, -7));
    const lastSame = dateKey(addDays(thisMon, -7 + elapsed)); // 지난주의 같은 요일(이 날까지 넣음)
    const until = dateKey(thisMon); // 이번 주 월요일 — hasHistory 판단용
    const others = loadOthers();
    const all = await getAll<DailyLog>(STORE_DAILY);
    const mineByDate: Record<string, DailyLog> = {};
    const dates = new Set<string>();
    for (const l of all) {
      if (!l || typeof l.date !== "string") continue;
      mineByDate[l.date] = l;
      dates.add(l.date);
    }
    for (const d of Object.keys(others.byDate)) dates.add(d);
    let hasHistory = false;
    let points = 0;
    for (const d of dates) {
      if (d < until) hasHistory = true;
      if (d >= from && d <= lastSame) points += mergeDay(mineByDate[d] || null, others, d).total;
    }
    return { hasHistory, points };
  } catch {
    return { hasHistory: false, points: 0 };
  }
}

// 이번 달에 처음 외운 단어 수 — 내 정보의 "이번 달 별 +N개"(2026-11-24).
// 처음 외운 시각(firstConfirmedAt)으로 셉니다. 그 칸이 없는 예전 기록은 확정 시각(confirmedAt)으로 대신 셉니다 —
// 그래서 2026-11 안에 다시 확인을 통과한 예전 단어는 한 번 더 세어질 수 있습니다(12월부터는 정확).
// 지금 별로 세는 상태(confirmed·recheck·monitoring)인 단어만, 이 기기의 기록만 셉니다.
export function countMonthStars(words: WordRecord[], now: Date = new Date()): number {
  const start = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 1).getTime();
  let n = 0;
  for (const w of words) {
    if (!w || !(w.status === "confirmed" || w.status === "recheck" || w.status === "monitoring")) continue;
    const at = typeof w.firstConfirmedAt === "number" ? w.firstConfirmedAt : w.confirmedAt;
    if (typeof at === "number" && at >= start && at < end) n++;
  }
  return n;
}

// 서버에 올릴 "내 기기가 번 점수" 원본. 합산본(listWeekLogs)과 달리 다른 기기 몫이
// 절대 섞이면 안 된다 — 섞으면 다음 업로드 때 서로 부풀린다.
export async function listMyRawLogs(days: number): Promise<DailyLog[]> {
  try {
    const back = days > 0 ? days : 60;
    const floor = new Date();
    floor.setDate(floor.getDate() - back);
    const from = dateKey(floor);
    const all = await getAll<DailyLog>(STORE_DAILY);
    return all
      .filter((l) => l && typeof l.date === "string" && l.date >= from)
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  } catch {
    return [];
  }
}

// 서버에 올릴 "내 기기의 확정 단어 수". 스냅샷(getSummary)의 값은 다른 기기 최댓값이
// 이미 섞여 있으므로 업로드에 쓰면 낡은 값이 서로를 붙잡는다.
export async function countMyConfirmed(): Promise<number> {
  try {
    const words = await getAll<WordRecord>(STORE_WORDS);
    let n = 0;
    for (const w of words) {
      if (w && (w.status === "confirmed" || w.status === "recheck" || w.status === "monitoring")) n++;
    }
    return n;
  } catch {
    return 0;
  }
}

// 저장된 게임 판 기록. game을 주면 그 게임만. 최고 기록 표시에 씁니다.
export async function listRounds(game?: GameRound["game"]): Promise<GameRound[]> {
  try {
    const all = await getAll<GameRound>(STORE_ROUNDS);
    return game ? all.filter((r) => r && r.game === game) : all;
  } catch {
    return [];
  }
}

// streak: 최근부터 역산. 점수 없는 날을 만나면 중단(일요일도 보통 날, 2026-11-24).
// 오늘 아직 점수가 없으면 어제까지로 센다.
export function computeStreak(scored: Set<string>, now: Date): number {
  let cur = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!scored.has(dateKey(cur))) cur = addDays(cur, -1);

  let streak = 0;
  for (let guard = 0; guard < 400; guard++) {
    if (!scored.has(dateKey(cur))) break;
    streak++;
    cur = addDays(cur, -1);
  }
  return streak;
}

// rounds 500판 초과분을 오래된 것부터 삭제 (id가 Date.now() 접두라 키 순서 = 시간 순서)
async function evictRounds(): Promise<void> {
  try {
    const db = await openDB();
    const count: number = await new Promise((resolve) => {
      const tx = db.transaction(STORE_ROUNDS, "readonly");
      const req = tx.objectStore(STORE_ROUNDS).count();
      req.onsuccess = () => resolve(req.result || 0);
      req.onerror = () => resolve(0);
    });
    if (count <= MAX_ROUNDS) return;
    const toRemove = count - MAX_ROUNDS;
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_ROUNDS, "readwrite");
      let removed = 0;
      tx.objectStore(STORE_ROUNDS).openCursor().onsuccess = (e: Event) => {
        const cursor = (e.target as IDBRequest).result as IDBCursorWithValue | null;
        if (cursor && removed < toRemove) {
          cursor.delete();
          removed++;
          cursor.continue();
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    });
  } catch {
    // 정리 실패는 무해
  }
}

export const medaliEngine = new MedaliEngine();
