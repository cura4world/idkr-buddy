// src/lib/originMove.ts
// 화면 주소를 옮길 때(1.0.13, GitHub Pages → Cloudflare) 옛 주소의 기기 저장분을 새 주소로 옮기는 장치의 웹 쪽 바탕.
// 설계: docs/release/10-cloudflare-move.md
//
// 브라우저 저장소(localStorage·IndexedDB)는 주소(출처)마다 따로라, 주소가 바뀌면 그때까지의 기록이 보이지 않습니다.
// 스토어 앱 네이티브가 (1) 옛 출처에서 이 파일의 exportOrigin 으로 묶음을 만들고 (2) 받아 두었다가
// (3) 새 출처에서 importRaw 로 그대로 넣습니다. 두 단계 모두 APK 안의 작은 페이지(src/originMove/page.ts)에서 돌아
// 인터넷이 없어도 되고, 앱 코드가 새 출처의 저장소를 건드리기 전에 끝납니다.
//
// 이 파일은 앱의 다른 모듈을 불러오지 않습니다(작은 페이지에 함께 묶이므로). 앱 안에서 "합치기"로 넣는 길은 originMoveMerge.ts.
//
// 지키는 것
//   - 옛 출처의 저장분은 읽기만 합니다. 없는 DB 를 열다가 새로 만들지도 않습니다.
//   - 같은 묶음을 두 번 넣어도 결과가 같습니다(열쇠 기준 덮어쓰기). 기록이 두 배가 되지 않습니다.
//   - 새 출처를 이미 쓰고 있으면(앱이 한 번이라도 열렸으면) 그대로 넣지 않고 "합치기"로 넘깁니다.

export const MOVE_VERSION = 1;

/** 새 출처에 남기는 끝남 표시 (localStorage). 학습 기록이 아니라 기기 표식이므로 localWipe 목록에 넣지 않습니다. */
export const MOVE_MARK_KEY = "kata-origin-move";

/**
 * 옮기는 IndexedDB — 사용자가 만든 것, 그리고 다시 만들려면 AI 를 다시 불러야 하는 글(사전 결과 등).
 * 다시 받을 수 있는 소리·그림·서버 자료(kata-tts-audio·kata-daily-card·kata-bible-ko 등)는 옮기지 않습니다.
 * 분류의 근거는 설계 문서 3장 표.
 */
export const MOVE_IDB_DBS: string[] = [
  "kata-medali",        // 훈장 — 날짜별 점수(공부 시간 포함)·확정 단어·게임 판
  "kata-stories",       // 불러온 이야기
  "kata-percakapan",    // 만든 대화·회화집 폴더
  "kata-lookup-words",  // 찾아본 단어 (게임 출제·찾아본 단어 목록)
  "kata-bible-hl",      // 성경 형광펜
  "kata-prayers",       // 저장한 기도문
  "kata-sermon-ink",    // 설교문 필기
  "kata-devotions",     // 묵상 기록
  "kata-dict-results",  // 사전 결과 (다시 찾으면 하루 한도·AI 비용이 듦)
  "kata-phrases",       // 문장 해설
  "kata-map-places",    // 지도 지점 설명
];

/**
 * 위 목록 가운데 "다시 만들 수 있는" 글 — 묶음이 너무 커서 옮기기가 실패하면 네이티브가 이것을 빼고(?lite=1) 다시 시도합니다.
 * 빠져도 사용자가 만든 기록은 모두 옮겨지고, 이 글들은 다시 찾을 때 새로 만들어집니다.
 */
export const MOVE_IDB_OPTIONAL: string[] = ["kata-dict-results", "kata-phrases", "kata-map-places"];

/** 가벼운 옮기기(lite)에서 묶을 DB 목록 */
export function liteMoveDbs(): string[] {
  return MOVE_IDB_DBS.filter((n) => MOVE_IDB_OPTIONAL.indexOf(n) === -1);
}

/** 옮기지 않는 localStorage 키 — 그 출처에서만 뜻이 있는 일시 값 */
export const MOVE_LS_SKIP: string[] = [
  MOVE_MARK_KEY,
  "kata-error-reloaded-at", // 오류 화면 자동 새로고침 간격 — 출처마다 따로
];

// ---------- 묶음 형식 ----------

export interface IndexDump {
  name: string;
  keyPath: string | string[];
  unique: boolean;
  multiEntry: boolean;
}

export interface StoreDump {
  keyPath: string | string[] | null;
  autoIncrement: boolean;
  indexes: IndexDump[];
  /** keyPath 가 있으면 값 목록, 없으면 [열쇠, 값] 쌍 목록 (둘 다 encodeValue 를 거친 모양) */
  rows: unknown[];
}

export interface DbDump {
  version: number;
  stores: Record<string, StoreDump>;
}

export interface MoveDump {
  app: "kata-kata";
  kind: "origin-move";
  v: 1;
  from: string;
  createdAt: number;
  ls: Record<string, string>;
  idb: Record<string, DbDump>;
}

export interface MoveCounts {
  lsKeys: number;
  dbs: number;
  rows: number;
  /** 직접 넣은 단어 수 (kata-words 중 기본 단어가 아닌 것) — 사람에게 보이는 확인용 */
  myWords: number;
  /** 날짜별 훈장 점수 칸 수 */
  medaliDays: number;
}

export interface MoveMark {
  v: number;
  state: "importing" | "done";
  hash: string;
  at: number;
  from?: string;
  /** done 일 때 어떤 길로 넣었는가 */
  how?: "raw" | "merge" | "empty";
  counts?: MoveCounts;
}

// ---------- 값 바꾸기 (IndexedDB 값 ↔ JSON) ----------
// IndexedDB 에는 Date·ArrayBuffer·Blob 같은 JSON 이 아닌 값이 들어갈 수 있습니다. 표를 붙여 글로 바꿉니다.

const TAG = "$kmT";

function bytesToBase64(bytes: Uint8Array): string {
  let s = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    s += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + CHUNK)));
  }
  return btoa(s);
}

function base64ToBytes(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

async function blobBytes(b: Blob): Promise<Uint8Array> {
  const anyB = b as Blob & { arrayBuffer?: () => Promise<ArrayBuffer> };
  if (typeof anyB.arrayBuffer === "function") return new Uint8Array(await anyB.arrayBuffer());
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(new Uint8Array(r.result as ArrayBuffer));
    r.onerror = () => reject(r.error || new Error("BLOB_READ"));
    r.readAsArrayBuffer(b);
  });
}

/** IndexedDB 에서 읽은 값을 JSON 으로 옮길 수 있는 모양으로 바꿉니다. */
export async function encodeValue(v: unknown): Promise<unknown> {
  if (v === null || typeof v !== "object") {
    if (typeof v === "number" && !isFinite(v)) return { [TAG]: "num", v: String(v) };
    if (typeof v === "undefined") return { [TAG]: "undef" };
    return v;
  }
  if (v instanceof Date) return { [TAG]: "date", v: v.getTime() };
  if (typeof Blob !== "undefined" && v instanceof Blob) {
    return { [TAG]: "blob", type: v.type || "", v: bytesToBase64(await blobBytes(v)) };
  }
  if (v instanceof ArrayBuffer) return { [TAG]: "ab", v: bytesToBase64(new Uint8Array(v)) };
  if (ArrayBuffer.isView(v)) {
    const view = v as ArrayBufferView;
    const bytes = new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
    return { [TAG]: "view", t: Object.prototype.toString.call(v).slice(8, -1), v: bytesToBase64(bytes) };
  }
  if (Array.isArray(v)) {
    const out: unknown[] = [];
    for (const x of v) out.push(await encodeValue(x));
    return out;
  }
  const o = v as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(o)) out[k] = await encodeValue(o[k]);
  // 원래 값에 표 이름과 같은 칸이 있으면 한 겹 감쌉니다(되돌릴 때 표로 오해하지 않게)
  if (Object.prototype.hasOwnProperty.call(o, TAG)) return { [TAG]: "obj", v: out };
  return out;
}

const VIEW_CTORS: Record<string, (b: ArrayBuffer) => ArrayBufferView> = {
  Uint8Array: (b) => new Uint8Array(b),
  Int8Array: (b) => new Int8Array(b),
  Uint8ClampedArray: (b) => new Uint8ClampedArray(b),
  Uint16Array: (b) => new Uint16Array(b),
  Int16Array: (b) => new Int16Array(b),
  Uint32Array: (b) => new Uint32Array(b),
  Int32Array: (b) => new Int32Array(b),
  Float32Array: (b) => new Float32Array(b),
  Float64Array: (b) => new Float64Array(b),
  DataView: (b) => new DataView(b),
};

/** encodeValue 의 반대. */
export function decodeValue(v: unknown): unknown {
  if (v === null || typeof v !== "object") return v;
  if (Array.isArray(v)) return v.map(decodeValue);
  const o = v as Record<string, unknown>;
  const tag = o[TAG];
  if (typeof tag === "string") {
    if (tag === "date") return new Date(Number(o.v));
    if (tag === "num") return Number(o.v);
    if (tag === "undef") return undefined;
    if (tag === "ab") return base64ToBytes(String(o.v)).buffer;
    if (tag === "view") {
      const buf = base64ToBytes(String(o.v)).buffer;
      const make = VIEW_CTORS[String(o.t)] || VIEW_CTORS.Uint8Array;
      return make(buf as ArrayBuffer);
    }
    if (tag === "blob") return new Blob([base64ToBytes(String(o.v)) as BlobPart], { type: String(o.type || "") });
    if (tag === "obj") {
      const inner = o.v as Record<string, unknown>;
      const out: Record<string, unknown> = {};
      for (const k of Object.keys(inner)) out[k] = decodeValue(inner[k]);
      return out;
    }
  }
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(o)) out[k] = decodeValue(o[k]);
  return out;
}

// ---------- 지문·조각 ----------

/**
 * 묶음 글의 지문. 다리(네이티브)를 오가며 조각이 빠지거나 바뀌지 않았는지 보는 용도라 암호용이 아닙니다.
 * FNV-1a 32비트 두 벌(시작값이 다름) + 글 길이.
 */
export function moveHash(text: string): string {
  let a = 0x811c9dc5;
  let b = 0x01000193 ^ 0x5bd1e995;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a ^= c;
    a = Math.imul(a, 0x01000193) >>> 0;
    b ^= c;
    b = Math.imul(b, 0x01000193) >>> 0;
    b ^= b >>> 13;
  }
  const hex = (n: number) => ("00000000" + (n >>> 0).toString(16)).slice(-8);
  return hex(a) + hex(b) + "-" + text.length.toString(36);
}

/** 다리로 넘길 크기로 자릅니다. 글자 수 기준(기본 256K). */
export function splitChunks(text: string, size = 256 * 1024): string[] {
  if (size < 1) size = 1;
  const out: string[] = [];
  for (let i = 0; i < text.length; i += size) out.push(text.slice(i, i + size));
  if (out.length === 0) out.push("");
  return out;
}

export function joinChunks(parts: string[]): string {
  return parts.join("");
}

// ---------- 끝남 표시 ----------

export function readMoveMark(store: Storage): MoveMark | null {
  try {
    const raw = store.getItem(MOVE_MARK_KEY);
    if (!raw) return null;
    const m = JSON.parse(raw) as MoveMark;
    if (!m || (m.state !== "importing" && m.state !== "done") || typeof m.hash !== "string") return null;
    return m;
  } catch (e) {
    return null;
  }
}

export function writeMoveMark(store: Storage, m: MoveMark): void {
  store.setItem(MOVE_MARK_KEY, JSON.stringify(m));
}

/** 이 출처에서 옮김이 끝났는가 (어느 묶음이든) */
export function isMoveDone(store: Storage): boolean {
  const m = readMoveMark(store);
  return !!m && m.state === "done";
}

// ---------- 세기 ----------

function parseArr(raw: string | undefined): unknown[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v : [];
  } catch (e) {
    return [];
  }
}

export function countDump(d: MoveDump): MoveCounts {
  let rows = 0;
  for (const db of Object.keys(d.idb)) {
    const stores = d.idb[db].stores;
    for (const s of Object.keys(stores)) rows += stores[s].rows.length;
  }
  const myWords = parseArr(d.ls["kata-words"]).filter((w) => {
    const x = w as { isShared?: boolean } | null;
    return !!x && !x.isShared;
  }).length;
  const med = d.idb["kata-medali"];
  const medaliDays = med && med.stores.daily ? med.stores.daily.rows.length : 0;
  return { lsKeys: Object.keys(d.ls).length, dbs: Object.keys(d.idb).length, rows, myWords, medaliDays };
}

/** 옮길 것이 하나도 없는 묶음인가 (옛 주소를 한 번도 쓰지 않은 새 설치) */
export function isEmptyDump(d: MoveDump): boolean {
  return Object.keys(d.ls).length === 0 && Object.keys(d.idb).length === 0;
}

// ---------- 옛 출처에서 모으기 ----------

/** 있는 DB 만 엽니다. 없으면 null — 만들려는 순간 취소해서 빈 DB 가 생기지 않게 합니다. */
function openExisting(idb: IDBFactory, name: string, timeoutMs: number): Promise<IDBDatabase | null> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const done = (db: IDBDatabase | null, err?: unknown) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (err) reject(err);
      else resolve(db);
    };
    const timer = setTimeout(() => done(null, new Error("DB_OPEN_TIMEOUT:" + name)), timeoutMs);
    let creating = false;
    let req: IDBOpenDBRequest;
    try {
      req = idb.open(name);
    } catch (e) {
      done(null, e);
      return;
    }
    req.onupgradeneeded = () => {
      creating = true;
      try { req.transaction?.abort(); } catch (e) {}
    };
    req.onsuccess = () => {
      if (creating) {
        try { req.result.close(); } catch (e) {}
        done(null);
        return;
      }
      done(req.result);
    };
    req.onerror = () => {
      if (creating) done(null); // 없던 DB 를 만들려다 취소한 것 — "옮길 것 없음"
      else done(null, req.error || new Error("DB_OPEN_FAILED:" + name));
    };
    req.onblocked = () => done(null, new Error("DB_BLOCKED:" + name));
  });
}

function reqP<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error || new Error("IDB_REQUEST"));
  });
}

async function dumpDb(db: IDBDatabase): Promise<DbDump> {
  const out: DbDump = { version: db.version, stores: {} };
  const names = Array.from(db.objectStoreNames);
  for (const name of names) {
    const tx = db.transaction(name, "readonly");
    const os = tx.objectStore(name);
    const indexes: IndexDump[] = [];
    for (const ixName of Array.from(os.indexNames)) {
      const ix = os.index(ixName);
      indexes.push({ name: ixName, keyPath: ix.keyPath as string | string[], unique: ix.unique, multiEntry: ix.multiEntry });
    }
    const values = await reqP(os.getAll());
    let keys: IDBValidKey[] | null = null;
    if (os.keyPath === null) keys = await reqP(os.getAllKeys());
    // 값 바꾸기(Blob 읽기)는 비동기라 트랜잭션이 끝난 뒤에 합니다
    const rows: unknown[] = [];
    for (let i = 0; i < values.length; i++) {
      const ev = await encodeValue(values[i]);
      rows.push(keys ? [await encodeValue(keys[i]), ev] : ev);
    }
    out.stores[name] = {
      keyPath: os.keyPath as string | string[] | null,
      autoIncrement: os.autoIncrement,
      indexes,
      rows,
    };
  }
  return out;
}

export interface ExportOptions {
  from: string;
  ls?: Storage;
  idb?: IDBFactory;
  dbs?: string[];
  timeoutMs?: number;
}

/** 지금 출처의 저장분을 묶습니다. 읽기만 합니다. */
export async function exportOrigin(opts: ExportOptions): Promise<MoveDump> {
  const store = opts.ls || localStorage;
  const idb = opts.idb || indexedDB;
  const ls: Record<string, string> = {};
  const n = store.length;
  for (let i = 0; i < n; i++) {
    const k = store.key(i);
    if (typeof k !== "string" || MOVE_LS_SKIP.indexOf(k) !== -1) continue;
    const v = store.getItem(k);
    if (v !== null) ls[k] = v;
  }
  const out: Record<string, DbDump> = {};
  for (const name of opts.dbs || MOVE_IDB_DBS) {
    const db = await openExisting(idb, name, opts.timeoutMs || 15000);
    if (!db) continue;
    try {
      const d = await dumpDb(db);
      if (Object.keys(d.stores).length > 0) out[name] = d;
    } finally {
      try { db.close(); } catch (e) {}
    }
  }
  return { app: "kata-kata", kind: "origin-move", v: 1, from: opts.from, createdAt: Date.now(), ls, idb: out };
}

export function isMoveDump(o: unknown): o is MoveDump {
  const d = o as MoveDump;
  return !!d && d.app === "kata-kata" && d.kind === "origin-move" && d.v === 1 &&
    !!d.ls && typeof d.ls === "object" && !!d.idb && typeof d.idb === "object";
}

// ---------- 새 출처에 넣기 ----------

export type ImportPlan = "done" | "raw" | "merge";

/**
 * 새 출처에서 무엇을 할지 정합니다.
 *   done  : 이미 끝남 표시가 있음 → 아무것도 하지 않음
 *   raw   : 비어 있음, 또는 같은 묶음을 넣다가 끊긴 자리(importing + 같은 지문) → 그대로 넣기(다시 넣어도 결과 같음)
 *   merge : 앱이 이미 이 출처를 쓰고 있음 → 그대로 넣으면 새 기록을 덮으므로 앱 안 합치기로 넘김
 */
export function planImport(store: Storage, hash: string): ImportPlan {
  const m = readMoveMark(store);
  if (m && m.state === "done") return "done";
  if (m && m.state === "importing" && m.hash === hash) return "raw";
  for (let i = 0; i < store.length; i++) {
    const k = store.key(i);
    if (typeof k === "string" && k !== MOVE_MARK_KEY) return "merge";
  }
  return "raw";
}

/** 묶음에 적힌 판·저장 칸 모양대로 DB 를 엽니다(없으면 그 모양으로 만듦). 합치기(originMoveMerge.ts)도 씁니다. */
export function openForWrite(idb: IDBFactory, name: string, d: DbDump): Promise<IDBDatabase> {
  const attempt = (withVersion: boolean): Promise<IDBDatabase> =>
    new Promise((resolve, reject) => {
      let req: IDBOpenDBRequest;
      try {
        req = withVersion ? idb.open(name, Math.max(1, d.version)) : idb.open(name);
      } catch (e) {
        reject(e);
        return;
      }
      req.onupgradeneeded = () => {
        const db = req.result;
        const tx = req.transaction;
        for (const sName of Object.keys(d.stores)) {
          const s = d.stores[sName];
          let os: IDBObjectStore;
          if (!db.objectStoreNames.contains(sName)) {
            const params: IDBObjectStoreParameters = { autoIncrement: s.autoIncrement };
            if (s.keyPath !== null) params.keyPath = s.keyPath;
            os = db.createObjectStore(sName, params);
          } else if (tx) {
            os = tx.objectStore(sName);
          } else {
            continue;
          }
          for (const ix of s.indexes) {
            if (!os.indexNames.contains(ix.name)) {
              os.createIndex(ix.name, ix.keyPath, { unique: ix.unique, multiEntry: ix.multiEntry });
            }
          }
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error("DB_OPEN_FAILED:" + name));
      req.onblocked = () => reject(new Error("DB_BLOCKED:" + name));
    });
  // 새 출처에 이미 더 높은 판이 있으면(드문 경우) 판을 지정하지 않고 있는 저장 칸에만 넣습니다
  return attempt(true).catch((e) => {
    const nm = e && (e as { name?: string }).name;
    if (nm === "VersionError") return attempt(false);
    throw e;
  });
}

function putRows(db: IDBDatabase, sName: string, s: StoreDump): Promise<number> {
  return new Promise((resolve, reject) => {
    if (!db.objectStoreNames.contains(sName) || s.rows.length === 0) { resolve(0); return; }
    let n = 0;
    const tx = db.transaction(sName, "readwrite");
    const os = tx.objectStore(sName);
    for (const r of s.rows) {
      if (s.keyPath === null) {
        const pair = r as [unknown, unknown];
        os.put(decodeValue(pair[1]), decodeValue(pair[0]) as IDBValidKey);
      } else {
        os.put(decodeValue(r));
      }
      n++;
    }
    tx.oncomplete = () => resolve(n);
    tx.onerror = () => reject(tx.error || new Error("PUT_FAILED:" + sName));
    tx.onabort = () => reject(tx.error || new Error("PUT_ABORTED:" + sName));
  });
}

export interface ImportOptions {
  ls?: Storage;
  idb?: IDBFactory;
}

/**
 * 묶음을 새 출처에 그대로 넣습니다(planImport 가 "raw" 일 때만 부를 것).
 * 순서: 넣는 중 표시 → IndexedDB → localStorage → 끝남 표시. 중간에 끊기면 다음 시도에서 같은 묶음으로 처음부터 다시 넣습니다.
 */
export async function importRaw(d: MoveDump, hash: string, opts: ImportOptions = {}): Promise<MoveMark> {
  const store = opts.ls || localStorage;
  const idb = opts.idb || indexedDB;
  const counts = countDump(d);
  if (isEmptyDump(d)) {
    const m: MoveMark = { v: MOVE_VERSION, state: "done", hash, at: Date.now(), from: d.from, how: "empty", counts };
    writeMoveMark(store, m);
    return m;
  }
  writeMoveMark(store, { v: MOVE_VERSION, state: "importing", hash, at: Date.now(), from: d.from });
  for (const name of Object.keys(d.idb)) {
    const dd = d.idb[name];
    const db = await openForWrite(idb, name, dd);
    try {
      for (const sName of Object.keys(dd.stores)) await putRows(db, sName, dd.stores[sName]);
    } finally {
      try { db.close(); } catch (e) {}
    }
  }
  for (const k of Object.keys(d.ls)) {
    if (MOVE_LS_SKIP.indexOf(k) !== -1) continue;
    store.setItem(k, d.ls[k]); // 저장 공간이 가득 차면 여기서 던집니다 — 끝남 표시를 남기지 않고 실패로 알립니다
  }
  const m: MoveMark = { v: MOVE_VERSION, state: "done", hash, at: Date.now(), from: d.from, how: "raw", counts };
  writeMoveMark(store, m);
  return m;
}

// ---------- 네이티브 다리 ----------
// 스토어 앱 1.0.13 의 MainActivity 가 넣는 객체입니다. 모양은 설계 문서 5장.

export interface KataMoveBridge {
  /** 내보내기: i 번째 조각 (n 개 중) */
  put?: (i: number, n: number, text: string) => void;
  /** 받아 넣기·합치기: 받아 둔 묶음의 조각 수 / i 번째 조각 / 지문 */
  chunkCount?: () => number;
  chunk?: (i: number) => string;
  hash?: () => string;
  /** 앱이 합쳐 넣어야 할 묶음이 있으면 그 지문, 없으면 "" */
  pending?: () => string;
  /** 단계가 끝남 — stage: export | import | merge, resultJson: {plan, hash, counts} */
  finish?: (stage: string, hash: string, resultJson: string) => void;
  /** 단계가 실패함 */
  fail?: (stage: string, code: string) => void;
}

export function getBridge(): KataMoveBridge | null {
  try {
    const b = (window as unknown as { KataMove?: KataMoveBridge }).KataMove;
    return b && typeof b === "object" ? b : null;
  } catch (e) {
    return null;
  }
}

/** 네이티브가 받아 둔 묶음을 조각으로 받아 다시 붙이고 지문을 확인합니다. */
export function pullDumpFromBridge(b: KataMoveBridge): { dump: MoveDump; hash: string } {
  if (!b.chunkCount || !b.chunk || !b.hash) throw new Error("NO_BRIDGE");
  const n = Number(b.chunkCount());
  if (!(n >= 1)) throw new Error("NO_DUMP");
  const parts: string[] = [];
  for (let i = 0; i < n; i++) parts.push(String(b.chunk(i)));
  const text = joinChunks(parts);
  const hash = String(b.hash());
  if (moveHash(text) !== hash) throw new Error("HASH_MISMATCH");
  const o = JSON.parse(text);
  if (!isMoveDump(o)) throw new Error("BAD_DUMP");
  return { dump: o, hash };
}

/** 묶음을 글로 바꿔 조각으로 네이티브에 넘깁니다. 넘긴 글의 지문을 돌려줍니다. */
export function pushDumpToBridge(b: KataMoveBridge, d: MoveDump, size?: number): string {
  if (!b.put) throw new Error("NO_BRIDGE");
  const text = JSON.stringify(d);
  const parts = splitChunks(text, size);
  for (let i = 0; i < parts.length; i++) b.put(i, parts.length, parts[i]);
  return moveHash(text);
}
