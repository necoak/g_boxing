// @ts-check
// 決定的な数学の関数（03 §3.2）。Math.exp・Math.log などの超越関数は仕様上「実装依存の近似」で、V8 と
// JavaScriptCore で最下位ビットが違いうる（QR-025）。そこで exp・log は、IEEE 754 で結果が一つに決まる演算
// （+ − × ÷・Math.round・ビットの組み立て）だけで書く: 範囲を縮めてから多項式、ln2 は上位・下位に分ける、
// 2^k は指数のビットを直接組み立てる。精度は Math.exp・Math.log との相対誤差 1e−13 以下（T1_spec AC-T1b-07）。
// 正規分布の近似は、使う場所（T2a）で乱数を引く順に書く（ここには置かない。T1_spec §2.1）。

import { InvariantError } from './errors.js';

/** ln2 の上位（下位 21bit が 0 なので、k·LN2_HI は |k| < 2^21 で丸めなしに計算できる。fdlibm と同じ値）。 */
const LN2_HI = 6.93147180369123816490e-1;
/** ln2 の下位（ln2 − LN2_HI）。 */
const LN2_LO = 1.90821492927058770002e-10;
/** 1 / ln2。 */
const INV_LN2 = 1.4426950408889634;
/** detExp の引数の範囲（±700。e^±700 と 2^k が正規化数に収まる。T1_spec AC-T1b-07）。 */
const EXP_LIMIT = 700;
/** e^r（|r| ≤ ln2/2）の Taylor の多項式の次数（剰余 r^15/15! ≈ 1e−19 で倍精度の丸めより十分小さい）。 */
const EXP_DEGREE = 14;
/** log の級数 2·(s + s^3/3 + …)（|s| ≤ 0.1716）の項の数（剰余 s^27/27 ≈ 1e−22）。 */
const LOG_TERMS = 12;
/** float64 の指数のかさ上げ。 */
const EXPONENT_BIAS = 1023;
/** float64 の上位 32bit のうち、仮数の部分のビット数。 */
const HIGH_MANTISSA_BITS = 20;
/** 上位 32bit の仮数の部分のマスク。 */
const HIGH_MANTISSA_MASK = 0x000fffff;
/** 1.0 の上位 32bit（指数が 0）。 */
const ONE_HIGH_WORD = 0x3ff00000;
/** 最小の正規化数（これより小さい正の数は非正規化数）。 */
const MIN_NORMAL = 2.2250738585072014e-308;
/** 非正規化数を正規化数に上げる倍率 2^54 と、その指数。 */
const SUBNORMAL_SCALE = 18014398509481984;
const SUBNORMAL_SCALE_BITS = 54;
/** float64 のバイト数。 */
const FLOAT64_BYTES = 8;

/**
 * x を [lo, hi] に収める（NaN はそのまま NaN）。
 * @param {number} x
 * @param {number} lo
 * @param {number} hi
 * @returns {number}
 */
export function clamp(x, lo, hi) {
  return Math.min(Math.max(x, lo), hi);
}

/**
 * 線形補間 a + (b − a)·t。
 * @param {number} a
 * @param {number} b
 * @param {number} t 0 で a、1 で b
 * @returns {number}
 */
export function lerp(a, b, t) {
  return a + (b - a) * t;
}

/**
 * 決定的な e^x（x は [−700, 700]）。x = k·ln2 + r（|r| ≤ ln2/2）に分け、e^r を多項式で、2^k を指数のビットで作る。
 * @param {number} x
 * @returns {number}
 * @throws {InvariantError} code 'math-domain'（数でない・NaN・範囲の外）
 */
export function detExp(x) {
  if (typeof x !== 'number' || !(x >= -EXP_LIMIT && x <= EXP_LIMIT)) {
    throw new InvariantError('math-domain', `detExp の引数が [−${EXP_LIMIT}, ${EXP_LIMIT}] の数でない`);
  }
  const k = Math.round(x * INV_LN2);
  const r = x - k * LN2_HI - k * LN2_LO;
  // Horner の形: e^r = 1 + r(1 + r/2(1 + r/3(…)))
  let p = 1;
  for (let n = EXP_DEGREE; n >= 1; n--) p = 1 + (r * p) / n;
  return p * powerOfTwo(k);
}

/**
 * 決定的な自然対数 ln x（x は有限の正の数。非正規化数も受ける）。x = m·2^e（√2/2 < m ≤ √2）に分け、
 * ln m = 2·atanh(s)（s = (m−1)/(m+1)）を級数で、e·ln2 を上位・下位に分けて足す。ln 1 は 0 ちょうど。
 * @param {number} x
 * @returns {number}
 * @throws {InvariantError} code 'math-domain'（数でない・NaN・0 以下・Infinity）
 */
export function detLog(x) {
  if (typeof x !== 'number' || !(x > 0 && x < Infinity)) {
    throw new InvariantError('math-domain', 'detLog の引数が有限の正の数でない');
  }
  const isSubnormal = x < MIN_NORMAL;
  const view = new DataView(new ArrayBuffer(FLOAT64_BYTES));
  view.setFloat64(0, isSubnormal ? x * SUBNORMAL_SCALE : x);
  const high = view.getUint32(0);
  let e = (high >>> HIGH_MANTISSA_BITS) - EXPONENT_BIAS - (isSubnormal ? SUBNORMAL_SCALE_BITS : 0);
  view.setUint32(0, (high & HIGH_MANTISSA_MASK) | ONE_HIGH_WORD);
  let m = view.getFloat64(0); // [1, 2)
  if (m > Math.SQRT2) {
    m /= 2;
    e += 1;
  }
  const f = m - 1; // 丸めなし（Sterbenz）
  const s = f / (2 + f);
  const z = s * s;
  // Horner の形: 1 + z/3 + z^2/5 + … + z^(LOG_TERMS)/(2·LOG_TERMS+1)
  let p = 1 / (2 * LOG_TERMS + 1);
  for (let n = LOG_TERMS - 1; n >= 0; n--) p = p * z + 1 / (2 * n + 1);
  return e * LN2_HI + (2 * s * p + e * LN2_LO);
}

/**
 * ロジスティック関数 1 / (1 + e^−x)。|x| > 700 は ±700 に収めてから計算する（e^−700 は 1 に対して丸めで消えるので
 * x ≥ 700 は 1、x ≤ −700 は e^−700 ≈ 9.86e−305 になる。確率として使う範囲では差が無い）。
 * 数でない値（null・文字列・真偽値・BigInt など）は、黙って数に変えずに投げる（detExp・detLog と同じ扱い）。
 * @param {number} x
 * @returns {number} (0, 1]
 * @throws {InvariantError} code 'math-domain'（数でない・NaN）
 */
export function logistic(x) {
  if (typeof x !== 'number' || Number.isNaN(x)) throw new InvariantError('math-domain', 'logistic の引数が数でない');
  return 1 / (1 + detExp(-clamp(x, -EXP_LIMIT, EXP_LIMIT)));
}

/**
 * 2^k を指数のビットで組み立てる（k は −1022〜1023。detExp の範囲では −1010〜1010 で正規化数）。
 * @param {number} k 整数
 * @returns {number}
 */
function powerOfTwo(k) {
  const view = new DataView(new ArrayBuffer(FLOAT64_BYTES));
  view.setUint32(0, (k + EXPONENT_BIAS) << HIGH_MANTISSA_BITS);
  return view.getFloat64(0);
}
