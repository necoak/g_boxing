// @ts-check
// 乱数（mulberry32。03 §3.1。凍結点 F1）。core の関数は Rng を引数で受け取り、Math.random を使わない（03 §13 規約 3、
// guidelines §6.1）。引く順と回数はエンジンの仕様の一部なので、不正な引数は乱数を引く前に投げる（列をずらさない）。
// 定義を変えると全セーブの試合が変わるので、ゴールデン値（test/fixtures/golden_rng.json）で固定している。

import { InvariantError } from './errors.js';

/** @typedef {import('./types.js').Rng} Rng */

/** mulberry32 の状態の増分。 */
const STATE_STEP = 0x6d2b79f5;
/** 2^32（next() の値は k / 2^32、k は 0〜2^32−1 の整数）。int の幅の上限も同じ（next() は 2^32 通りしか返さない）。 */
const UINT32_RANGE = 4294967296;
/** uint32 の最大値。 */
const UINT32_MAX = 0xffffffff;

/**
 * 乱数の列を作る。seed は uint32 の整数（0〜0xFFFFFFFF）だけを受ける（03 §3.1 の引数の検査、T1_spec v0.9.12。
 * rngFromState と同じ範囲）。−1・2^32 以上・NaN・undefined・文字列・小数を `>>> 0` で黙って別の種にしない
 * （T1b のレビュー SEC-05・DET-06。呼ぶ側の誤りなので InvariantError。guidelines v1.7 の追補 §5.6）。
 * `>>> 0` は 03 の定義のまま残すが、検査の後では値を変えない。
 * @param {number} seed uint32 の種（deriveSeed の値など）
 * @returns {Rng}
 * @throws {InvariantError} code 'rng-seed'（uint32 の整数でない）
 */
export function createRng(seed) {
  if (!Number.isInteger(seed) || seed < 0 || seed > UINT32_MAX) {
    throw new InvariantError('rng-seed', '乱数の種が uint32 の整数でない');
  }
  let a = seed >>> 0;
  const next = () => {
    a = (a + STATE_STEP) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / UINT32_RANGE;
  };
  return {
    next,
    int: (lo, hi) => {
      checkIntRange(lo, hi);
      return lo + Math.floor(next() * (hi - lo + 1));
    },
    weighted: (w) => {
      const { total, last } = checkWeights(w);
      return pickWeighted(w, next() * total, last);
    },
    getState: () => a,
  };
}

/**
 * 状態から乱数の列を作り直す（再開用。MatchState.rngState から。03 §3.1）。`getState()` の値を渡すと、その続きが出る。
 * @param {number} state uint32（getState() の値）
 * @returns {Rng}
 * @throws {InvariantError} code 'rng-state'（uint32 の整数でない。壊れた状態を黙って 0 などにしない）
 */
export function rngFromState(state) {
  if (!Number.isInteger(state) || state < 0 || state > UINT32_MAX) {
    throw new InvariantError('rng-state', '乱数の状態が uint32 の整数でない');
  }
  return createRng(state);
}

/**
 * int(lo, hi) の範囲の検査（T1_spec §2.1 の細目、リードQA m-10）。境界は安全な整数、lo ≤ hi、幅 hi−lo+1 は 2^32 以下。
 * 幅がちょうど 2^32 なら floor(next()·2^32) は next() の 2^32 通りの値を 1 対 1 で写すので、一様のまま。
 * @param {number} lo
 * @param {number} hi
 * @throws {InvariantError} code 'rng-int-range'
 */
function checkIntRange(lo, hi) {
  if (!Number.isSafeInteger(lo) || !Number.isSafeInteger(hi) || lo > hi || hi - lo + 1 > UINT32_RANGE) {
    throw new InvariantError('rng-int-range', `int の範囲が正しくない（lo=${describeBound(lo)}, hi=${describeBound(hi)}）`);
  }
}

/**
 * 誤りの文に書く境界の表し方。数のときだけ値を書き、ほかは型の名前だけにする（値を文字列に変えない: Symbol は
 * TypeError になり、オブジェクトは toString が走る。利用者の文字列も記録に残さない。hash.js の keyOf と同じ考え）。
 * @param {unknown} v
 * @returns {string}
 */
function describeBound(v) {
  return typeof v === 'number' ? String(v) : typeof v;
}

/**
 * weighted(w) の重みの検査。空でない配列で、どの重みも有限の 0 以上の数、合計は有限で 0 より大きい（合計 0 は投げる。03 §3.1）。
 * @param {readonly number[]} w
 * @returns {{total: number, last: number}} 合計（先頭から順に足した値）と、最後の正の重みの添字
 * @throws {InvariantError} code 'rng-weights'
 */
function checkWeights(w) {
  if (!Array.isArray(w) || w.length === 0) throw new InvariantError('rng-weights', '重みが空の配列か、配列でない');
  let total = 0;
  let last = -1;
  for (let i = 0; i < w.length; i++) {
    const v = w[i];
    if (!Number.isFinite(v) || v < 0) throw new InvariantError('rng-weights', `${i} 番目の重みが有限の 0 以上の数でない`);
    total += v;
    if (v > 0) last = i;
  }
  if (total === 0 || !Number.isFinite(total)) throw new InvariantError('rng-weights', '重みの合計が 0 か、有限でない');
  return { total, last };
}

/**
 * 先頭から累積して x < 累積 になる最初の添字（03 §3.1）。重み 0 は飛ばされる: その添字では累積が増えないので、
 * x（≥ 0、かつ手前の累積以上）が x < 累積 を満たすことは無い（x = 0 でも先頭の重み 0 を選ばない）。
 * last の手前で決まらなければ last（x は合計未満なので、最後の正の重みの区間に入る。合計が非正規化数で
 * x が合計に丸められたときも last にする）。
 * @param {readonly number[]} w 検査済みの重み
 * @param {number} x next()·合計
 * @param {number} last 最後の正の重みの添字
 * @returns {number}
 */
function pickWeighted(w, x, last) {
  let acc = 0;
  for (let i = 0; i < last; i++) {
    acc += w[i];
    if (x < acc) return i;
  }
  return last;
}
