// @ts-check
// kv（localStorage の包み）の純粋な部分（guidelines §4.6 S1・S2・S4、T1_spec §3.1・AC-T1c-05、§3.4 の S-2）。
// 保存先は引数で受け取る（ブラウザの localStorage を読まない。純粋な層。LINT-08・tsc の core）。本物の保存先を探して
// 渡すのは platform/kv.js。ここは、エラーの分類・メモリの保存先・プローブ・容量の測り方を、渡された保存先の上で行う。

/**
 * 保存先（localStorage と同じ形の一部）。
 * @typedef {object} KvStore
 * @property {(key: string) => string | null} getItem
 * @property {(key: string, value: string) => void} setItem
 * @property {(key: string) => void} removeItem
 */

/** @typedef {'quota' | 'unavailable' | 'unknown'} KvFailReason */

/**
 * 想定内の失敗の結果（guidelines §5.3 の Result。reason は小文字の英単語の列挙）。
 * @template T
 * @typedef {{ok: true, value: T} | {ok: false, reason: KvFailReason, detail: string}} KvResult
 */

/** 容量不足の name（Safari・Chrome の QuotaExceededError と、Firefox の古い名前）。 */
const QUOTA_NAMES = Object.freeze(['QuotaExceededError', 'NS_ERROR_DOM_QUOTA_REACHED']);
/** 容量不足の code（22 は QUOTA_EXCEEDED_ERR、1014 は Firefox の NS_ERROR_DOM_QUOTA_REACHED。guidelines §4.6 S2）。 */
const QUOTA_CODES = Object.freeze([22, 1014]);
/** 使えない（設定やプライベートモード・サンドボックスで拒まれた）name。code 18 は SECURITY_ERR。 */
const UNAVAILABLE_NAMES = Object.freeze([
  'SecurityError',
  'InvalidAccessError',
  'NotSupportedError',
  'InvalidStateError',
]);
const UNAVAILABLE_CODES = Object.freeze([18]);

/**
 * 保存の例外を分類する（guidelines §4.6 S2）。容量不足の 3 種（name・code 22・code 1014）は 'quota'、使えない環境は
 * 'unavailable'、それ以外（オブジェクトでない値を含む）は 'unknown'。
 * @param {unknown} error
 * @returns {KvFailReason}
 */
export function classifyStorageError(error) {
  if (typeof error !== 'object' || error === null) return 'unknown';
  const { name, code } = /** @type {{name?: unknown, code?: unknown}} */ (error);
  const isQuotaName = typeof name === 'string' && QUOTA_NAMES.includes(name);
  if (isQuotaName || (typeof code === 'number' && QUOTA_CODES.includes(code))) {
    return 'quota';
  }
  if (
    (typeof name === 'string' && UNAVAILABLE_NAMES.includes(name)) ||
    (typeof code === 'number' && UNAVAILABLE_CODES.includes(code))
  ) {
    return 'unavailable';
  }
  return 'unknown';
}

/**
 * 例外を短い説明にする（ログと自己診断の表示用。中身の値は入れない）。
 * @param {unknown} error
 * @returns {string}
 */
export function describeError(error) {
  if (typeof error !== 'object' || error === null) return String(error);
  const { name, code, message } = /** @type {{name?: unknown, code?: unknown, message?: unknown}} */ (error);
  const parts = [typeof name === 'string' ? name : 'Error'];
  if (typeof code === 'number' && code !== 0) parts.push(`code ${code}`);
  if (typeof message === 'string' && message !== '') parts.push(message);
  return parts.join(': ');
}

/**
 * 失敗の Result を作る。
 * @param {unknown} error
 * @returns {{ok: false, reason: KvFailReason, detail: string}}
 */
export function failure(error) {
  return { ok: false, reason: classifyStorageError(error), detail: describeError(error) };
}

/**
 * メモリの保存先（localStorage が使えないときの縮退。guidelines §4.6 S4）。ページを閉じると消える。
 * @returns {KvStore & {keys: () => string[]}}
 */
export function createMemoryStore() {
  /** @type {Map<string, string>} */
  const items = new Map();
  return {
    getItem: (key) => (items.has(key) ? /** @type {string} */ (items.get(key)) : null),
    setItem: (key, value) => {
      items.set(String(key), String(value));
    },
    removeItem: (key) => {
      items.delete(key);
    },
    keys: () => [...items.keys()],
  };
}

/**
 * 保存先が使えるかを確かめる（書く → 読み戻して比べる → 消す。AC-T1c-05）。試験用のキーは、成否によらず最後に消す。
 * @param {KvStore} store
 * @param {string} key 試験用のキー（config/storage.js の kvKeys.probe など）
 * @param {string} value
 * @returns {KvResult<true>}
 */
export function probeStore(store, key, value) {
  try {
    store.setItem(key, value);
    const back = store.getItem(key);
    if (back !== value) return { ok: false, reason: 'unavailable', detail: '書いた値を読み戻せない' };
    return { ok: true, value: true };
  } catch (e) {
    return failure(e);
  } finally {
    try {
      store.removeItem(key);
    } catch {
      // 意図的に無視: 消せない保存先は書けてもいない（上の失敗で縮退する）
    }
  }
}

/**
 * 容量の測り方（スパイク S-2。T1_spec §3.4）。
 * @typedef {object} CapacityPlan
 * @property {string} prefix       書くキーの接頭辞（'ringline.spike.'。消すのは自分が書いたキーだけ）
 * @property {number} startChars   最初の 1 つのキーの長さ（文字）
 * @property {number} minChars     これより短くは刻まない（容量の分解能）
 * @property {number} maxChars     書く合計の上限（メモリの保存先などで止まらないとき）
 */

/**
 * 容量の測りの結果。
 * @typedef {object} CapacityResult
 * @property {number} chars        書けた値の文字数の合計
 * @property {number} keys         書いたキーの数
 * @property {'quota' | 'cap' | 'error'} stoppedBy  容量不足で止まった／上限に達した／ほかの誤り
 * @property {string} lastError    最後の例外の説明（無ければ空）
 * @property {boolean} isCleaned   書いたキーを全部消せた
 */

/**
 * 保存先の実効の容量を測る（S-2）。キーを 1 つずつ足し、容量不足になったら長さを半分にして続け、minChars でも書けなく
 * なったら止める。最後に、書いたキーだけを消す（接頭辞で消さない。file: ではほかの HTML と保存先が共通のため）。
 * @param {KvStore} store
 * @param {CapacityPlan} plan
 * @returns {CapacityResult}
 */
export function measureCapacity(store, plan) {
  /** @type {string[]} */
  const written = [];
  let chars = 0;
  let size = plan.startChars;
  /** @type {CapacityResult['stoppedBy']} */
  let stoppedBy = 'cap';
  let lastError = '';
  /** @type {string[]} */
  let remaining = [];
  try {
    while (chars < plan.maxChars) {
      const length = Math.min(size, plan.maxChars - chars);
      const key = `${plan.prefix}${written.length}`;
      try {
        store.setItem(key, 'x'.repeat(length));
        written.push(key);
        chars += length;
      } catch (e) {
        lastError = describeError(e);
        if (classifyStorageError(e) !== 'quota') {
          stoppedBy = 'error';
          break;
        }
        if (size <= plan.minChars) {
          stoppedBy = 'quota';
          break;
        }
        size = Math.max(plan.minChars, Math.floor(size / 2));
      }
    }
  } finally {
    // 書いたキーだけを消す（成否によらず）。消せなかったものは isCleaned で知らせる
    remaining = written.filter((key) => {
      try {
        store.removeItem(key);
        return false;
      } catch {
        // 意図的に無視: 残ったキーは isCleaned が偽になって表示される
        return true;
      }
    });
  }
  return { chars, keys: written.length, stoppedBy, lastError, isCleaned: remaining.length === 0 };
}
