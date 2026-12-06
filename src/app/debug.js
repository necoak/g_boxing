// @ts-check
// window.__game v1 の T1 の分（guidelines §6.2、03 §11.5、T1_spec §3.7・AC-T1c-01・03・05・06・07・19）と、
// 決定性の計算（自己診断の「決定性」と debug.hashFights が使う。T1b のゴールデン値をこの端末で計算する）。
// 共通の規則: 返す値は JSON にできる素のデータの複製、非同期のものは Promise、debug は ?debug=1 か dev のビルドのときだけ
// 生える、debug 以外は副作用を持たない。ほかの項目は後のタスクが足す（骨格の形の凍結は F4）。
// hashFights は T1 の時点では T1b のゴールデン値の計算を返す（T2a が試合の計算に差し替える）。

import { BUILD_INFO } from '../config/build_info.js';
import { APP_VERSION, ENGINE_VERSION, PHASE, SAVE_SCHEMA } from '../config/version.js';
import { checksum32, hash32, hex32 } from '../core/hash.js';
import { detExp, detLog, logistic } from '../core/math.js';
import { createRng } from '../core/rng.js';
import { isStoredNameValid, normalizeName } from '../core/text.js';
import { SELFTEST_GOLDEN } from '../data/selftestGolden.js';

/** __game の版（互換の無い変更をしたら上げて QA に知らせる。guidelines §6.2 ②）。 */
export const API_VERSION = 1;

/**
 * 版の情報（__game.version。自己診断の「版」）。
 * @returns {{app: string, engine: string, schema: number, phase: number, build: string}}
 */
export function versionInfo() {
  return { app: APP_VERSION, engine: ENGINE_VERSION, schema: SAVE_SCHEMA, phase: PHASE, build: BUILD_INFO.buildTime };
}

/**
 * uint32 を小文字・0 埋めの 8 桁の 16 進にする（tools/golden.mjs と同じ形）。
 * @param {number} n
 * @returns {string}
 */
function u32Hex(n) {
  return (n >>> 0).toString(16).padStart(8, '0');
}

/**
 * float64 をビッグエンディアンの 16 桁の 16 進にする（ビット列そのもの。tools/golden.mjs の float64Hex と同じ）。
 * @param {number} x
 * @returns {string}
 */
function float64Hex(x) {
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, x);
  return u32Hex(view.getUint32(0)) + u32Hex(view.getUint32(4));
}

/** @typedef {import('../data/selftestGolden.js').DigestGolden} DigestGolden */

/** ダイジェストの関数（golden_rng.json の fn の名前）。 */
const DIGEST_FUNCTIONS = Object.freeze({ detExp, detLog, logistic });

/**
 * 大量の点のダイジェスト（tools/golden.mjs の mathDigest と同じ作り方。AC-T1c-19 ③）。
 * @param {Omit<DigestGolden, 'hex'>} recipe
 * @returns {string}
 */
export function mathDigest(recipe) {
  const rng = createRng(recipe.seed);
  const f = DIGEST_FUNCTIONS[recipe.fn];
  const words = new DataView(new ArrayBuffer(8));
  const out = new DataView(new ArrayBuffer(recipe.n * 8));
  const lo = recipe.lo ?? 0;
  const hi = recipe.hi ?? 0;
  for (let i = 0; i < recipe.n; i++) {
    let x;
    if (recipe.input === 'bits') {
      words.setUint32(0, rng.int(0, 0x7fefffff));
      words.setUint32(4, rng.int(0, 0xffffffff));
      x = words.getFloat64(0);
    } else {
      x = lo + (hi - lo) * rng.next();
    }
    out.setFloat64(i * 8, f(x));
  }
  return hex32(new Uint8Array(out.buffer));
}

/**
 * 文字列を UTF-16 のコード単位の配列にする（孤立したサロゲートを崩さずに画面と E2E に渡すため）。
 * @param {string} s
 * @returns {number[]}
 */
export function toUnits(s) {
  return Array.from({ length: s.length }, (_, i) => s.charCodeAt(i));
}

/**
 * コード単位の配列から文字列を作る。
 * @param {readonly number[]} units
 * @returns {string}
 */
function fromUnits(units) {
  return String.fromCharCode(...units);
}

/**
 * 名前の正規化をこの端末で計算する（AC-T1c-19 ①②）。sweep は from〜to の全部（E2E の 1,024 通り）か、代表の点だけ。
 * @param {{isFullSweep: boolean}} options
 * @returns {{fixed: {id: string, output: number[] | boolean}[], sweep: {unit: number, output: number[]}[]}}
 */
export function computeNames({ isFullSweep }) {
  const { fixed, sweep, points } = SELFTEST_GOLDEN.names;
  const units = isFullSweep
    ? Array.from({ length: sweep.to - sweep.from + 1 }, (_, i) => sweep.from + i)
    : points.map((p) => p.unit);
  return {
    fixed: fixed.map((row) => ({
      id: row.id,
      output:
        row.fn === 'normalizeName'
          ? toUnits(normalizeName(fromUnits(row.input)))
          : isStoredNameValid(fromUnits(row.input)),
    })),
    sweep: units.map((unit) => ({
      unit,
      output: toUnits(normalizeName(fromUnits([...sweep.prefix, unit, ...sweep.suffix]))),
    })),
  };
}

/**
 * 決定性の計算の結果（debug.hashFights の T1 の形）。
 * @typedef {object} DeterminismResult
 * @property {'golden-t1'} kind  T2a が試合のハッシュに差し替えるまでの印
 * @property {number | null} R   受け取った R（T1 では使わない。T2a が試合のラウンド数に使う）
 * @property {{seed: number, values: string[]}[]} rng  createRng(seed).next() の最初の 5 つ
 * @property {(Omit<DigestGolden, 'hex'> & {hex: string})[]} digest
 * @property {{args: (string | number)[], hex: string}[]} hash32
 * @property {{input: string, repeat: number, hex: string}[]} checksum32
 * @property {ReturnType<typeof computeNames>} names
 */

/**
 * T1b のゴールデン値をこの端末で計算する（自己診断と hashFights）。
 * @param {{seeds: readonly number[], R?: unknown, isFullSweep: boolean}} options
 * @returns {DeterminismResult}
 */
export function computeDeterminism({ seeds, R, isFullSweep }) {
  return {
    kind: 'golden-t1',
    R: typeof R === 'number' ? R : null,
    rng: seeds.map((seed) => {
      const rng = createRng(seed);
      return { seed, values: Array.from({ length: 5 }, () => float64Hex(rng.next())) };
    }),
    digest: SELFTEST_GOLDEN.digest.map(({ hex: _expected, ...recipe }) => ({ ...recipe, hex: mathDigest(recipe) })),
    hash32: SELFTEST_GOLDEN.hash32.map((row) => ({ args: [...row.args], hex: u32Hex(hash32(...row.args)) })),
    checksum32: SELFTEST_GOLDEN.checksum32.map((row) => ({
      input: row.input,
      repeat: row.repeat,
      hex: checksum32(row.input.repeat(row.repeat)),
    })),
    names: computeNames({ isFullSweep }),
  };
}

/**
 * __game を作る材料（boot が渡す）。
 * @typedef {object} GameApiParts
 * @property {boolean} isDebug  ?debug=1 か dev のビルド
 * @property {Promise<void>} ready
 * @property {() => string} scene
 * @property {() => import('./errors.js').ErrorEntry[]} errors
 * @property {(override?: unknown) => Record<string, unknown>} env  判定の複製（override があれば重ねて付け直す）
 * @property {() => {kv: string, images: string}} storageMode
 * @property {() => Promise<unknown>} estimate  navigator.storage.estimate() の Result（無ければ reason 'unavailable'）
 * @property {() => {bootMs: number | null, readyMarkMs: number | null}} perf
 */

/**
 * window.__game（v1 の T1 の分）を作る。
 * @param {GameApiParts} parts
 * @returns {object}
 */
export function createGameApi(parts) {
  const api = {
    apiVersion: API_VERSION,
    get version() {
      return versionInfo();
    },
    ready: parts.ready,
    scene: () => parts.scene(),
    errors: () => parts.errors(),
  };
  if (parts.isDebug) Object.defineProperty(api, 'debug', { value: createDebug(parts), enumerable: true });
  return Object.freeze(api);
}

/**
 * __game.debug（T1 の分: hashFights・env・storage.mode・storage.estimate・perf）。
 * @param {GameApiParts} parts
 */
function createDebug(parts) {
  return Object.freeze({
    /**
     * T1 の時点では T1b のゴールデン値の計算（seeds の乱数の最初の 5 つ・digest・hash32・checksum32・名前の正規化の
     * 1,024 通り）を返す（AC-T1c-07・19）。T2a が試合の計算に差し替える。
     * @param {{seeds?: unknown, R?: unknown}} [options]
     * @returns {Promise<DeterminismResult>}
     */
    hashFights: async (options = {}) => {
      const seeds = Array.isArray(options.seeds) ? options.seeds : SELFTEST_GOLDEN.rngFirst5.map((r) => r.seed);
      return computeDeterminism({ seeds, R: options.R, isFullSweep: true });
    },
    env: (/** @type {unknown} */ override) => parts.env(override),
    storage: Object.freeze({
      mode: () => parts.storageMode(),
      estimate: () => parts.estimate(),
    }),
    perf: () => parts.perf(),
  });
}
