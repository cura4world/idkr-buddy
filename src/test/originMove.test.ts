// 화면 주소 옮김(1.0.13) — 옛 출처에서 묶기·새 출처에 그대로 넣기·합치기 (docs/release/10-cloudflare-move.md 8장)
// 두 출처는 IndexedDB 흉내(fake-indexeddb)의 공장 두 개와 메모리 저장소 두 개로 따로 둡니다.

import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it } from "vitest";
import {
  MOVE_IDB_OPTIONAL,
  MOVE_MARK_KEY,
  MoveDump,
  liteMoveDbs,
  KataMoveBridge,
  decodeValue,
  encodeValue,
  exportOrigin,
  importRaw,
  isMoveDone,
  joinChunks,
  moveHash,
  planImport,
  pullDumpFromBridge,
  pushDumpToBridge,
  readMoveMark,
  splitChunks,
  writeMoveMark,
} from "@/lib/originMove";
import { dumpToBundle, mergeDaily, mergeDump } from "@/lib/originMoveMerge";
import { addCategory, addWord, getSavedWordIds, getWords, isBuiltInWord, setSavedWordIds } from "@/lib/store";

class MemStorage implements Storage {
  private m = new Map<string, string>();
  get length() { return this.m.size; }
  clear() { this.m.clear(); }
  getItem(k: string) { return this.m.has(k) ? (this.m.get(k) as string) : null; }
  key(i: number) { return Array.from(this.m.keys())[i] ?? null; }
  removeItem(k: string) { this.m.delete(k); }
  setItem(k: string, v: string) { this.m.set(k, String(v)); }
}

function openDb(f: IDBFactory, name: string, version: number, make: (db: IDBDatabase) => void): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = f.open(name, version);
    r.onupgradeneeded = () => make(r.result);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

function putAll(db: IDBDatabase, store: string, rows: unknown[], keys?: IDBValidKey[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, "readwrite");
    rows.forEach((r, i) => (keys ? tx.objectStore(store).put(r, keys[i]) : tx.objectStore(store).put(r)));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function getAll(f: IDBFactory, name: string, store: string): Promise<unknown[]> {
  return new Promise((resolve, reject) => {
    const r = f.open(name);
    r.onsuccess = () => {
      const db = r.result;
      const tx = db.transaction(store, "readonly");
      const q = tx.objectStore(store).getAll();
      q.onsuccess = () => { db.close(); resolve(q.result); };
      q.onerror = () => reject(q.error);
    };
    r.onerror = () => reject(r.error);
  });
}

async function dbNames(f: IDBFactory): Promise<string[]> {
  const list = await f.databases();
  return list.map((d) => d.name || "").sort();
}

/** 옛 출처(github.io)를 실제 공개판 기록 모양으로 채웁니다 */
async function seedOldOrigin(f: IDBFactory, ls: Storage) {
  const med = await openDb(f, "kata-medali", 1, (db) => {
    db.createObjectStore("daily", { keyPath: "date" });
    db.createObjectStore("words", { keyPath: "word" });
    db.createObjectStore("rounds", { keyPath: "id" });
  });
  await putAll(med, "daily", [
    { date: "2026-12-01", points: { game: 30, read: 5 }, total: 35, usageMs: 600000 },
    { date: "2026-12-02", points: { game: 10 }, total: 10 },
  ]);
  await putAll(med, "words", [{ word: "makan", corrects: 4, firstAt: 1 }]);
  await putAll(med, "rounds", [{ id: "r1", game: "kata", at: new Date(1700000000000) }]);
  med.close();
  const st = await openDb(f, "kata-stories", 1, (db) => {
    const os = db.createObjectStore("stories", { keyPath: "id" });
    os.createIndex("createdAt", "createdAt", { unique: false });
  });
  await putAll(st, "stories", [{ id: "s1", title: "Pasar", createdAt: 5, body: "Ibu pergi ke pasar." }]);
  st.close();
  // 열쇠가 값 밖에 있는 저장 칸(keyPath 없음)도 옮겨지는지
  const lw = await openDb(f, "kata-lookup-words", 1, (db) => { db.createObjectStore("words"); });
  await putAll(lw, "words", [{ meaning: "먹다" }, { meaning: "가다" }], ["makan", "pergi"]);
  lw.close();
  // 캐시(옮기지 않음)
  const tts = await openDb(f, "kata-tts-audio", 1, (db) => { db.createObjectStore("audio", { keyPath: "key" }); });
  await putAll(tts, "audio", [{ key: "say:makan", data: new Uint8Array([1, 2, 3]) }]);
  tts.close();

  ls.setItem("kata-words", JSON.stringify([
    { id: "u1", word: "bandara", meaning: "공항", example: "", exampleMeaning: "", categoryId: "c-travel", createdAt: 1 },
    { id: "sh1", word: "kasih", meaning: "사랑", example: "", exampleMeaning: "", categoryId: "shared-x", createdAt: 1, isShared: true },
  ]));
  ls.setItem("kata-categories", JSON.stringify([{ id: "c-travel", name: "여행", emoji: "✈️" }]));
  ls.setItem("kata-saved", JSON.stringify(["u1"]));
  ls.setItem("phrase-saved", JSON.stringify([{ id: "p1", text: "Selamat pagi" }]));
  ls.setItem("kata-public-session", JSON.stringify({ token: "test-session", exp: 9 }));
  ls.setItem("medali-device-id", "dev123abc");
  ls.setItem("app-font-scale-step", "6");
  ls.setItem("kata-error-reloaded-at", "123");
}

function fakeBridge(chunkSize: number) {
  const parts: string[] = [];
  let hash = "";
  const finished: { stage: string; hash: string; result: string }[] = [];
  const failed: { stage: string; code: string }[] = [];
  const b: KataMoveBridge = {
    put: (i, n, text) => { parts[i] = text; parts.length = n; },
    chunkCount: () => parts.length,
    chunk: (i) => parts[i],
    hash: () => hash,
    finish: (stage, h, result) => finished.push({ stage, hash: h, result }),
    fail: (stage, code) => failed.push({ stage, code }),
  };
  return {
    b, parts, finished, failed,
    send(d: MoveDump) { hash = pushDumpToBridge(b, d, chunkSize); return hash; },
    setHash(h: string) { hash = h; },
  };
}

describe("값 바꾸기", () => {
  it("Date·바이트·keyPath 없는 열쇠·표 이름과 겹치는 칸이 되돌아온다", async () => {
    const v = {
      at: new Date(1700000000000),
      bytes: new Uint8Array([0, 255, 7]),
      buf: new Uint8Array([9, 8]).buffer,
      nested: [{ $kmT: "loose", n: 1 }, undefined, NaN],
      text: "가나다",
    };
    const back = decodeValue(JSON.parse(JSON.stringify(await encodeValue(v)))) as typeof v;
    expect(back.at instanceof Date && back.at.getTime()).toBe(1700000000000);
    expect(Array.from(back.bytes)).toEqual([0, 255, 7]);
    expect(Array.from(new Uint8Array(back.buf))).toEqual([9, 8]);
    expect(back.nested[0]).toEqual({ $kmT: "loose", n: 1 });
    expect(back.nested[1]).toBeUndefined();
    expect(Number.isNaN(back.nested[2] as number)).toBe(true);
    expect(back.text).toBe("가나다");
  });

  it("지문은 같은 글에 같고, 한 글자만 달라도 다르다 · 조각을 붙이면 원래 글", () => {
    expect(moveHash("abc")).toBe(moveHash("abc"));
    expect(moveHash("abc")).not.toBe(moveHash("abd"));
    const t = "x".repeat(1000) + "끝";
    const parts = splitChunks(t, 300);
    expect(parts.length).toBe(4);
    expect(joinChunks(parts)).toBe(t);
    expect(splitChunks("", 10)).toEqual([""]);
  });
});

describe("옛 출처에서 묶기", () => {
  it("사용자 기록은 담고 캐시·일시 값은 빼며, 옛 출처를 바꾸지 않는다(없는 DB 를 만들지 않음)", async () => {
    const oldF = new IDBFactory();
    const oldLs = new MemStorage();
    await seedOldOrigin(oldF, oldLs);
    const namesBefore = await dbNames(oldF);
    const lsBefore = JSON.stringify(Array.from({ length: oldLs.length }, (_, i) => oldLs.key(i)).map((k) => [k, oldLs.getItem(k as string)]));

    const d = await exportOrigin({ from: "https://cura4world.github.io", ls: oldLs, idb: oldF });

    expect(Object.keys(d.idb).sort()).toEqual(["kata-lookup-words", "kata-medali", "kata-stories"]);
    expect(d.idb["kata-tts-audio"]).toBeUndefined();
    expect(d.idb["kata-medali"].stores.daily.rows.length).toBe(2);
    expect(d.idb["kata-stories"].stores.stories.indexes.map((x) => x.name)).toEqual(["createdAt"]);
    expect(d.idb["kata-lookup-words"].stores.words.keyPath).toBeNull();
    expect(d.ls["kata-public-session"]).toBeTruthy();
    expect(d.ls["kata-error-reloaded-at"]).toBeUndefined();
    // 옛 출처는 그대로
    expect(await dbNames(oldF)).toEqual(namesBefore);
    expect(namesBefore).not.toContain("kata-prayers");
    const lsAfter = JSON.stringify(Array.from({ length: oldLs.length }, (_, i) => oldLs.key(i)).map((k) => [k, oldLs.getItem(k as string)]));
    expect(lsAfter).toBe(lsBefore);
  });
});

describe("가벼운 옮기기(lite)", () => {
  it("다시 만들 수 있는 글(사전 결과 등)만 빠지고 사용자 기록은 모두 남는다", async () => {
    const f = new IDBFactory();
    const ls = new MemStorage();
    await seedOldOrigin(f, ls);
    const dr = await openDb(f, "kata-dict-results", 1, (db) => { db.createObjectStore("results", { keyPath: "q" }); });
    await putAll(dr, "results", [{ q: "makan", body: "먹다" }]);
    dr.close();
    const full = await exportOrigin({ from: "o", ls, idb: f });
    const lite = await exportOrigin({ from: "o", ls, idb: f, dbs: liteMoveDbs() });
    expect(full.idb["kata-dict-results"]).toBeTruthy();
    expect(lite.idb["kata-dict-results"]).toBeUndefined();
    expect(Object.keys(lite.idb).sort()).toEqual(["kata-lookup-words", "kata-medali", "kata-stories"]);
    expect(MOVE_IDB_OPTIONAL.every((n) => liteMoveDbs().indexOf(n) === -1)).toBe(true);
  });
});

describe("새 출처에 그대로 넣기", () => {
  it("값·판·찾아보기 칸이 그대로 들어가고, 두 번 넣어도 두 배가 되지 않는다", async () => {
    const oldF = new IDBFactory();
    const oldLs = new MemStorage();
    await seedOldOrigin(oldF, oldLs);
    const d = await exportOrigin({ from: "https://cura4world.github.io", ls: oldLs, idb: oldF });
    const hash = moveHash(JSON.stringify(d));

    const newF = new IDBFactory();
    const newLs = new MemStorage();
    expect(planImport(newLs, hash)).toBe("raw");
    const m1 = await importRaw(d, hash, { ls: newLs, idb: newF });
    expect(m1.state).toBe("done");
    expect(m1.how).toBe("raw");
    expect(m1.counts?.myWords).toBe(1);
    expect(m1.counts?.medaliDays).toBe(2);
    expect(isMoveDone(newLs)).toBe(true);
    expect(planImport(newLs, hash)).toBe("done");

    // 같은 묶음을 한 번 더 (네이티브가 끝남을 못 받고 다시 시도한 경우)
    await importRaw(d, hash, { ls: newLs, idb: newF });

    const daily = (await getAll(newF, "kata-medali", "daily")) as { date: string; total: number }[];
    expect(daily.length).toBe(2);
    expect(daily.find((x) => x.date === "2026-12-01")?.total).toBe(35);
    const rounds = (await getAll(newF, "kata-medali", "rounds")) as { at: Date }[];
    expect(rounds[0].at instanceof Date).toBe(true);
    const lookups = await getAll(newF, "kata-lookup-words", "words");
    expect(lookups.length).toBe(2);
    expect(newLs.getItem("kata-public-session")).toBe(oldLs.getItem("kata-public-session"));
    expect(newLs.getItem("medali-device-id")).toBe("dev123abc");
    expect(newLs.getItem("kata-error-reloaded-at")).toBeNull();
    expect(JSON.parse(newLs.getItem("kata-words") as string).length).toBe(2);
    // 판·찾아보기 칸
    const db = await new Promise<IDBDatabase>((res) => { const r = newF.open("kata-stories"); r.onsuccess = () => res(r.result); });
    expect(db.version).toBe(1);
    expect(Array.from(db.transaction("stories").objectStore("stories").indexNames)).toEqual(["createdAt"]);
    db.close();
  });

  it("넣다가 끊긴 자리(같은 지문)는 다시 그대로 넣고, 앱이 이미 쓴 출처는 합치기로 넘긴다", async () => {
    const ls = new MemStorage();
    writeMoveMark(ls, { v: 1, state: "importing", hash: "h1", at: 1 });
    ls.setItem("kata-words", "[]"); // 끊기기 전에 일부 들어간 값
    expect(planImport(ls, "h1")).toBe("raw");
    expect(planImport(ls, "h2")).toBe("merge");

    const used = new MemStorage();
    used.setItem("kata-categories", "[]"); // 앱이 한 번 열림
    expect(planImport(used, "h1")).toBe("merge");
  });

  it("옛 주소를 쓴 적 없는 새 설치는 '빈 묶음'으로 끝남만 남긴다", async () => {
    const d = await exportOrigin({ from: "x", ls: new MemStorage(), idb: new IDBFactory() });
    const ls = new MemStorage();
    const m = await importRaw(d, moveHash(JSON.stringify(d)), { ls, idb: new IDBFactory() });
    expect(m.how).toBe("empty");
    expect(ls.length).toBe(1);
    expect(readMoveMark(ls)?.state).toBe("done");
  });
});

describe("네이티브 다리", () => {
  it("작은 조각으로 넘기고 받아도 같은 묶음, 조각이 바뀌면 지문 불일치", async () => {
    const oldF = new IDBFactory();
    const oldLs = new MemStorage();
    await seedOldOrigin(oldF, oldLs);
    const d = await exportOrigin({ from: "o", ls: oldLs, idb: oldF });
    const fb = fakeBridge(200);
    fb.send(d);
    expect(fb.parts.length).toBeGreaterThan(3);
    const got = pullDumpFromBridge(fb.b);
    expect(got.dump).toEqual(JSON.parse(JSON.stringify(d)));

    fb.parts[1] = fb.parts[1].slice(0, -1) + "#";
    expect(() => pullDumpFromBridge(fb.b)).toThrow("HASH_MISMATCH");
  });
});

describe("합치기 (새 주소를 이미 쓴 뒤 다시 옮길 때)", () => {
  beforeEach(async () => {
    localStorage.clear();
    const list = await indexedDB.databases();
    for (const x of list) if (x.name) indexedDB.deleteDatabase(x.name);
  });

  it("단어·저장한 표현·다시 외울 표시는 겹치지 않고, 날짜별 점수는 더하지 않으며, 두 번 돌려도 같다", async () => {
    const oldF = new IDBFactory();
    const oldLs = new MemStorage();
    await seedOldOrigin(oldF, oldLs);
    const d = await exportOrigin({ from: "o", ls: oldLs, idb: oldF });

    // 새 주소에서 이미 쓴 상태: 단어 하나, 글자 크기 바꿈, 같은 날 점수 일부
    const mine = addCategory("새 단어장", "📘");
    addWord({ word: "kopi", meaning: "커피", example: "", exampleMeaning: "", categoryId: mine.id });
    localStorage.setItem("app-font-scale-step", "3");
    const med = await openDb(indexedDB as unknown as IDBFactory, "kata-medali", 1, (db) => {
      db.createObjectStore("daily", { keyPath: "date" });
      db.createObjectStore("words", { keyPath: "word" });
      db.createObjectStore("rounds", { keyPath: "id" });
    });
    await putAll(med, "daily", [{ date: "2026-12-01", points: { game: 12 }, total: 12, usageMs: 1000 }]);
    med.close();

    expect(dumpToBundle(d).ls["app-font-scale-step"]).toBeUndefined(); // 새 주소의 설정을 덮지 않음

    await mergeDump(d);
    await mergeDump(d); // 다시 돌려도

    const myWords = getWords().filter((w) => !isBuiltInWord(w)).map((w) => w.word).sort();
    expect(myWords).toEqual(["bandara", "kopi"]);
    expect(getSavedWordIds().filter((x) => x === getWords().find((w) => w.word === "bandara")?.id).length).toBe(1);
    expect(JSON.parse(localStorage.getItem("phrase-saved") as string).length).toBe(1);
    expect(localStorage.getItem("app-font-scale-step")).toBe("3");
    expect(localStorage.getItem("kata-public-session")).toBe(oldLs.getItem("kata-public-session"));

    const daily = (await getAll(indexedDB as unknown as IDBFactory, "kata-medali", "daily")) as {
      date: string; points: Record<string, number>; total: number; usageMs?: number;
    }[];
    const d1 = daily.find((x) => x.date === "2026-12-01");
    expect(d1?.points).toEqual({ game: 30, read: 5 });
    expect(d1?.total).toBe(35);
    expect(d1?.usageMs).toBe(600000);
    expect(daily.length).toBe(2);
    const stories = await getAll(indexedDB as unknown as IDBFactory, "kata-stories", "stories");
    expect(stories.length).toBe(1);
    const lookups = await getAll(indexedDB as unknown as IDBFactory, "kata-lookup-words", "words");
    expect(lookups.length).toBe(2);
    setSavedWordIds([]);
  });

  it("날짜별 점수 합치기는 칸마다 큰 쪽 — 같은 값을 다시 합쳐도 그대로", () => {
    const a = { date: "d", points: { game: 5, read: 9 }, total: 14 };
    const b = { date: "d", points: { game: 7 }, total: 7, usageMs: 50 };
    const once = mergeDaily(a, b) as { points: Record<string, number>; total: number; usageMs: number };
    expect(once.points).toEqual({ game: 7, read: 9 });
    expect(once.total).toBe(16);
    expect(mergeDaily(once, b)).toEqual(once);
  });

  it("끝남 표시 키는 묶음에 실리지 않는다", async () => {
    const ls = new MemStorage();
    ls.setItem(MOVE_MARK_KEY, JSON.stringify({ v: 1, state: "done", hash: "x", at: 1 }));
    ls.setItem("tts-voice", "Kore");
    const d = await exportOrigin({ from: "o", ls, idb: new IDBFactory() });
    expect(Object.keys(d.ls)).toEqual(["tts-voice"]);
  });
});
