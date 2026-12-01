// src/lib/originMoveMerge.ts
// 주소 옮김(originMove.ts)의 "합치기" 길 — 새 주소를 이미 쓰고 있을 때만 씁니다.
// 설계: docs/release/10-cloudflare-move.md 4장
//
// 보통은 앱이 새 주소에서 처음 열리기 전에 네이티브가 그대로 넣기(importRaw)를 끝냅니다. 그런데 옮기기가 실패해
// 사용자가 "나중에 하기"로 앱을 먼저 열었다면, 새 주소에도 기록이 생깁니다. 그때는 그대로 넣으면 새 기록을 덮으므로
// 앱이 켜진 뒤 여기서 합칩니다. 단어장·형광펜·기도문·필기·훈장 확정 단어·게임 기록·이야기·대화는 기존 백업 되돌리기
// (transfer.ts applyBundle)를 그대로 쓰고, 그 밖의 것은 "없는 것만 넣기"로 넣습니다.
// 몇 번을 다시 돌려도 결과가 같습니다(같은 단어·같은 열쇠는 하나만 남고, 날짜별 점수는 더하지 않고 큰 쪽).

import { isBuiltInWord, isBuiltInCategory } from "@/lib/store";
import { applyBundle, PersonalBundle } from "@/lib/transfer";
import type { Category, Word } from "@/lib/store";
import {
  DbDump,
  MoveCounts,
  MoveDump,
  MOVE_VERSION,
  countDump,
  decodeValue,
  getBridge,
  openForWrite,
  pullDumpFromBridge,
  readMoveMark,
  writeMoveMark,
} from "@/lib/originMove";

const WORD_KEYS = ["kata-categories", "kata-words", "kata-saved", "shared_seed_version"];
/** 목록끼리 합치는 값 — applyBundle 이 두 쪽을 합칩니다 */
const LIST_MERGE_KEYS = ["phrase-saved", "dict-search-history"];

/** applyBundle(기존 되돌리기)이 합치는 IndexedDB 저장 칸 — transfer.ts 의 DB_SPECS·CREATION_SPECS 와 같은 목록 */
const BUNDLE_STORES: Record<string, string[]> = {
  "kata-bible-hl": ["chapters"],
  "kata-prayers": ["prayers"],
  "kata-sermon-ink": ["ink"],
  "kata-medali": ["words", "rounds"],
  "kata-stories": ["stories"],
  "kata-percakapan": ["scenes", "cats"],
};

function parseArr<T>(raw: string | undefined): T[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? (v as T[]) : [];
  } catch (e) {
    return [];
  }
}

function lsHas(k: string): boolean {
  try {
    const v = localStorage.getItem(k);
    return v !== null && v !== "";
  } catch (e) {
    return false;
  }
}

/**
 * 주소 옮김 묶음을 기존 백업 묶음 모양으로 바꿉니다.
 * 화면 설정은 이 기기(새 주소)에 이미 값이 있으면 빼서, 새 주소에서 바꾼 설정을 옛 값으로 되돌리지 않습니다.
 */
export function dumpToBundle(d: MoveDump): PersonalBundle {
  const allWords = parseArr<Word>(d.ls["kata-words"]);
  const words = allWords.filter((w) => w && typeof w.word === "string" && !isBuiltInWord(w));
  const usedCats = new Set(words.map((w) => w.categoryId));
  const categories = parseArr<Category>(d.ls["kata-categories"]).filter(
    (c) => c && typeof c.id === "string" && (!isBuiltInCategory(c) || usedCats.has(c.id)),
  );
  const saved = parseArr<string>(d.ls["kata-saved"]).filter((x) => typeof x === "string");

  const ls: Record<string, string> = {};
  for (const k of Object.keys(d.ls)) {
    if (WORD_KEYS.indexOf(k) !== -1) continue;
    if (LIST_MERGE_KEYS.indexOf(k) === -1 && lsHas(k)) continue;
    ls[k] = d.ls[k];
  }

  const idb: Record<string, Record<string, unknown[]>> = {};
  for (const db of Object.keys(BUNDLE_STORES)) {
    const dd = d.idb[db];
    if (!dd) continue;
    const part: Record<string, unknown[]> = {};
    for (const s of BUNDLE_STORES[db]) {
      const sd = dd.stores[s];
      if (!sd || sd.keyPath === null || sd.rows.length === 0) continue;
      part[s] = sd.rows.map(decodeValue);
    }
    if (Object.keys(part).length > 0) idb[db] = part;
  }

  return {
    app: "kata-kata",
    kind: "personal-backup",
    v: 1,
    createdAt: d.createdAt,
    words: { categories, words, saved },
    ls,
    idb,
  };
}

/** 날짜별 훈장 점수 합치기 — 더하지 않고 칸마다 큰 쪽(두 번 돌려도 같음) */
export function mergeDaily(local: unknown, inc: unknown): unknown {
  if (!local || typeof local !== "object") return inc;
  const l = local as { date?: string; points?: Record<string, number>; total?: number; usageMs?: number };
  const i = (inc || {}) as typeof l;
  const points: Record<string, number> = { ...(l.points || {}) };
  for (const k of Object.keys(i.points || {})) {
    const v = Number((i.points || {})[k]) || 0;
    if (v > (Number(points[k]) || 0)) points[k] = v;
  }
  let total = 0;
  for (const k of Object.keys(points)) total += Number(points[k]) || 0;
  total = Math.max(total, Number(l.total) || 0, Number(i.total) || 0);
  const usageMs = Math.max(Number(l.usageMs) || 0, Number(i.usageMs) || 0);
  const out: Record<string, unknown> = { ...i, ...l, points, total };
  if (usageMs > 0) out.usageMs = usageMs;
  return out;
}

function reqP<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error || new Error("IDB_REQUEST"));
  });
}

/** 기존 되돌리기가 다루지 않는 저장 칸: 없는 것만 넣기(날짜별 훈장 점수만 큰 쪽 합치기) */
async function mergeRestIdb(name: string, dd: DbDump, idb: IDBFactory): Promise<number> {
  const skip = BUNDLE_STORES[name] || [];
  const stores = Object.keys(dd.stores).filter((s) => skip.indexOf(s) === -1 && dd.stores[s].rows.length > 0);
  if (stores.length === 0) return 0;
  const db = await openForWrite(idb, name, dd);
  let written = 0;
  try {
    for (const s of stores) {
      if (!db.objectStoreNames.contains(s)) continue;
      const sd = dd.stores[s];
      const isDaily = name === "kata-medali" && s === "daily";
      // 값을 먼저 풀어 두고, 한 트랜잭션 안에서는 기다림 없이 get→put 만 합니다
      const rows = sd.rows.map((r) => {
        if (sd.keyPath === null) {
          const pair = r as [unknown, unknown];
          return { key: decodeValue(pair[0]) as IDBValidKey, value: decodeValue(pair[1]) };
        }
        return { key: undefined as IDBValidKey | undefined, value: decodeValue(r) };
      });
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(s, "readwrite");
        const os = tx.objectStore(s);
        for (const row of rows) {
          let key: IDBValidKey | undefined = row.key;
          if (key === undefined && typeof sd.keyPath === "string") {
            key = (row.value as Record<string, unknown>)[sd.keyPath] as IDBValidKey;
          }
          if (key === undefined || key === null) continue;
          const g = os.get(key);
          g.onsuccess = () => {
            const cur = g.result;
            if (cur === undefined) {
              if (sd.keyPath === null) os.put(row.value, key); else os.put(row.value);
              written++;
            } else if (isDaily) {
              os.put(mergeDaily(cur, row.value));
              written++;
            }
          };
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error || new Error("MERGE_FAILED:" + name));
        tx.onabort = () => reject(tx.error || new Error("MERGE_ABORTED:" + name));
      });
    }
  } finally {
    try { db.close(); } catch (e) {}
  }
  return written;
}

/** 그 밖의 localStorage 값(로그인 세션·결제 확인 대기·기기 번호·퍼즐 기록 등): 이 기기에 없을 때만 넣습니다. */
function fillRestLocalStorage(d: MoveDump, handled: Record<string, string>): number {
  let n = 0;
  for (const k of Object.keys(d.ls)) {
    if (WORD_KEYS.indexOf(k) !== -1 || LIST_MERGE_KEYS.indexOf(k) !== -1) continue;
    if (Object.prototype.hasOwnProperty.call(handled, k) && lsHas(k)) continue; // applyBundle 이 이미 넣음
    if (lsHas(k)) continue;
    try { localStorage.setItem(k, d.ls[k]); n++; } catch (e) {}
  }
  return n;
}

/** 묶음을 이 출처(새 주소)에 합칩니다. 끝나면 호출한 쪽이 화면을 새로 열어야 합니다(applyBundle 과 같음). */
export async function mergeDump(d: MoveDump, idb: IDBFactory = indexedDB): Promise<MoveCounts> {
  const bundle = dumpToBundle(d);
  await applyBundle(bundle);
  for (const name of Object.keys(d.idb)) {
    try {
      await mergeRestIdb(name, d.idb[name], idb);
    } catch (e) {
      // 한 DB 가 실패해도 나머지는 계속합니다 (기존 되돌리기와 같은 방침)
    }
  }
  fillRestLocalStorage(d, bundle.ls);
  return countDump(d);
}

export type PendingMergeResult = "none" | "merged" | "failed";

/**
 * 스토어 앱(1.0.13~)이 "합쳐 넣을 묶음이 있다"고 하면 받아서 합칩니다. 네이티브 다리가 없으면 아무것도 하지 않습니다.
 * "merged" 를 돌려주면 부른 쪽이 화면을 새로 엽니다.
 */
export async function runPendingOriginMerge(): Promise<PendingMergeResult> {
  const b = getBridge();
  if (!b || typeof b.pending !== "function") return "none";
  let h = "";
  try { h = String(b.pending() || ""); } catch (e) { return "none"; }
  if (!h) return "none";
  const mark = readMoveMark(localStorage);
  if (mark && mark.state === "done" && mark.hash === h) {
    try { b.finish?.("merge", h, JSON.stringify({ plan: "done", hash: h })); } catch (e) {}
    return "none";
  }
  try {
    const { dump, hash } = pullDumpFromBridge(b);
    const counts = await mergeDump(dump);
    writeMoveMark(localStorage, { v: MOVE_VERSION, state: "done", hash, at: Date.now(), from: dump.from, how: "merge", counts });
    try { b.finish?.("merge", hash, JSON.stringify({ plan: "merge", hash, counts })); } catch (e) {}
    return "merged";
  } catch (e) {
    const code = e instanceof Error ? e.message.slice(0, 60) : "FAILED";
    try { b.fail?.("merge", code); } catch (e2) {}
    return "failed";
  }
}
