// @ts-check
// ImageStore のプローブ（03 §5.1 手順 5・§7.7、guidelines §1.2・§4.6 S1・S3、T1_spec §3.1・AC-T1c-06）と、自己診断の
// IndexedDB の部分（保存領域の印 AC-T1c-14、スパイク S-1。§3.4）。読み書きの本体（put・get・usage など）は T6。
// プローブ: DB ringline（version 1）の images を、open に 2 秒のタイムアウト → 1 回だけ再試行 → 試験用の記録 __probe__ の
// put・get・delete → idb。だめなら localStorage の書き込みテスト（ringline.img.__probe__ を書いて消す）→ ls。だめなら mem。
// put の後は、読みの成否によらず __probe__ を消す（同じ接続で消せなければ、開き直して消す。AC-T1c-06「必ず消す」）。
// 起動を待たせない（boot は完了を待たない。終わったら performance.mark('images:probed')）。値は ArrayBuffer で持つ
// （Safari の一部で Blob の保存が失敗するため。03 §7.7）。onversionchange で閉じる（別のタブの更新を妨げない）。
// open・deleteDatabase・databases() は、どれも 2 秒で打ち切る（返らない環境でも自己診断が終わるように。S3・QR-011）。
// 失敗は Result（reason は 'quota'・'unavailable'・'timeout'・'unknown'、文は detail。guidelines §4.6 S1・§5.3）。

import { STORAGE } from '../../config/storage.js';
import { failure } from '../kv.calc.js';

/** @typedef {import('../kv.js').Kv} Kv */

/** 想定内の失敗の理由（guidelines §4.6 S1。kv.calc の分類に、打ち切りの 'timeout' を足したもの）。 */
/** @typedef {import('../kv.calc.js').KvFailReason | 'timeout'} StoreFailReason */
/** @typedef {{ok: false, reason: StoreFailReason, detail: string}} StoreFailure */

/**
 * プローブの結果。
 * @typedef {object} ImageProbeResult
 * @property {'idb' | 'ls' | 'mem'} kind
 * @property {number} durationMs  始めてから決まるまで
 * @property {number} attempts    IndexedDB の open を試した回数（後片付けの開き直しは数えない）
 * @property {StoreFailReason | ''} reason  idb にならなかった理由（idb なら空）
 * @property {string} detail      理由の説明（idb なら空）
 */

/**
 * DB の形。
 * @typedef {{name: string, version: number, store: string, keyPath: string}} DbShape
 */

/** 試験の失敗（想定内の失敗なので、ここの中でだけ投げて Result にする）。 */
class ProbeFailure extends Error {
  /**
   * @param {StoreFailReason} reason
   * @param {string} message
   */
  constructor(reason, message) {
    super(message);
    this.name = 'ProbeFailure';
    this.reason = reason;
  }
}

/**
 * 例外を Result の失敗にする（ProbeFailure はその理由、ほかは kv.calc の分類）。
 * @param {unknown} e
 * @returns {StoreFailure}
 */
function failureOf(e) {
  if (e instanceof ProbeFailure) return { ok: false, reason: e.reason, detail: e.message };
  return failure(e);
}

/** @returns {StoreFailure} */
const noIndexedDb = () => ({ ok: false, reason: 'unavailable', detail: 'IndexedDB が無い' });

/**
 * window の IndexedDB（getter が投げる・無い環境では null）。
 * @param {Window} win
 * @returns {IDBFactory | null}
 */
function factoryOf(win) {
  try {
    return win.indexedDB ?? null;
  } catch {
    // 意図的に無視: 設定で止められた環境は「無い」として縮退する
    return null;
  }
}

/**
 * 要求を始めて、timeoutMs で打ち切る（guidelines §4.6 S3）。打ち切った後に届いた成功の値は onLate で片付ける。
 * @template T
 * @param {number} timeoutMs
 * @param {string} what  打ち切りの説明（'open'・'deleteDatabase'・'databases'）
 * @param {(resolve: (value: T) => void, reject: (e: unknown) => void) => void} start
 * @param {(late: T) => void} [onLate]
 * @returns {Promise<T>}
 */
function withTimeout(timeoutMs, what, start, onLate) {
  return new Promise((resolve, reject) => {
    let isSettled = false;
    const timer = setTimeout(() => {
      isSettled = true;
      reject(new ProbeFailure('timeout', `${what} が ${timeoutMs}ms で返らない`));
    }, timeoutMs);
    /** @param {() => void} settle @returns {boolean} 決めたか（既に決まっていれば false） */
    const once = (settle) => {
      if (isSettled) return false;
      isSettled = true;
      clearTimeout(timer);
      settle();
      return true;
    };
    try {
      start(
        (value) => {
          if (!once(() => resolve(value)) && onLate) onLate(value);
        },
        (e) => once(() => reject(e)),
      );
    } catch (e) {
      once(() => reject(e));
    }
  });
}

/**
 * 失敗したら retries 回だけ試し直す（open の再試行。03 §7.7）。最後の誤りを投げる。
 * @template T
 * @param {number} retries
 * @param {() => Promise<T>} attempt
 * @returns {Promise<T>}
 */
async function retrying(retries, attempt) {
  /** @type {unknown} */
  let last = null;
  for (let i = 0; i <= retries; i++) {
    try {
      return await attempt();
    } catch (e) {
      last = e;
    }
  }
  throw last;
}

/**
 * DB を開く（版の上げで store を作る。timeoutMs で打ち切り、間に合わなかった open が後で成功したら、すぐ閉じる）。
 * @param {IDBFactory} idb
 * @param {DbShape} shape
 * @param {number} timeoutMs
 * @returns {Promise<IDBDatabase>}
 */
function openDb(idb, shape, timeoutMs) {
  return withTimeout(
    timeoutMs,
    'open',
    (resolve, reject) => {
      const req = idb.open(shape.name, shape.version);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(shape.store)) db.createObjectStore(shape.store, { keyPath: shape.keyPath });
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => db.close();
        resolve(db);
      };
      req.onerror = () => reject(req.error ?? new ProbeFailure('unknown', 'open が失敗した'));
      // onblocked: ほかのタブが古い版を開いたまま。タイムアウトに任せる（03 §7.7、guidelines §4.6 S3）
      req.onblocked = () => {};
    },
    (late) => late.close(),
  );
}

/**
 * 有る DB だけを開く（版を付けずに開き、無ければ版の上げを中止して null。DB を作らない）。
 * @param {IDBFactory} idb
 * @param {string} name
 * @param {number} timeoutMs
 * @returns {Promise<IDBDatabase | null>}
 */
function openExisting(idb, name, timeoutMs) {
  return withTimeout(
    timeoutMs,
    'open',
    (resolve, reject) => {
      let isAbsent = false;
      const req = idb.open(name);
      req.onupgradeneeded = () => {
        // 無い DB を開くと版 1 で作られる。作らずに中止する（onerror に AbortError が来る）
        isAbsent = true;
        if (req.transaction) req.transaction.abort();
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => db.close();
        resolve(db);
      };
      req.onerror = (e) => {
        if (!isAbsent) return reject(req.error ?? new ProbeFailure('unknown', 'open が失敗した'));
        e.preventDefault();
        resolve(null);
      };
    },
    (late) => {
      if (late) late.close();
    },
  );
}

/**
 * DB が一覧にあるか（indexedDB.databases()）。一覧を使えない・失敗・時間切れなら null（分からない）。
 * WebKit は、無い DB を版を付けずに開いて中止しても、版 0 の DB を残すので、一覧で分かるときは開かない（AC-T1c-14）。
 * @param {IDBFactory} idb
 * @param {string} name
 * @param {number} timeoutMs
 * @returns {Promise<boolean | null>}
 */
async function isListed(idb, name, timeoutMs) {
  if (typeof idb.databases !== 'function') return null;
  try {
    /** @type {(resolve: (list: IDBDatabaseInfo[]) => void, reject: (e: unknown) => void) => void} */
    const start = (resolve, reject) => {
      idb.databases().then(resolve, reject);
    };
    const list = await withTimeout(timeoutMs, 'databases', start);
    return list.some((d) => d.name === name);
  } catch {
    // 意図的に無視: 一覧が使えなければ、開いて確かめる道に任せる
    return null;
  }
}

/**
 * 1 つのトランザクションの完了を待つ。
 * @param {IDBTransaction} tx
 * @returns {Promise<void>}
 */
function done(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new ProbeFailure('unknown', 'トランザクションが失敗した'));
    tx.onabort = () => reject(tx.error ?? new ProbeFailure('unknown', 'トランザクションが中止された'));
  });
}

/**
 * 要求の結果を待つ。
 * @template T
 * @param {IDBRequest<T>} req
 * @returns {Promise<T>}
 */
function result(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new ProbeFailure('unknown', '要求が失敗した'));
  });
}

/**
 * 記録を 1 つ消す（1 操作 1 トランザクション）。
 * @param {IDBDatabase} db
 * @param {string} store
 * @param {string} id
 * @returns {Promise<void>}
 */
async function deleteRecord(db, store, id) {
  const tx = db.transaction(store, 'readwrite');
  tx.objectStore(store).delete(id);
  await done(tx);
}

/**
 * 試験用の記録を書いて読んで消す（それぞれ 1 操作 1 トランザクション。readwrite を長く持たない。03 §7.7）。
 * put の後は、読みの成否によらず消す。step に、書いたか・消せたかを残す（消せなければ呼ぶ側が開き直して消す）。
 * @param {IDBDatabase} db
 * @param {string} store
 * @param {string} id
 * @param {{isPut: boolean, isDeleted: boolean}} step
 * @returns {Promise<void>}
 */
async function roundTrip(db, store, id, step) {
  const bytes = new Uint8Array([0x72, 0x6c, 0x00, 0xff]).buffer;
  const put = db.transaction(store, 'readwrite');
  put.objectStore(store).put({ id, bytes });
  await done(put);
  step.isPut = true;
  /** @type {unknown} */
  let readError = null;
  let isSame = false;
  try {
    /** @type {{id?: unknown, bytes?: unknown} | undefined} */
    const back = await result(db.transaction(store, 'readonly').objectStore(store).get(id));
    isSame = back !== undefined && back.id === id && back.bytes instanceof ArrayBuffer && back.bytes.byteLength === 4;
  } catch (e) {
    readError = e;
  }
  /** @type {unknown} */
  let deleteError = null;
  try {
    await deleteRecord(db, store, id);
    step.isDeleted = true;
  } catch (e) {
    deleteError = e;
  }
  if (readError !== null) throw readError;
  if (deleteError !== null) throw deleteError;
  if (!isSame) throw new ProbeFailure('unknown', '書いた記録を読み戻せない');
}

/**
 * 試験用の記録を、開き直して消す（put の後に接続が切れたとき）。
 * @param {IDBFactory} idb
 * @param {DbShape & {probeId: string}} shape
 * @param {number} timeoutMs
 * @returns {Promise<{ok: true} | StoreFailure>}
 */
async function removeLeftover(idb, shape, timeoutMs) {
  try {
    const db = await openDb(idb, shape, timeoutMs);
    try {
      await deleteRecord(db, shape.store, shape.probeId);
    } finally {
      db.close();
    }
    return { ok: true };
  } catch (e) {
    return failureOf(e);
  }
}

/**
 * ImageStore のプローブ（idb → ls → mem）。例外にしない。
 * @param {Window} win
 * @param {Kv} kv  ls の書き込みテストに使う（kv がメモリに縮退していれば ls にしない）
 * @param {{now: () => number, timeoutMs?: number, retries?: number}} options
 * @returns {Promise<ImageProbeResult>}
 */
export async function probeImageStore(win, kv, options) {
  const { now, timeoutMs = STORAGE.idbOpenTimeoutMs, retries = STORAGE.idbOpenRetries } = options;
  const started = now();
  const idb = factoryOf(win);
  let attempts = 0;
  /** @type {StoreFailure} */
  let failed = noIndexedDb();
  // 試験用の記録が残っているかもしれない（最後に書いた試行が、同じ接続で消せなかった）
  let isLeftover = false;
  const shape = STORAGE.imageDb;
  for (let i = 0; idb && i <= retries; i++) {
    attempts++;
    const step = { isPut: false, isDeleted: false };
    try {
      const db = await openDb(idb, shape, timeoutMs);
      try {
        await roundTrip(db, shape.store, shape.probeId, step);
      } finally {
        db.close();
      }
      return { kind: 'idb', durationMs: now() - started, attempts, reason: '', detail: '' };
    } catch (e) {
      failed = failureOf(e);
      if (step.isDeleted) isLeftover = false;
      else if (step.isPut) isLeftover = true;
    }
  }
  let detail = failed.detail;
  if (idb && isLeftover) {
    const removed = await removeLeftover(idb, shape, timeoutMs);
    if (!removed.ok) detail = `${detail}／${shape.probeId} を消せない: ${removed.detail}`;
  }
  if (kv.mode === 'ls') {
    const written = kv.probeKey(STORAGE.kvKeys.imageProbe, '{"id":"__probe__"}');
    if (written.ok) return { kind: 'ls', durationMs: now() - started, attempts, reason: failed.reason, detail };
    detail = `${detail}／localStorage: ${written.detail}`;
  } else {
    detail = `${detail}／localStorage はメモリに縮退`;
  }
  return { kind: 'mem', durationMs: now() - started, attempts, reason: failed.reason, detail };
}

/**
 * 保存領域の印の中身（AC-T1c-14）。
 * @typedef {{at: string, where: string, browser: string}} StorageMark
 */

/**
 * 保存領域の印を IndexedDB（DB ringline-mark。製品の ringline には書かない）に書く。open は 2 秒で打ち切り、1 回だけ再試行。
 * @param {Window} win
 * @param {StorageMark} mark
 * @returns {Promise<{ok: true} | StoreFailure>}
 */
export async function writeIdbMark(win, mark) {
  const idb = factoryOf(win);
  if (!idb) return noIndexedDb();
  const shape = STORAGE.markDb;
  try {
    const db = await retrying(STORAGE.idbOpenRetries, () => openDb(idb, shape, STORAGE.idbOpenTimeoutMs));
    try {
      const tx = db.transaction(shape.store, 'readwrite');
      tx.objectStore(shape.store).put({ id: shape.recordId, ...mark });
      await done(tx);
    } finally {
      db.close();
    }
    return { ok: true };
  } catch (e) {
    return failureOf(e);
  }
}

/**
 * 保存領域の印を IndexedDB から読む（読むだけで DB を作らない: 一覧で無いと分かれば開かず、分からなければ版を付けずに
 * 開いて、無ければ版の上げを中止する）。open は 2 秒で打ち切り、1 回だけ再試行。
 * @param {Window} win
 * @returns {Promise<{ok: true, value: StorageMark | null} | StoreFailure>}
 */
export async function readIdbMark(win) {
  const idb = factoryOf(win);
  if (!idb) return noIndexedDb();
  const shape = STORAGE.markDb;
  const timeoutMs = STORAGE.idbOpenTimeoutMs;
  try {
    if ((await isListed(idb, shape.name, timeoutMs)) === false) return { ok: true, value: null };
    const db = await retrying(STORAGE.idbOpenRetries, () => openExisting(idb, shape.name, timeoutMs));
    if (!db) return { ok: true, value: null };
    try {
      if (!db.objectStoreNames.contains(shape.store)) return { ok: true, value: null };
      const tx = db.transaction(shape.store, 'readonly');
      /** @type {(StorageMark & {id?: string}) | undefined} */
      const rec = await result(tx.objectStore(shape.store).get(shape.recordId));
      if (!rec) return { ok: true, value: null };
      return { ok: true, value: { at: String(rec.at), where: String(rec.where), browser: String(rec.browser) } };
    } finally {
      db.close();
    }
  } catch (e) {
    return failureOf(e);
  }
}

/**
 * DB を消す（保存領域の印の ringline-mark と、S-1 の ringline-spike）。2 秒で打ち切る。
 * @param {Window} win
 * @param {string} name
 * @returns {Promise<{ok: true} | StoreFailure>}
 */
export async function deleteDb(win, name) {
  const idb = factoryOf(win);
  if (!idb) return noIndexedDb();
  try {
    await withTimeout(STORAGE.idbOpenTimeoutMs, 'deleteDatabase', (resolve, reject) => {
      const req = idb.deleteDatabase(name);
      req.onsuccess = () => resolve(undefined);
      req.onerror = () => reject(req.error ?? new ProbeFailure('unknown', 'deleteDatabase が失敗した'));
      // onblocked: 開いている接続は onversionchange で閉じるので、そのまま onsuccess を待つ（返らなければ打ち切る）
      req.onblocked = () => {};
    });
    return { ok: true };
  } catch (e) {
    return failureOf(e);
  }
}

/** スパイク S-1 の量（100 枚・1 枚 50,000 バイト＝約 5MB。03 §7.8 の上限の 100 枚・5,000,000 バイト）。 */
const SPIKE_IMAGES = Object.freeze({ count: 100, bytes: 50_000 });

/**
 * スパイク S-1 の結果。
 * @typedef {object} IdbSpikeResult
 * @property {boolean} ok
 * @property {number} written   書けた枚数
 * @property {number} readBack  読み戻して大きさが合った枚数
 * @property {number} totalBytes
 * @property {number} writeMs
 * @property {number} readMs
 * @property {boolean} isDeleted  最後に DB ringline-spike を消せた
 * @property {StoreFailReason | ''} reason  失敗の理由（無ければ空）
 * @property {string} detail
 */

/**
 * スパイク S-1: DB ringline-spike に 100 枚（約 5MB）の ArrayBuffer を書いて読んで、DB ごと消す（製品の DB と印の DB には
 * 触れない。T1_spec §3.4）。
 * @param {Window} win
 * @param {() => number} now
 * @returns {Promise<IdbSpikeResult>}
 */
export async function runIdbSpike(win, now) {
  const idb = factoryOf(win);
  /** @type {IdbSpikeResult} */
  const out = {
    ok: false,
    written: 0,
    readBack: 0,
    totalBytes: 0,
    writeMs: 0,
    readMs: 0,
    isDeleted: false,
    reason: '',
    detail: '',
  };
  if (!idb) return { ...out, ...noIndexedDb(), ok: false };
  const shape = STORAGE.spikeDb;
  try {
    const db = await openDb(idb, shape, STORAGE.idbOpenTimeoutMs);
    try {
      const t0 = now();
      for (let i = 0; i < SPIKE_IMAGES.count; i++) {
        const bytes = new Uint8Array(SPIKE_IMAGES.bytes);
        bytes[0] = i;
        const tx = db.transaction(shape.store, 'readwrite');
        tx.objectStore(shape.store).put({ id: `spike_${i}`, bytes: bytes.buffer });
        await done(tx);
        out.written++;
        out.totalBytes += SPIKE_IMAGES.bytes;
      }
      out.writeMs = now() - t0;
      const t1 = now();
      for (let i = 0; i < SPIKE_IMAGES.count; i++) {
        const tx = db.transaction(shape.store, 'readonly');
        /** @type {{bytes?: unknown} | undefined} */
        const rec = await result(tx.objectStore(shape.store).get(`spike_${i}`));
        if (rec && rec.bytes instanceof ArrayBuffer && rec.bytes.byteLength === SPIKE_IMAGES.bytes) out.readBack++;
      }
      out.readMs = now() - t1;
      out.ok = out.readBack === SPIKE_IMAGES.count;
    } finally {
      db.close();
    }
  } catch (e) {
    const failed = failureOf(e);
    out.reason = failed.reason;
    out.detail = failed.detail;
  }
  const deleted = await deleteDb(win, shape.name);
  out.isDeleted = deleted.ok;
  if (!deleted.ok) {
    out.reason = out.reason || deleted.reason;
    out.detail = `${out.detail} 消せない: ${deleted.detail}`.trim();
  }
  return out;
}
