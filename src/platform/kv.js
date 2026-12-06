// @ts-check
// kv（localStorage の包み。guidelines §4.6 S1・S2・S4、03 §5.1 手順 3、T1_spec §3.1・AC-T1c-05）。
// 起動のときにプローブ（ringline.probe を書く → 読む → 消す）し、使えなければメモリに縮退する。読み書きはすべて
// try/catch で包み、Result（{ok:true, value}／{ok:false, reason, detail}）で返す（例外にしない。guidelines §5.6）。
// localStorage を直接触るのは、このファイルと platform/images/* だけ（S1）。分類などの純粋な部分は kv.calc.js。

import { STORAGE } from '../config/storage.js';
import { createMemoryStore, failure, measureCapacity, probeStore } from './kv.calc.js';

/** @typedef {import('./kv.calc.js').KvStore} KvStore */
/** @typedef {import('./kv.calc.js').KvFailReason} KvFailReason */
/** @typedef {import('./kv.calc.js').CapacityResult} CapacityResult */
/**
 * @template T
 * @typedef {import('./kv.calc.js').KvResult<T>} KvResult
 */

/**
 * スパイク S-2 の測り方（T1_spec §3.4。最初は 100 万文字ずつ、1,000 文字まで刻む。上限 1,200 万文字は、どの
 * ブラウザの localStorage の上限〔約 500 万文字〕より十分に大きく、メモリを使いすぎない値）。
 */
const SPIKE_CAPACITY_PLAN = Object.freeze({
  prefix: STORAGE.kvKeys.spikePrefix,
  startChars: 1_000_000,
  minChars: 1_000,
  maxChars: 12_000_000,
});

/**
 * kv（localStorage か、縮退したメモリ）。
 * @typedef {object} Kv
 * @property {'ls' | 'mem'} mode
 * @property {{ok: true} | {ok: false, reason: KvFailReason, detail: string}} probe  起動のプローブの結果
 * @property {(key: string) => KvResult<string | null>} get
 * @property {(key: string, value: string) => KvResult<true>} set
 * @property {(key: string) => KvResult<true>} remove
 * @property {(key: string, value: string) => KvResult<true>} probeKey  書く → 読む → 消す（ImageStore の ls の書き込みテスト）
 * @property {() => CapacityResult | null} measureSpikeCapacity  S-2（mem のときは測らずに null）
 */

/**
 * 本物の localStorage を取り出す（getter が SecurityError を投げる環境がある。guidelines §4.6 S1）。
 * @param {Window} win
 * @returns {KvResult<KvStore>}
 */
function localStoreOf(win) {
  try {
    const store = win.localStorage;
    if (!store) return { ok: false, reason: 'unavailable', detail: 'localStorage が無い' };
    return { ok: true, value: store };
  } catch (e) {
    return failure(e);
  }
}

/**
 * 保存先の上の Result の操作。
 * @param {KvStore} store
 */
function operationsOn(store) {
  return {
    /** @param {string} key @returns {KvResult<string | null>} */
    get(key) {
      try {
        return { ok: true, value: store.getItem(key) };
      } catch (e) {
        return failure(e);
      }
    },
    /** @param {string} key @param {string} value @returns {KvResult<true>} */
    set(key, value) {
      try {
        store.setItem(key, value);
        return { ok: true, value: true };
      } catch (e) {
        return failure(e);
      }
    },
    /** @param {string} key @returns {KvResult<true>} */
    remove(key) {
      try {
        store.removeItem(key);
        return { ok: true, value: true };
      } catch (e) {
        return failure(e);
      }
    },
    /** @param {string} key @param {string} value @returns {KvResult<true>} */
    probeKey: (key, value) => probeStore(store, key, value),
  };
}

/**
 * kv を開く（プローブして、使えなければメモリに縮退）。
 * @param {Window} win
 * @returns {Kv}
 */
export function openKv(win) {
  const local = localStoreOf(win);
  const probe = local.ok ? probeStore(local.value, STORAGE.kvKeys.probe, '1') : local;
  if (local.ok && probe.ok) {
    const store = local.value;
    return {
      mode: 'ls',
      probe: { ok: true },
      ...operationsOn(store),
      measureSpikeCapacity: () => measureCapacity(store, SPIKE_CAPACITY_PLAN),
    };
  }
  const reason = /** @type {{ok: false, reason: KvFailReason, detail: string}} */ (probe);
  return {
    mode: 'mem',
    probe: { ok: false, reason: reason.reason, detail: reason.detail },
    ...operationsOn(createMemoryStore()),
    measureSpikeCapacity: () => null,
  };
}

/**
 * navigator.storage（StorageManager）の結果。無い環境（http・古い版）は reason 'unavailable'（guidelines §2.3・§4.6 S6）。
 * reason は小文字の英単語の列挙、文は detail（guidelines §5.3）。
 * @template T
 * @typedef {{ok: true, value: T} | {ok: false, reason: KvFailReason, detail: string}} StorageManagerResult
 */

/**
 * navigator.storage を取り出す。
 * @param {Window} win
 * @returns {StorageManager | null}
 */
function storageManagerOf(win) {
  try {
    return win.navigator && win.navigator.storage ? win.navigator.storage : null;
  } catch {
    // 意図的に無視: 触ると投げる環境は「無い」として扱う
    return null;
  }
}

/**
 * StorageManager の呼び出しを Result にする（無ければ unavailable、例外と reject は kv.calc の分類）。
 * @template T
 * @param {Window} win
 * @param {'estimate' | 'persisted' | 'persist'} name
 * @param {(m: StorageManager) => Promise<T>} call
 * @returns {Promise<StorageManagerResult<T>>}
 */
async function callStorageManager(win, name, call) {
  const manager = storageManagerOf(win);
  if (!manager || typeof manager[name] !== 'function') {
    return { ok: false, reason: 'unavailable', detail: `navigator.storage.${name} が無い` };
  }
  try {
    return { ok: true, value: await call(manager) };
  } catch (e) {
    return failure(e);
  }
}

/**
 * navigator.storage.estimate()（端末診断に出すだけで、判定には使わない。guidelines §4.6 S6）。
 * @param {Window} win
 * @returns {Promise<StorageManagerResult<{usage: number | null, quota: number | null}>>}
 */
export function estimateStorage(win) {
  return callStorageManager(win, 'estimate', async (m) => {
    const e = await m.estimate();
    return { usage: typeof e.usage === 'number' ? e.usage : null, quota: typeof e.quota === 'number' ? e.quota : null };
  });
}

/**
 * navigator.storage.persisted()（読むだけ）。
 * @param {Window} win
 * @returns {Promise<StorageManagerResult<boolean>>}
 */
export function storagePersisted(win) {
  return callStorageManager(win, 'persisted', (m) => m.persisted());
}

/**
 * navigator.storage.persist()（自己診断の「persist() を試す」ボタンを押したときだけ呼ぶ。起動では呼ばない。
 * guidelines §4.7 T2）。
 * @param {Window} win
 * @returns {Promise<StorageManagerResult<boolean>>}
 */
export function requestStoragePersist(win) {
  return callStorageManager(win, 'persist', (m) => m.persist());
}
