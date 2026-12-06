// @ts-check
// core/rng.js（mulberry32。03 §3.1。T1_spec AC-T1b-02・05）。ゴールデン値（16 進のビット列）、int・weighted の範囲と
// 境界、不正な引数、分布の χ² 検定（シードは固定）、getState → rngFromState の続き。
// 件数は TEST_TIER で切り替える（quick 10 万回／full 100 万回。guidelines §7.3）。

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GameError, InvariantError } from '../../src/core/errors.js';
import { hash32 } from '../../src/core/hash.js';
import { createRng, rngFromState } from '../../src/core/rng.js';

const GOLDEN = JSON.parse(readFileSync(new URL('../fixtures/golden_rng.json', import.meta.url), 'utf8'));
const IS_FULL = process.env.TEST_TIER === 'full';
/** 範囲・分布を見る回数（T1_spec AC-T1b-05）。 */
const DRAWS = IS_FULL ? 1_000_000 : 100_000;

/** 2^32。 */
const TWO_POW_32 = 4294967296;
/** next() がちょうど 0 になる状態（次の内部状態が 0: 0x92d4860b + 0x6d2b79f5 = 2^32 → 0、t = 0 なので出力も 0）。 */
const STATE_NEXT_ZERO = 0x92d4860b;
/** next() が最大の (2^32 − 1) / 2^32 になる状態（出力の 2^32 通りを全数で探した値）。 */
const STATE_NEXT_MAX = 394144346;
/** next() がちょうど 0.25 になる状態（同じく全数で探した値。ちょうど 0.5 になる状態は無い）。 */
const STATE_NEXT_QUARTER = 951241320;

/**
 * 型の検査をわざと外して、不正な値を渡す（実行時の検査を確かめるため）。
 * @param {unknown} v
 * @returns {never}
 */
const unchecked = (v) => /** @type {never} */ (v);

/**
 * float64 をビッグエンディアンの 16 桁の 16 進にする（ゴールデン値の形。T1_spec §2.1 の細目）。
 * @param {number} x
 * @returns {string}
 */
function float64Hex(x) {
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, x);
  return view.getUint32(0).toString(16).padStart(8, '0') + view.getUint32(4).toString(16).padStart(8, '0');
}

/**
 * 決まった型の誤りか。
 * @param {string} code
 * @returns {(e: unknown) => boolean}
 */
const invariant = (code) => (e) => e instanceof InvariantError && e instanceof GameError && e.code === code;

/**
 * χ² 統計量 Σ (観測 − 期待)² / 期待。
 * @param {readonly number[]} observed
 * @param {readonly number[]} expected
 * @returns {number}
 */
function chiSquare(observed, expected) {
  let sum = 0;
  for (let i = 0; i < observed.length; i++) {
    const d = observed[i] - expected[i];
    sum += (d * d) / expected[i];
  }
  return sum;
}

describe('rng: ゴールデン値（AC-T1b-02。16 進のビット列）', () => {
  test("createRng(s) の最初の 5 値は固定値と一致する（s = 0・1・0xFFFFFFFF・hash32(1,'fight',1)）", () => {
    const cases = /** @type {{seed: number, values: string[]}[]} */ (GOLDEN.rng.first5);
    assert.deepEqual(cases.map((c) => c.seed), [0, 1, 0xffffffff, hash32(1, 'fight', 1)]);
    for (const c of cases) {
      const rng = createRng(c.seed);
      assert.deepEqual(Array.from({ length: 5 }, () => float64Hex(rng.next())), c.values, `seed=${c.seed}`);
    }
  });

  test('int・weighted の固定の出力は、幅 2^32・安全な整数の下端・幅 1・重み 0 の行を含む（節が空でも素通りしない）', () => {
    const ints = /** @type {{lo: number, hi: number, n: number, values: number[]}[]} */ (GOLDEN.rng.int);
    assert.ok(ints.some((c) => c.lo === 0 && c.hi === TWO_POW_32 - 1), '幅 2^32 の行');
    assert.ok(ints.some((c) => c.lo === -Number.MAX_SAFE_INTEGER), '安全な整数の下端の行');
    assert.ok(ints.some((c) => c.lo === c.hi), '幅 1 の行');
    const weighted = /** @type {{weights: number[], n: number, values: number[]}[]} */ (GOLDEN.rng.weighted);
    assert.ok(weighted.length >= 3, 'weighted の行は 3 つ以上');
    assert.ok(weighted.some((c) => c.weights.includes(0)), '重み 0 を含む行');
    for (const c of [...ints, ...weighted]) assert.ok(c.n >= 1 && c.values.length === c.n, JSON.stringify(c));
  });

  test('int・weighted の固定の出力と一致する（幅 2^32・安全な整数の下端・重み 0 を含む）', () => {
    for (const c of GOLDEN.rng.int) {
      const rng = createRng(c.seed);
      assert.deepEqual(Array.from({ length: c.n }, () => rng.int(c.lo, c.hi)), c.values, JSON.stringify(c));
    }
    for (const c of GOLDEN.rng.weighted) {
      const rng = createRng(c.seed);
      assert.deepEqual(Array.from({ length: c.n }, () => rng.weighted(c.weights)), c.values, JSON.stringify(c));
    }
  });

  // createRng(1) の最初の値は 2693262067 / 2^32 ≈ 0.62707（ゴールデン値の 3fe410fd5e600000）。
  // int(1, 6) = 1 + floor(6 × 0.62707) = 1 + 3 = 4、int(0, 9) = floor(10 × 0.62707) = 6
  test('手計算: createRng(1) の最初の値から int(1, 6) は 4、int(0, 9) は 6、幅 2^32 の int はその uint32', () => {
    assert.equal(createRng(1).next(), 2693262067 / TWO_POW_32);
    assert.equal(createRng(1).int(1, 6), 4);
    assert.equal(createRng(1).int(0, 9), 6);
    assert.equal(createRng(1).int(0, TWO_POW_32 - 1), 2693262067);
  });

  test('createRng は uint32 の整数の seed を受け、引く前の状態はその値（0・0xFFFFFFFF の両端。−0 は 0）', () => {
    // 引く前の状態で見る（next() の中の >>> 0 では列が同じになるので。T1b のレビュー BREAK-04）
    assert.equal(createRng(0).getState(), 0);
    assert.equal(createRng(0xffffffff).getState(), 0xffffffff);
    assert.equal(createRng(-0).getState(), 0);
    assert.ok(Object.is(createRng(-0).getState(), 0)); // −0 を状態に残さない
    assert.equal(rngFromState(createRng(0xffffffff).getState()).next(), createRng(0xffffffff).next());
  });

  test('createRng は uint32 の整数でない seed で InvariantError（code rng-seed。−1・2^32・2^32 + 5・NaN・undefined・文字列・小数・Infinity。T1_spec AC-T1b-05 v0.9.12）', () => {
    // 前は >>> 0 で黙って別の種にしていた（−1 → 0xFFFFFFFF、NaN → 0。T1b のレビュー SEC-05・DET-06）
    /** @type {unknown[]} */
    const bad = [-1, TWO_POW_32, TWO_POW_32 + 5, NaN, undefined, '1', '0', 1.5, -0.5, Infinity, -Infinity];
    bad.push(Number.MAX_SAFE_INTEGER, 2 ** 53, -(2 ** 31), null, {}, [1], 1n);
    for (const s of bad) {
      assert.throws(() => createRng(unchecked(s)), invariant('rng-seed'), typeof s === 'number' ? String(s) : typeof s);
    }
  });

  test('createRng の誤りの文に、数でない種の中身を入れない（Symbol・toString が投げる・利用者の文字列）', () => {
    let toStringCalls = 0;
    const counting = { toString: () => String((toStringCalls += 1)) };
    const throwing = {
      toString() {
        throw new Error('toString が呼ばれた');
      },
    };
    for (const v of [Symbol('x'), Object.create(null), counting, throwing]) {
      assert.throws(() => createRng(unchecked(v)), invariant('rng-seed'), typeof v);
    }
    assert.equal(toStringCalls, 0);
    assert.throws(
      () => createRng(unchecked('山田太郎')),
      (e) => invariant('rng-seed')(e) && !(/** @type {Error} */ (e).message.includes('山田')),
    );
  });
});

describe('rng: next() の境界（U1）', () => {
  test('next() がちょうど 0 のとき: int は lo、weighted は先頭の重み 0 を選ばず最初の正の重みの添字', () => {
    assert.equal(rngFromState(STATE_NEXT_ZERO).next(), 0);
    assert.equal(rngFromState(STATE_NEXT_ZERO).int(-3, 3), -3);
    assert.equal(rngFromState(STATE_NEXT_ZERO).weighted([0, 1]), 1);
    assert.equal(rngFromState(STATE_NEXT_ZERO).weighted([0, 0, 5, 0]), 2);
    assert.equal(rngFromState(STATE_NEXT_ZERO).weighted([2, 1]), 0);
  });

  test('next() が最大（1 − 2^−32）のとき: int は hi、幅 2^32 では 2^32 − 1、weighted は最後の正の重みの添字（後ろの重み 0 は選ばない）', () => {
    assert.equal(rngFromState(STATE_NEXT_MAX).next(), (TWO_POW_32 - 1) / TWO_POW_32);
    assert.equal(rngFromState(STATE_NEXT_MAX).int(1, 6), 6);
    assert.equal(rngFromState(STATE_NEXT_MAX).int(0, TWO_POW_32 - 1), TWO_POW_32 - 1);
    assert.equal(rngFromState(STATE_NEXT_MAX).weighted([1, 2, 0]), 1);
    assert.equal(rngFromState(STATE_NEXT_MAX).weighted([1, 0, 0]), 0);
  });

  test('x がちょうど累積の境目のときは次の添字（区間は [前の累積, 累積)。next() = 0.25 で x = 1）', () => {
    assert.equal(rngFromState(STATE_NEXT_QUARTER).next(), 0.25);
    assert.equal(rngFromState(STATE_NEXT_QUARTER).weighted([1, 3]), 1); // x = 0.25 × 4 = 1、累積 1 の区間に入らない
    assert.equal(rngFromState(STATE_NEXT_QUARTER).weighted([1, 1, 1, 1]), 1);
    assert.equal(rngFromState(STATE_NEXT_QUARTER).weighted([1, 0, 0, 3]), 3); // 重み 0 を飛ばして次の正の重み
    assert.equal(rngFromState(STATE_NEXT_QUARTER).int(0, 3), 1); // floor(0.25 × 4) = 1
    assert.equal(rngFromState(STATE_NEXT_QUARTER).int(1, 4), 2);
  });

  test('重みの合計が非正規化数で x が合計に丸められても、最後の正の重みの添字を返す', () => {
    // 合計 2·MIN_VALUE に next() = 1 − 2^−32 を掛けると 2·MIN_VALUE に丸められ、どの累積にも x < 累積 にならない
    assert.equal(rngFromState(STATE_NEXT_MAX).weighted([Number.MIN_VALUE, 0, Number.MIN_VALUE]), 2);
    assert.equal(rngFromState(STATE_NEXT_ZERO).weighted([Number.MIN_VALUE, 0, Number.MIN_VALUE]), 0);
    // 後ろに重み 0 があっても、その添字ではなく最後の正の重みの添字（T1b のレビュー BREAK-07）
    assert.equal(rngFromState(STATE_NEXT_MAX).weighted([Number.MIN_VALUE, Number.MIN_VALUE, 0]), 1);
  });
});

describe('rng: int の範囲と不正な引数（AC-T1b-05）', () => {
  test(`int(lo, hi) は ${DRAWS.toLocaleString('en-US')} 回とも lo 以上 hi 以下の整数（幅 1・2^32・負の範囲を含む）`, () => {
    const ranges = [
      [0, 9],
      [1, 6],
      [-5, 5],
      [7, 7],
      [0, TWO_POW_32 - 1],
      [-(2 ** 31), 2 ** 31 - 1],
      [Number.MAX_SAFE_INTEGER - 3, Number.MAX_SAFE_INTEGER],
    ];
    const rng = createRng(0xc0ffee);
    for (let i = 0; i < DRAWS; i++) {
      const [lo, hi] = ranges[i % ranges.length];
      const v = rng.int(lo, hi);
      if (!(Number.isInteger(v) && v >= lo && v <= hi)) assert.fail(`i=${i} lo=${lo} hi=${hi} → ${v}`);
    }
  });

  test('幅 hi − lo + 1 はちょうど 2^32 なら通り、2^32 + 1 なら InvariantError（リードQA m-10）', () => {
    const rng = createRng(1);
    assert.equal(typeof rng.int(0, TWO_POW_32 - 1), 'number');
    assert.equal(typeof rng.int(-(2 ** 31), 2 ** 31 - 1), 'number');
    assert.throws(() => rng.int(0, TWO_POW_32), invariant('rng-int-range'));
    assert.throws(() => rng.int(-(2 ** 31), 2 ** 31), invariant('rng-int-range'));
  });

  test('lo > hi・小数・NaN・Infinity・安全な整数でない境界は InvariantError（MAX_SAFE_INTEGER は通る）', () => {
    const rng = createRng(1);
    assert.equal(rng.int(Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER), Number.MAX_SAFE_INTEGER);
    const bad = [
      [5, 4],
      [1.5, 3],
      [0, 2.5],
      [NaN, 1],
      [0, NaN],
      [0, Infinity],
      [-Infinity, 0],
      [Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER + 1],
      [-(2 ** 53), -(2 ** 53) + 2],
    ];
    for (const [lo, hi] of bad) assert.throws(() => rng.int(lo, hi), invariant('rng-int-range'), `lo=${lo} hi=${hi}`);
    assert.throws(() => rng.int(unchecked('0'), unchecked('9')), invariant('rng-int-range'));
  });

  test('数でない境界（Symbol・null プロトタイプ・toString が投げる・BigInt・文字列）も InvariantError で、値を文字列に変えない', () => {
    // 誤りの文に値をそのまま埋め込むと、Symbol は TypeError、オブジェクトは toString が走る（T1b のレビュー SEC-06・SPEC-01）
    let toStringCalls = 0;
    const counting = { toString: () => String((toStringCalls += 1)) };
    const throwing = {
      toString() {
        throw new Error('toString が呼ばれた');
      },
    };
    const bad = [Symbol('x'), Object.create(null), throwing, counting, 10n, '山田太郎'];
    const rng = createRng(1);
    for (const v of bad) {
      assert.throws(() => rng.int(unchecked(v), 1), invariant('rng-int-range'), `lo の ${typeof v}`);
      assert.throws(() => rng.int(0, unchecked(v)), invariant('rng-int-range'), `hi の ${typeof v}`);
    }
    assert.equal(toStringCalls, 0);
    assert.equal(rng.getState(), 1); // 投げる前に乱数を引いていない
    assert.throws(
      () => rng.int(unchecked('山田太郎'), 1),
      (e) => e instanceof InvariantError && !e.message.includes('山田') && e.message.includes('string'),
    );
    assert.throws(() => rng.int(5, 4), (e) => e instanceof InvariantError && e.message.includes('lo=5, hi=4'));
  });

  test('不正な引数で投げたときは乱数を引かない（続きの列が、投げなかった列と同じ）', () => {
    const a = createRng(99);
    const b = createRng(99);
    assert.throws(() => a.int(3, 1), invariant('rng-int-range'));
    assert.throws(() => a.weighted([0, 0]), invariant('rng-weights'));
    assert.equal(a.getState(), b.getState());
    assert.equal(a.next(), b.next());
  });
});

describe('rng: weighted（AC-T1b-05）', () => {
  test(`重み 0 の添字は ${DRAWS.toLocaleString('en-US')} 回とも選ばれない`, () => {
    const rng = createRng(31337);
    const weights = [0, 1, 0, 2, 0];
    for (let i = 0; i < DRAWS; i++) {
      const k = rng.weighted(weights);
      if (k !== 1 && k !== 3) assert.fail(`i=${i} → ${k}`);
    }
  });

  test('合計 0・空の配列・負・NaN・Infinity の重み・合計が有限でない重み・配列でない値は InvariantError', () => {
    const rng = createRng(1);
    const bad = [[0], [0, 0, 0], [], [-1, 2], [1, -0.5], [NaN, 1], [Infinity, 1], [1, -Infinity], [1e308, 1e308]];
    for (const w of bad) assert.throws(() => rng.weighted(w), invariant('rng-weights'), JSON.stringify(w));
    for (const w of [unchecked('1234'), unchecked(null), unchecked([1, '2'])]) {
      assert.throws(() => rng.weighted(w), invariant('rng-weights'));
    }
  });

  test('重みが 1 つだけ正なら、いつもその添字', () => {
    const rng = createRng(5);
    for (let i = 0; i < 100; i++) assert.equal(rng.weighted([0, 0, 0.001, 0]), 2);
  });
});

describe('rng: 分布の χ² 検定（AC-T1b-05。有意水準 0.001、シード固定）', () => {
  test(`int(0, 9) の 10 区分（自由度 9）の χ² は 27.877 未満（${DRAWS.toLocaleString('en-US')} 回、seed 0x5eed0001）`, () => {
    const rng = createRng(0x5eed0001);
    const counts = new Array(10).fill(0);
    for (let i = 0; i < DRAWS; i++) counts[rng.int(0, 9)] += 1;
    const chi = chiSquare(counts, new Array(10).fill(DRAWS / 10));
    assert.ok(chi < 27.877, `χ² = ${chi}（counts ${counts.join(',')}）`);
  });

  test(`weighted([1, 2, 3, 4]) の 4 区分（自由度 3）の χ² は 16.266 未満（${DRAWS} 回、seed 0x5eed0002）`, () => {
    const rng = createRng(0x5eed0002);
    const counts = [0, 0, 0, 0];
    for (let i = 0; i < DRAWS; i++) counts[rng.weighted([1, 2, 3, 4])] += 1;
    const chi = chiSquare(counts, [DRAWS * 0.1, DRAWS * 0.2, DRAWS * 0.3, DRAWS * 0.4]);
    assert.ok(chi < 16.266, `χ² = ${chi}（counts ${counts.join(',')}）`);
  });
});

describe('rng: 状態の復元（U3。03 §3.1 の rngFromState）', () => {
  test('getState → rngFromState の後の列は、元の列の続きと一致する（int・weighted を混ぜて 1,000 回）', () => {
    const rng = createRng(hash32(1, 'fight', 1));
    for (let i = 0; i < 37; i++) rng.next();
    const resumed = rngFromState(rng.getState());
    for (let i = 0; i < 1000; i++) {
      assert.equal(resumed.next(), rng.next(), `i=${i}`);
      assert.equal(resumed.int(-100, 100), rng.int(-100, 100), `i=${i}`);
      assert.equal(resumed.weighted([3, 0, 1]), rng.weighted([3, 0, 1]), `i=${i}`);
    }
  });

  test('状態は uint32 の整数で、1 回引くごとに 0x6d2b79f5 を足した値（mod 2^32）になる', () => {
    const rng = createRng(0);
    assert.equal(rng.getState(), 0);
    rng.next();
    assert.equal(rng.getState(), 0x6d2b79f5);
    const top = createRng(0xffffffff);
    top.next();
    assert.equal(top.getState(), 0x6d2b79f4);
    const any = createRng(123456789);
    for (let i = 0; i < 1000; i++) {
      any.next();
      const s = any.getState();
      assert.ok(Number.isInteger(s) && s >= 0 && s <= 0xffffffff, `i=${i} state=${s}`);
    }
  });

  test('rngFromState は uint32 の整数でない状態で InvariantError（壊れた状態を黙って 0 にしない）', () => {
    for (const s of [-1, TWO_POW_32, 1.5, NaN, Infinity]) {
      assert.throws(() => rngFromState(s), invariant('rng-state'), String(s));
    }
    assert.throws(() => rngFromState(unchecked('5')), invariant('rng-state'));
    assert.throws(() => rngFromState(unchecked(undefined)), invariant('rng-state'));
    assert.equal(rngFromState(0xffffffff).getState(), 0xffffffff);
  });
});
