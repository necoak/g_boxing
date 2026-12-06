// @ts-check
// platform/kv.calc.js（guidelines §4.6 S1・S2・S4、T1_spec AC-T1c-05、§3.4 の S-2）。保存先は手で作った偽物を渡す
// （ブラウザの localStorage は E2E）。例外の形は、Safari・Chrome・Firefox が投げる DOMException の name・code を写したもの。

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyStorageError,
  createMemoryStore,
  describeError,
  failure,
  measureCapacity,
  probeStore,
} from '../../src/platform/kv.calc.js';

/**
 * name と code を持つ例外（DOMException の代わり）。
 * @param {string} name
 * @param {number} code
 * @param {string} [message]
 */
function domError(name, code, message = '') {
  return Object.assign(new Error(message), { name, code });
}

describe('kv.calc: classifyStorageError（guidelines §4.6 S2 の 3 種）', () => {
  /** @type {[string, unknown, string][]} */
  const table = [
    ['Safari・Chrome の QuotaExceededError（code 22）', domError('QuotaExceededError', 22), 'quota'],
    ['name だけ QuotaExceededError（code 0）', domError('QuotaExceededError', 0), 'quota'],
    ['code 22 だけ（name が違う古い形）', domError('Error', 22), 'quota'],
    ['Firefox の NS_ERROR_DOM_QUOTA_REACHED（code 1014）', domError('NS_ERROR_DOM_QUOTA_REACHED', 1014), 'quota'],
    ['name だけ NS_ERROR_DOM_QUOTA_REACHED（code 0）', domError('NS_ERROR_DOM_QUOTA_REACHED', 0), 'quota'],
    ['code 1014 だけ', domError('Error', 1014), 'quota'],
    ['SecurityError（code 18。設定で拒まれた）', domError('SecurityError', 18), 'unavailable'],
    ['name だけ SecurityError（code 0）', domError('SecurityError', 0), 'unavailable'],
    ['code 18 だけ', domError('Error', 18), 'unavailable'],
    ['InvalidStateError（code 11）', domError('InvalidStateError', 11), 'unavailable'],
    ['NotSupportedError（code 9）', domError('NotSupportedError', 9), 'unavailable'],
    ['InvalidAccessError（code 15）', domError('InvalidAccessError', 15), 'unavailable'],
    ['ふつうの TypeError', new TypeError('x'), 'unknown'],
    ['code が文字列の 22', { name: 'Error', code: '22' }, 'unknown'],
    ['null', null, 'unknown'],
    ['undefined', undefined, 'unknown'],
    ['文字列', 'QuotaExceededError', 'unknown'],
    ['数', 22, 'unknown'],
  ];
  for (const [name, error, expected] of table) {
    test(`${name} → ${expected}`, () => {
      assert.equal(classifyStorageError(error), expected);
    });
  }
});

describe('kv.calc: describeError と failure', () => {
  test('name・code・message をつなぐ（code 0 と空の message は書かない）', () => {
    assert.equal(describeError(domError('QuotaExceededError', 22, 'full')), 'QuotaExceededError: code 22: full');
    assert.equal(describeError(domError('SecurityError', 0)), 'SecurityError');
    assert.equal(describeError({ message: 'm' }), 'Error: m');
  });

  test('オブジェクトでない値は文字列にする', () => {
    assert.equal(describeError('boom'), 'boom');
    assert.equal(describeError(null), 'null');
    assert.equal(describeError(undefined), 'undefined');
  });

  test('failure は ok:false と分類と説明の Result', () => {
    assert.deepEqual(failure(domError('QuotaExceededError', 22)), {
      ok: false,
      reason: 'quota',
      detail: 'QuotaExceededError: code 22',
    });
  });
});

describe('kv.calc: createMemoryStore（縮退の保存先。S4）', () => {
  test('書いた値を読め、消すと null、無いキーは null', () => {
    const store = createMemoryStore();
    assert.equal(store.getItem('ringline.a'), null);
    store.setItem('ringline.a', 'v1');
    assert.equal(store.getItem('ringline.a'), 'v1');
    store.setItem('ringline.a', 'v2');
    assert.equal(store.getItem('ringline.a'), 'v2');
    store.removeItem('ringline.a');
    assert.equal(store.getItem('ringline.a'), null);
    store.removeItem('ringline.none');
    assert.deepEqual(store.keys(), []);
  });

  test('値は文字列にして持つ（localStorage と同じ）', () => {
    const store = createMemoryStore();
    store.setItem('k', /** @type {any} 数を渡す */ (12));
    assert.equal(store.getItem('k'), '12');
  });

  test('作るたびに別の保存先（状態を共有しない）', () => {
    const a = createMemoryStore();
    const b = createMemoryStore();
    a.setItem('k', 'v');
    assert.equal(b.getItem('k'), null);
  });

  test("'__proto__' のキーも、ほかのキーと同じに扱う", () => {
    const store = createMemoryStore();
    store.setItem('__proto__', 'x');
    assert.equal(store.getItem('__proto__'), 'x');
    assert.deepEqual(store.keys(), ['__proto__']);
  });
});

/**
 * 呼び出しを記録する保存先。fail に当たった操作は例外を投げる。
 * @param {{set?: unknown, get?: unknown, remove?: unknown, readBack?: string | null}} fail
 */
function recordingStore(fail = {}) {
  const inner = createMemoryStore();
  /** @type {string[]} */
  const calls = [];
  return {
    calls,
    inner,
    /** @param {string} key */
    getItem(key) {
      calls.push(`get ${key}`);
      if (fail.get) throw fail.get;
      if (fail.readBack !== undefined) return fail.readBack;
      return inner.getItem(key);
    },
    /** @param {string} key @param {string} value */
    setItem(key, value) {
      calls.push(`set ${key}`);
      if (fail.set) throw fail.set;
      inner.setItem(key, value);
    },
    /** @param {string} key */
    removeItem(key) {
      calls.push(`remove ${key}`);
      if (fail.remove) throw fail.remove;
      inner.removeItem(key);
    },
  };
}

describe('kv.calc: probeStore（AC-T1c-05）', () => {
  test('書く → 読む → 消すの順で、成功なら ok:true、試験用のキーは残らない', () => {
    const store = recordingStore();
    assert.deepEqual(probeStore(store, 'ringline.probe', '1'), { ok: true, value: true });
    assert.deepEqual(store.calls, ['set ringline.probe', 'get ringline.probe', 'remove ringline.probe']);
    assert.deepEqual(store.inner.keys(), []);
  });

  test('setItem が SecurityError を投げる → unavailable、例外は外へ出さず、消すのは試す', () => {
    const store = recordingStore({ set: domError('SecurityError', 18) });
    assert.deepEqual(probeStore(store, 'ringline.probe', '1'), {
      ok: false,
      reason: 'unavailable',
      detail: 'SecurityError: code 18',
    });
    assert.deepEqual(store.calls, ['set ringline.probe', 'remove ringline.probe']);
  });

  test('setItem が容量不足（Safari の古いプライベートモードの形）→ quota', () => {
    const result = probeStore(recordingStore({ set: domError('QuotaExceededError', 22) }), 'ringline.probe', '1');
    assert.equal(result.ok, false);
    assert.equal(!result.ok && result.reason, 'quota');
  });

  test('読み戻した値が違う → unavailable（書けたふりの保存先）', () => {
    const store = recordingStore({ readBack: null });
    assert.deepEqual(probeStore(store, 'ringline.probe', '1'), {
      ok: false,
      reason: 'unavailable',
      detail: '書いた値を読み戻せない',
    });
    assert.deepEqual(store.inner.keys(), []);
  });

  test('読み戻した値が null でなく別の文字列 → unavailable（比べるのは値そのもの）', () => {
    const store = recordingStore({ readBack: '2' });
    assert.deepEqual(probeStore(store, 'ringline.probe', '1'), {
      ok: false,
      reason: 'unavailable',
      detail: '書いた値を読み戻せない',
    });
  });

  test('getItem が投げる → 分類した失敗', () => {
    const result = probeStore(recordingStore({ get: new TypeError('x') }), 'ringline.probe', '1');
    assert.deepEqual(result, { ok: false, reason: 'unknown', detail: 'TypeError: x' });
  });

  test('removeItem が投げても、結果は書けたかどうかで決まる（例外は外へ出さない）', () => {
    const result = probeStore(recordingStore({ remove: domError('SecurityError', 18) }), 'ringline.probe', '1');
    assert.deepEqual(result, { ok: true, value: true });
  });
});

/** cappedStore の setItem の回数の上限（測りが止まらない誤りを、テストの失敗で知らせる。node:test の timeout は
 * 同期の無限ループを止められないため。BREAK-10）。 */
const MAX_SETS = 1000;

/**
 * 容量 capacity 文字までだけ書ける保存先（それを超える setItem は QuotaExceededError）。試した長さを順に記録する。
 * @param {number} capacity
 * @param {{errorAt?: number, failRemove?: string}} [opt] errorAt 回目の setItem はほかの誤り、failRemove のキーは消せない
 */
function cappedStore(capacity, opt = {}) {
  /** @type {Map<string, string>} */
  const items = new Map();
  /** @type {number[]} */
  const tried = [];
  let sets = 0;
  const used = () => [...items.values()].reduce((sum, v) => sum + v.length, 0);
  return {
    items,
    tried,
    /** @param {string} key */
    getItem: (key) => items.get(key) ?? null,
    /** @param {string} key @param {string} value */
    setItem(key, value) {
      sets += 1;
      if (sets > MAX_SETS) throw new RangeError(`setItem が ${MAX_SETS} 回を超えた（測りが止まらない）`);
      tried.push(value.length);
      if (opt.errorAt === sets) throw domError('SecurityError', 18);
      if (used() + value.length > capacity) throw domError('QuotaExceededError', 22);
      items.set(key, value);
    },
    /** @param {string} key */
    removeItem(key) {
      if (key === opt.failRemove) throw domError('SecurityError', 18);
      items.delete(key);
    },
  };
}

describe('kv.calc: measureCapacity（S-2。T1_spec §3.4）', () => {
  const plan = { prefix: 'ringline.spike.', startChars: 100, minChars: 10, maxChars: 10_000 };

  test('容量 250 文字: 100・100 を書き、3 つ目の 100 であふれ、50 を書き、50・25・12・10 であふれて止まる', () => {
    // 手で追う: 100（計 100）→ 100（計 200）→ 100 は 300 > 250 であふれ → 半分の 50 は 250 ≤ 250 で書ける（計 250）
    // → 50 は 300 であふれ → 25 は 275 であふれ → 12 であふれ → 10（minChars）であふれ → size ≤ minChars で止まる
    const store = cappedStore(250);
    const result = measureCapacity(store, plan);
    assert.deepEqual(result, {
      chars: 250,
      keys: 3,
      stoppedBy: 'quota',
      lastError: 'QuotaExceededError: code 22',
      isCleaned: true,
    });
    assert.equal(store.items.size, 0);
    // 試した長さの列（半分は切り捨て、minChars で下げ止まる）
    assert.deepEqual(store.tried, [100, 100, 100, 50, 50, 25, 12, 10]);
  });

  test('容量 0 の保存先: 100・50・25・12・10 と刻んで、minChars で止まる（止まりの比較は size <= minChars）', () => {
    const store = cappedStore(0);
    measureCapacity(store, plan);
    assert.deepEqual(store.tried, [100, 50, 25, 12, 10]);
  });

  test('ほかのキーは消さない（自分が書いた ringline.spike.0〜 だけを消す）', () => {
    const store = cappedStore(1000);
    store.items.set('ringline.mark', '{"at":"x"}');
    store.items.set('ringline.spike.other', 'y');
    measureCapacity(store, plan);
    assert.deepEqual([...store.items.keys()], ['ringline.mark', 'ringline.spike.other']);
  });

  test('上限 maxChars に達したら cap で止まる（メモリの保存先）', () => {
    const store = createMemoryStore();
    const result = measureCapacity(store, { prefix: 'ringline.spike.', startChars: 400, minChars: 10, maxChars: 1000 });
    // 400・400・200（残りの 200 だけ書く）で 1000
    assert.deepEqual(result, { chars: 1000, keys: 3, stoppedBy: 'cap', lastError: '', isCleaned: true });
    assert.deepEqual(store.keys(), []);
  });

  test('容量不足でない誤りは error で止まり、書いた分は消す', () => {
    const store = cappedStore(10_000, { errorAt: 2 });
    const result = measureCapacity(store, plan);
    assert.deepEqual(result, {
      chars: 100,
      keys: 1,
      stoppedBy: 'error',
      lastError: 'SecurityError: code 18',
      isCleaned: true,
    });
    assert.equal(store.items.size, 0);
  });

  test('消せなかったキーがあれば isCleaned は false（ほかのキーは消す）', () => {
    const store = cappedStore(250, { failRemove: 'ringline.spike.1' });
    const result = measureCapacity(store, plan);
    assert.equal(result.isCleaned, false);
    assert.deepEqual([...store.items.keys()], ['ringline.spike.1']);
  });

  test('最初の 1 文字も書けない保存先は chars 0・keys 0・quota', () => {
    const result = measureCapacity(cappedStore(0), plan);
    assert.deepEqual(result, {
      chars: 0,
      keys: 0,
      stoppedBy: 'quota',
      lastError: 'QuotaExceededError: code 22',
      isCleaned: true,
    });
  });
});
