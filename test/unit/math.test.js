// @ts-check
// core/math.js（03 §3.2。T1_spec AC-T1b-02・07）。clamp・lerp の手計算、detExp・detLog のゴールデン値（16 進のビット列）と
// 精度（Math.exp・Math.log との相対誤差 1e−13 以下。テストの中では Math.exp・Math.log を基準に使ってよい）、範囲外。

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GameError, InvariantError } from '../../src/core/errors.js';
import { hex32 } from '../../src/core/hash.js';
import { clamp, detExp, detLog, lerp, logistic } from '../../src/core/math.js';
import { createRng } from '../../src/core/rng.js';

const GOLDEN = JSON.parse(readFileSync(new URL('../fixtures/golden_rng.json', import.meta.url), 'utf8'));
const IS_FULL = process.env.TEST_TIER === 'full';
/** 精度を見る一様な標本の数（範囲ごと）。 */
const SAMPLES = IS_FULL ? 200_000 : 20_000;
/** 許す相対誤差（T1_spec AC-T1b-07）。 */
const MAX_REL_ERROR = 1e-13;

/**
 * 型の検査をわざと外して、不正な値を渡す（実行時の検査を確かめるため）。
 * @param {unknown} v
 * @returns {never}
 */
const unchecked = (v) => /** @type {never} */ (v);

/**
 * float64 をビッグエンディアンの 16 桁の 16 進にする（ゴールデン値の形）。
 * @param {number} x
 * @returns {string}
 */
function float64Hex(x) {
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, x);
  return view.getUint32(0).toString(16).padStart(8, '0') + view.getUint32(4).toString(16).padStart(8, '0');
}

/**
 * 相対誤差が上限以下かを見て、外れたら入力を出して落とす。
 * @param {(x: number) => number} f
 * @param {(x: number) => number} reference
 * @param {number} x
 * @param {string} where
 */
function assertClose(f, reference, x, where) {
  const want = reference(x);
  const got = f(x);
  const err = Math.abs(got - want) / Math.abs(want);
  if (!(err <= MAX_REL_ERROR)) assert.fail(`${where}: x=${x}（${float64Hex(x)}）→ ${got}、基準 ${want}、相対誤差 ${err}`);
}

/**
 * 決まった型の誤りか。
 * @param {string} code
 * @returns {(e: unknown) => boolean}
 */
const invariant = (code) => (e) => e instanceof InvariantError && e instanceof GameError && e.code === code;

/**
 * @typedef {{fn: 'detExp' | 'detLog' | 'logistic', input: 'uniform' | 'bits', lo?: number, hi?: number, seed: number,
 *   n: number}} DigestRecipe
 */

/**
 * 大量の点のダイジェストの作り方（tools/golden.mjs の DIGEST_RECIPES と同じもの）。fixture の作り方・点の数は信じず、
 * ここに直書きして突き合わせる（節を空にしたり点を減らしたりしても気づけるように。T1b のレビュー AC-02・DET-01）。
 * @type {DigestRecipe[]}
 */
const DIGEST_RECIPES = [
  { fn: 'detExp', input: 'uniform', lo: -700, hi: 700, seed: 0xd1e70001, n: 20000 },
  { fn: 'detLog', input: 'uniform', lo: 0.5, hi: 2, seed: 0xd1e70002, n: 20000 },
  { fn: 'detLog', input: 'bits', seed: 0xd1e70003, n: 20000 },
  { fn: 'logistic', input: 'uniform', lo: -40, hi: 40, seed: 0xd1e70004, n: 20000 },
];
const DIGEST_FNS = { detExp, detLog, logistic };

/**
 * n 点の出力の float64（ビッグエンディアン）をつないだバイト列の hex32。入力は createRng(seed) から作る
 * （uniform は lo + (hi − lo)·next()、bits は上位 32bit を int(0, 0x7fefffff)・下位 32bit を int(0, 0xffffffff) の順に
 * 引いた float64）。
 * @param {DigestRecipe} recipe
 * @returns {string}
 */
function digestOf(recipe) {
  const rng = createRng(recipe.seed);
  const words = new DataView(new ArrayBuffer(8));
  const out = new DataView(new ArrayBuffer(recipe.n * 8));
  for (let i = 0; i < recipe.n; i++) {
    let x;
    if (recipe.input === 'bits') {
      words.setUint32(0, rng.int(0, 0x7fefffff));
      words.setUint32(4, rng.int(0, 0xffffffff));
      x = words.getFloat64(0);
    } else {
      const lo = /** @type {number} */ (recipe.lo);
      x = lo + (/** @type {number} */ (recipe.hi) - lo) * rng.next();
    }
    out.setFloat64(i * 8, DIGEST_FNS[recipe.fn](x));
  }
  return hex32(new Uint8Array(out.buffer));
}

describe('math: clamp・lerp（手計算）', () => {
  test('clamp は範囲の中はそのまま、外は端（境界ちょうどは境界）', () => {
    assert.equal(clamp(2, 0, 3), 2);
    assert.equal(clamp(5, 0, 3), 3);
    assert.equal(clamp(-1, 0, 3), 0);
    assert.equal(clamp(0, 0, 3), 0);
    assert.equal(clamp(3, 0, 3), 3);
    assert.equal(clamp(-7.5, -10, -5), -7.5);
  });

  test('clamp は NaN をそのまま NaN で返す（握りつぶさない）', () => {
    assert.ok(Number.isNaN(clamp(NaN, 0, 1)));
  });

  test('lerp は t=0 で a、t=1 で b、t=0.25 で 1/4 の点（10→20 の 12.5）', () => {
    assert.equal(lerp(10, 20, 0), 10);
    assert.equal(lerp(10, 20, 1), 20);
    assert.equal(lerp(10, 20, 0.25), 12.5);
    assert.equal(lerp(-4, 4, 0.5), 0);
    assert.equal(lerp(3, 3, 0.7), 3);
  });

  test('lerp は a + (b − a)·t の形（0.1 → 0.7 の 0.3 は 0.28。a·(1 − t) + b·t の形なら 0.27999999999999997）', () => {
    assert.equal(lerp(0.1, 0.7, 0.3), 0.28);
  });
});

describe('math: ゴールデン値（AC-T1b-02。16 進のビット列）', () => {
  test('detExp・detLog・logistic の出力のビット列は固定値と一致する', () => {
    for (const c of GOLDEN.detExp) assert.equal(float64Hex(detExp(c.x)), c.bits, `detExp(${c.x})`);
    for (const c of GOLDEN.detLog) assert.equal(float64Hex(detLog(c.x)), c.bits, `detLog(${c.x})`);
    for (const c of GOLDEN.logistic) assert.equal(float64Hex(logistic(c.x)), c.bits, `logistic(${c.x})`);
  });

  test('浮動小数のゴールデン値は float64 のビッグエンディアンの小文字 16 桁（手計算: 1.0 は 3ff0000000000000、+0 は 0 が 16 桁）', () => {
    assert.equal(float64Hex(detExp(0)), '3ff0000000000000');
    assert.equal(float64Hex(detLog(1)), '0000000000000000');
    assert.equal(float64Hex(logistic(0)), '3fe0000000000000'); // 0.5
    for (const c of [...GOLDEN.detExp, ...GOLDEN.detLog, ...GOLDEN.logistic]) assert.match(c.bits, /^[0-9a-f]{16}$/);
    for (const c of GOLDEN.rng.first5) for (const v of c.values) assert.match(v, /^[0-9a-f]{16}$/);
  });

  test('ゴールデン値の入力は境界（±700・非正規化数の最小・最大の有限の数・1 の近く）と、ビットが変わりやすい点を含む', () => {
    const expXs = GOLDEN.detExp.map((/** @type {{x: number}} */ c) => c.x);
    const logXs = GOLDEN.detLog.map((/** @type {{x: number}} */ c) => c.x);
    const logisticXs = GOLDEN.logistic.map((/** @type {{x: number}} */ c) => c.x);
    for (const x of [-700, 0, 700, 678.952965978533]) assert.ok(expXs.includes(x), `detExp(${x})`);
    const logMust = [Number.MIN_VALUE, 1, 0.9999999999, 1.0000000001, Math.SQRT2, 1e300, Number.MAX_VALUE];
    // 級数の項の数を変えるとビットが変わる点（1.4320434861583635 は 12 → 11 で変わる。AC-T1b-02 v0.9.11）
    logMust.push(6.763674423870825e-7, 0.00004246908427883794, 1.4320434861583635);
    for (const x of logMust) assert.ok(logXs.includes(x), `detLog(${x})`);
    for (const x of [-1000, -700, 0, 700, 1000]) assert.ok(logisticXs.includes(x), `logistic(${x})`);
  });

  test('大量の点のダイジェスト（detExp・detLog〔0.5〜2 と全域〕・logistic、各 2 万点）は固定値と一致する', () => {
    const cases = /** @type {(DigestRecipe & {hex: string})[]} */ (GOLDEN.digest);
    assert.deepEqual(
      cases.map(({ hex, ...recipe }) => recipe),
      DIGEST_RECIPES,
      'fixture の作り方・点の数がテストと違う',
    );
    for (const c of cases) assert.equal(digestOf(c), c.hex, `${c.fn}（${c.input}、seed ${c.seed}）`);
  });
});

describe('math: detExp（AC-T1b-07）', () => {
  test('detExp(0) と detExp(−0) は 1 ちょうど', () => {
    assert.equal(detExp(0), 1);
    assert.equal(detExp(-0), 1);
  });

  test(`[−700, 700] の一様な ${SAMPLES.toLocaleString('en-US')} 点で Math.exp との相対誤差 1e−13 以下`, () => {
    const rng = createRng(0xe7e7e7e7);
    for (let i = 0; i < SAMPLES; i++) assertClose(detExp, Math.exp, -700 + 1400 * rng.next(), `i=${i}`);
  });

  test('境界の点（±700・0 の近く・ln2/2 の前後・整数・小数の小さな値）で相対誤差 1e−13 以下', () => {
    const half = Math.LN2 / 2;
    const points = [-700, 700, -699.9999999, 699.9999999, 1e-300, -1e-300, 1e-10, -1e-10, 1, -1, 2, -2, 0.5, -0.5];
    points.push(half, -half, half + 1e-12, half - 1e-12, Math.LN2, -Math.LN2, 10 * Math.LN2, -1000 * Math.LN2 + 0.1);
    for (const x of points) assertClose(detExp, Math.exp, x, '境界');
  });

  test('範囲外・NaN・数でない値は InvariantError（700 の次の数・−700 の前の数・Infinity・文字列）', () => {
    const bad = [700.0000000001, -700.0000000001, 1000, -1000, NaN, Infinity, -Infinity];
    bad.push(unchecked('1'), unchecked(null));
    for (const x of bad) assert.throws(() => detExp(x), invariant('math-domain'), String(x));
  });
});

describe('math: detLog（AC-T1b-07）', () => {
  test('detLog(1) は 0 ちょうど（+0）', () => {
    assert.ok(Object.is(detLog(1), 0));
  });

  test(`(0, 1e300] の一様な ${SAMPLES.toLocaleString('en-US')} 点で Math.log との相対誤差 1e−13 以下`, () => {
    const rng = createRng(0x10910910);
    for (let i = 0; i < SAMPLES; i++) {
      const x = 1e300 * (1 - rng.next()); // (0, 1e300]
      assertClose(detLog, Math.log, x, `i=${i}`);
    }
  });

  test(`指数が一様な ${SAMPLES.toLocaleString('en-US')} 点（2^−1074〜1e300。非正規化数を含む）で相対誤差 1e−13 以下`, () => {
    const rng = createRng(0x2e2e2e2e);
    for (let i = 0; i < SAMPLES; i++) {
      const x = Math.min(1e300, 2 ** rng.int(-1074, 996) * (1 + rng.next()));
      assertClose(detLog, Math.log, x, `i=${i}`);
    }
  });

  test(`1 の近く（1 ± 1e−6 の一様な ${SAMPLES.toLocaleString('en-US')} 点）でも相対誤差 1e−13 以下`, () => {
    const rng = createRng(0x01010101);
    for (let i = 0; i < SAMPLES; i++) {
      const x = 1 + (rng.next() - 0.5) * 2e-6;
      if (x !== 1) assertClose(detLog, Math.log, x, `i=${i}`);
    }
  });

  test('境界の点（非正規化数の最小・正規化数の最小とその前後・1 ± 1e−10・1 の隣・√2 の前後・2 の累乗・1e300・最大の有限の数）', () => {
    const points = [Number.MIN_VALUE, 2.2250738585072014e-308, 2.225073858507201e-308, 2.2250738585072024e-308];
    points.push(1 + 1e-10, 1 - 1e-10, 1 + Number.EPSILON, 1 - Number.EPSILON / 2);
    points.push(Math.SQRT2, Math.SQRT2 * (1 + Number.EPSILON));
    points.push(Math.SQRT1_2, 0.5, 2, 1024, 2 ** -1022, Math.E, 10, 1e300, Number.MAX_VALUE);
    for (const x of points) assertClose(detLog, Math.log, x, '境界');
  });

  test('0 以下・NaN・Infinity・数でない値は InvariantError', () => {
    for (const x of [0, -0, -1, -Number.MIN_VALUE, NaN, Infinity, -Infinity, unchecked('2'), unchecked(undefined)]) {
      assert.throws(() => detLog(x), invariant('math-domain'), String(x));
    }
  });
});

describe('math: logistic', () => {
  test('logistic(0) は 0.5 ちょうど、|x| ≥ 700 は ±700 に収めた値（1000 は 1、−1000 は −700 と同じ）', () => {
    assert.equal(logistic(0), 0.5);
    assert.equal(logistic(700), 1);
    assert.equal(logistic(1000), 1);
    assert.equal(logistic(-1000), logistic(-700));
    assert.ok(logistic(-700) > 0);
  });

  test('[−40, 40] で 1 / (1 + Math.exp(−x)) との相対誤差 1e−13 以下で、x と −x の和は 1 に近い', () => {
    const rng = createRng(0x70515715);
    for (let i = 0; i < 2000; i++) {
      const x = -40 + 80 * rng.next();
      assertClose(logistic, (v) => 1 / (1 + Math.exp(-v)), x, `i=${i}`);
      assert.ok(Math.abs(logistic(x) + logistic(-x) - 1) < 1e-15, `x=${x}`);
    }
  });

  test('logistic(NaN) は InvariantError', () => {
    assert.throws(() => logistic(NaN), invariant('math-domain'));
  });

  test('数でない値（null・文字列・真偽値・配列・undefined・オブジェクト・BigInt・Symbol）は黙って数に変えず InvariantError', () => {
    const bad = [null, '5', true, [], undefined, {}, 10n, Symbol('x')];
    for (const v of bad) assert.throws(() => logistic(unchecked(v)), invariant('math-domain'), typeof v);
  });
});
