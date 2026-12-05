// @ts-check
// ゴールデン値を作り直す道具（guidelines §6.4、03 §1.3・§11.2、T1_spec §2.1 の細目）。**作り直すのは意図した変更の
// ときだけ**（F1 の後は特に。変えると全セーブの NPC・試合が変わる）。作り直したら差分を dev_log に書く。
// テストはこの道具を呼ばず、test/fixtures の JSON と、その場で計算した値の一致を見る。
// - 書く先は test/fixtures/ の中だけ。外部とは通信しない。
// - 出力はキーの順を固定し（下の組み立ての順）、改行は LF で末尾に改行を 1 つ付ける（2 回回して同じバイト列になる）。
// - 32bit の値は小文字・0 埋めの 8 桁の 16 進。浮動小数は DataView で float64 をビッグエンディアンの 16 桁の 16 進にする
//   （toString(16) や 10 進の丸めは使わない。T1c の自己診断と E2E〔WebKit〕で同じ値を比べられるように）。
//
// 使い方: node tools/golden.mjs [--rng]
//   引数なしは --rng と同じ（乱数・ハッシュ・数学の関数 → test/fixtures/golden_rng.json）。
//   T2a が --fight（試合の fixture のハッシュ）を TARGETS に足す。

import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checksum32, fmix32, fnv1a32, hash32, hex32 } from '../src/core/hash.js';
import { detExp, detLog, logistic } from '../src/core/math.js';
import { createRng } from '../src/core/rng.js';
import { STREAMS, dailySeed, deriveSeed, seedToCode } from '../src/core/seeds.js';
import { isMainEntry } from './entry.mjs';

/** リポジトリの根（このファイルの 1 つ上）。 */
const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** 書く先（ここの外には書かない）。 */
export const FIXTURES_DIR = path.join(PROJECT_ROOT, 'test', 'fixtures');

/**
 * uint32 を小文字・0 埋めの 8 桁の 16 進にする。
 * @param {number} n
 * @returns {string}
 */
function u32Hex(n) {
  return (n >>> 0).toString(16).padStart(8, '0');
}

/**
 * float64 をビッグエンディアンの 16 桁の 16 進にする（ビット列そのもの）。
 * @param {number} x
 * @returns {string}
 */
export function float64Hex(x) {
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, x);
  return u32Hex(view.getUint32(0)) + u32Hex(view.getUint32(4));
}

/**
 * バイト列を 16 進の文字列にする（JSON に書くため）。
 * @param {Uint8Array} u8
 * @returns {string}
 */
function bytesHex(u8) {
  return [...u8].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * 乱数の列から n 個を引く。
 * @template T
 * @param {number} n
 * @param {() => T} draw
 * @returns {T[]}
 */
function draws(n, draw) {
  return Array.from({ length: n }, () => draw());
}

/** hash32 の組（AC-T1b-02: 0・MAX_SAFE_INTEGER・負の整数・空文字・STREAMS の全種を含む 10 組以上）。 */
const HASH32_ARGS = Object.freeze([
  [1, 'fight', 1],
  [0],
  [Number.MAX_SAFE_INTEGER],
  [-1],
  [-9007199254740991, 'fx', -42],
  [''],
  ['', ''],
  [1, '', 1],
  [' ~'],
  ['daily', '20261205'],
  [4294967295, 'npc', 'c3_npc12'],
  ...Object.values(STREAMS).map((stream) => [20261205, stream, 7]),
]);

/** checksum32 の既知ベクトル（空・ASCII・日本語・サロゲートペア・孤立したサロゲート・制御文字・1 万字）。 */
const CHECKSUM_INPUTS = Object.freeze([
  { input: '', repeat: 1 },
  { input: 'a', repeat: 1 },
  { input: 'ringline 0.1.0', repeat: 1 },
  { input: 'リングライン —拳で描く人生曲線—', repeat: 1 },
  { input: '🥊', repeat: 1 },
  { input: 'a🥊b', repeat: 1 },
  { input: String.fromCharCode(0xd800), repeat: 1 },
  { input: `a${String.fromCharCode(0)}b`, repeat: 1 },
  { input: 'リングライン🥊AB', repeat: 1000 },
]);

/** hashBytes・hex32 の入力（"a"・"foobar" は標準の FNV-1a の公開値と突き合わせる。AC-T1b-03）。 */
const BYTE_INPUTS = Object.freeze([
  new Uint8Array(0),
  Uint8Array.of(0x61),
  Uint8Array.from([...'foobar'].map((c) => c.charCodeAt(0))),
  Uint8Array.of(0x00),
  Uint8Array.of(0xff),
  Uint8Array.from({ length: 256 }, (_, i) => i),
]);

/**
 * detExp・detLog・logistic の入力（境界・0 の近く・1 の近く・非正規化数を含む）。678.952965978533（detExp）と
 * 6.763674423870825e-7・0.00004246908427883794（detLog）は、多項式の次数・級数の項の数を変えるとビットが変わる点
 * （T1b のレビュー AC-02・BREAK-10）。1.4320434861583635（detLog）は、級数の項を 12 から 11 に減らすとビットが変わる点
 * （T1b のレビュー unresolved ④、T1_spec AC-T1b-02 v0.9.11。既存の値を変えずに足した）。
 */
const EXP_INPUTS = Object.freeze([
  -700, -500.25, -100, -10, -1, -0.5, -1e-10, 0, 1e-10, 0.5, 1, 2.5, 10, 100, 345.6789, 678.952965978533, 700,
]);
const LOG_INPUTS = Object.freeze([
  Number.MIN_VALUE,
  2.2250738585072014e-308,
  1e-300,
  1e-10,
  6.763674423870825e-7,
  0.00004246908427883794,
  0.5,
  0.75,
  0.9999999999,
  1,
  1.0000000001,
  Math.SQRT2,
  1.4320434861583635,
  1.5,
  1.75,
  2,
  3,
  6.5,
  Math.E,
  10,
  12345.678,
  1e300,
  Number.MAX_VALUE,
]);
const LOGISTIC_INPUTS = Object.freeze([-1000, -700, -4.2, -1, 0, 1, 4.2, 700, 1000]);

/** fnv1a32 の入力（'b'・'ab' は結果の最上位ビットが 1。`>>> 0` の抜けを見分ける。T1b のレビュー BREAK-10）。 */
const FNV_INPUTS = Object.freeze(['', 'a', 'b', 'ab', 'リング']);

/**
 * @typedef {{fn: 'detExp' | 'detLog' | 'logistic', input: 'uniform' | 'bits', lo?: number, hi?: number, seed: number,
 *   n: number}} DigestRecipe
 */

/**
 * 大量の点のダイジェストの作り方（T1b のレビュー AC-02・DET-01）。固定の点だけでは、多項式の次数や Horner の書き方を
 * 変えて 0.1〜0.2% の点だけビットが変わる違いを見逃す。そこで、n 点の出力の float64（ビッグエンディアン）をつないだ
 * バイト列の hex32 を固定する。入力は createRng(seed) から 03 §3.2 の演算だけで作る（T1c の自己診断と E2E〔WebKit〕で
 * 同じ値を計算できるように。test/unit/math.test.js も同じ作り方を直書きして確かめる）:
 * - uniform: x = lo + (hi − lo)·next()
 * - bits: 上位 32bit を int(0, 0x7fefffff)、下位 32bit を int(0, 0xffffffff) の順に引き、float64 に組み立てる
 *   （正の有限の数の全域。非正規化数を含む）
 * @type {readonly DigestRecipe[]}
 */
const DIGEST_RECIPES = Object.freeze([
  { fn: 'detExp', input: 'uniform', lo: -700, hi: 700, seed: 0xd1e70001, n: 20000 },
  { fn: 'detLog', input: 'uniform', lo: 0.5, hi: 2, seed: 0xd1e70002, n: 20000 },
  { fn: 'detLog', input: 'bits', seed: 0xd1e70003, n: 20000 },
  { fn: 'logistic', input: 'uniform', lo: -40, hi: 40, seed: 0xd1e70004, n: 20000 },
]);

/** ダイジェストで使う関数。 */
const DIGEST_FNS = Object.freeze({ detExp, detLog, logistic });

/**
 * 1 つの作り方のダイジェスト（n 点の出力のビット列の hex32）。
 * @param {DigestRecipe} recipe
 * @returns {string} 小文字・0 埋めの 8 桁の 16 進
 */
export function mathDigest(recipe) {
  const rng = createRng(recipe.seed);
  const f = DIGEST_FNS[recipe.fn];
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
    out.setFloat64(i * 8, f(x));
  }
  return hex32(new Uint8Array(out.buffer));
}

/** seedToCode の例。 */
const SEED_CODE_INPUTS = Object.freeze([0, 1, 31, 32, 12345, 123456789, 0x7fffffff, 0xffffffff]);

/**
 * 乱数・ハッシュ・数学の関数のゴールデン値（AC-T1b-02）。キーの順はここで組み立てる順。
 * @returns {Record<string, unknown>}
 */
export function buildRngGolden() {
  const fightSeed = hash32(1, 'fight', 1);
  return {
    _about:
      'T1b のゴールデン値（03 §3.1・§3.2、T1_spec AC-T1b-02）。node tools/golden.mjs で作り直す（意図した変更のときだけ。' +
      'guidelines §6.4）。32bit の値は小文字・0 埋めの 8 桁の 16 進、浮動小数は float64 のビッグエンディアンの 16 桁の 16 進。' +
      'digest は n 点の出力の float64（ビッグエンディアン）をつないだバイト列の hex32。入力は createRng(seed) から作る' +
      '（uniform は lo + (hi − lo)·next()、bits は上位 32bit を int(0, 0x7fefffff)・下位 32bit を ' +
      'int(0, 0xffffffff) の順に引いた float64）。',
    hash32: HASH32_ARGS.map((args) => ({ args, hex: u32Hex(hash32(...args)) })),
    // 世界シードは uint32 の整数だけ（T1_spec v0.9.12）。2・3 行目は v0.9.11 までの −1・4294967301 を、同じ値の
    // uint32（−1 >>> 0・4294967301 >>> 0）に書き換えたもので、16 進の値は変わらない
    deriveSeed: [
      { worldSeed: 1, stream: 'fight', ids: [1] },
      { worldSeed: 4294967295, stream: 'fx', ids: [1, 30] },
      { worldSeed: 5, stream: 'npc', ids: ['c1_npc3'] },
      { worldSeed: 12345, stream: 'simBot', ids: [7] },
    ].map((c) => ({ ...c, hex: u32Hex(deriveSeed(c.worldSeed, c.stream, ...c.ids)) })),
    dailySeed: ['20261205', '20270101'].map((date) => ({ date, hex: u32Hex(dailySeed(date)) })),
    fnv1a32: FNV_INPUTS.map((input) => ({ input, hex: u32Hex(fnv1a32(input)) })),
    fmix32: [0, 1, 0xe40c292c, 0xffffffff].map((n) => ({ input: u32Hex(n), hex: u32Hex(fmix32(n)) })),
    hashBytes: BYTE_INPUTS.map((u8) => ({ bytes: bytesHex(u8), hex: hex32(u8) })),
    checksum32: CHECKSUM_INPUTS.map((c) => {
      const s = c.input.repeat(c.repeat);
      return { ...c, length: s.length, hex: checksum32(s) };
    }),
    rng: {
      first5: [0, 1, 0xffffffff, fightSeed].map((seed) => {
        const rng = createRng(seed);
        return { seed, values: draws(5, () => float64Hex(rng.next())) };
      }),
      int: [
        { seed: 42, lo: 1, hi: 6, n: 10 },
        { seed: 42, lo: -5, hi: 5, n: 10 },
        { seed: 7, lo: 0, hi: 0, n: 3 },
        { seed: 7, lo: 0, hi: 4294967295, n: 5 },
        { seed: 7, lo: -9007199254740991, hi: -9007199254740991 + 99, n: 5 },
      ].map((c) => {
        const rng = createRng(c.seed);
        return { ...c, values: draws(c.n, () => rng.int(c.lo, c.hi)) };
      }),
      weighted: [
        { seed: 42, weights: [1, 2, 3, 4], n: 10 },
        { seed: 42, weights: [0, 1, 0, 3, 0], n: 10 },
        { seed: 9, weights: [0.5, 0.25, 0.25], n: 10 },
      ].map((c) => {
        const rng = createRng(c.seed);
        return { ...c, values: draws(c.n, () => rng.weighted(c.weights)) };
      }),
    },
    detExp: EXP_INPUTS.map((x) => ({ x, bits: float64Hex(detExp(x)) })),
    detLog: LOG_INPUTS.map((x) => ({ x, bits: float64Hex(detLog(x)) })),
    logistic: LOGISTIC_INPUTS.map((x) => ({ x, bits: float64Hex(logistic(x)) })),
    digest: DIGEST_RECIPES.map((recipe) => ({ ...recipe, hex: mathDigest(recipe) })),
    seedToCode: [...SEED_CODE_INPUTS, fightSeed].map((seed) => ({ seed, code: seedToCode(seed) })),
  };
}

/**
 * 出すもの（--<名前> で選ぶ）。T2a が fight を足す。
 * @type {Readonly<Record<string, {file: string, build: () => Record<string, unknown>}>>}
 */
export const TARGETS = Object.freeze({
  rng: { file: 'golden_rng.json', build: buildRngGolden },
});

/**
 * 引数を読む（引数なしは rng）。
 * @param {readonly string[]} argv
 * @returns {string[]} TARGETS の名前（重なりなし・TARGETS の順）
 * @throws {RangeError} 知らない引数
 */
export function parseGoldenArgs(argv) {
  /** @type {Set<string>} */
  const picked = new Set();
  for (const arg of argv) {
    const name = arg.startsWith('--') ? arg.slice(2) : '';
    if (!Object.hasOwn(TARGETS, name)) {
      const usage = Object.keys(TARGETS).map((k) => `--${k}`).join(' ');
      throw new RangeError(`知らない引数: ${arg}（使い方: node tools/golden.mjs [${usage}]）`);
    }
    picked.add(name);
  }
  return picked.size === 0 ? ['rng'] : Object.keys(TARGETS).filter((k) => picked.has(k));
}

/**
 * JSON の文字列にする（2 スペースの字下げ、LF、末尾に改行 1 つ）。
 * @param {unknown} value
 * @returns {string}
 */
export function serializeGolden(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

/**
 * 選んだものを test/fixtures/ に書く。
 * @param {readonly string[]} names TARGETS の名前
 * @returns {string[]} 書いたファイルの絶対パス
 */
export function writeGolden(names) {
  mkdirSync(FIXTURES_DIR, { recursive: true });
  return names.map((name) => {
    const target = TARGETS[name];
    const file = path.join(FIXTURES_DIR, target.file);
    writeFileSync(file, serializeGolden(target.build()));
    return file;
  });
}

if (isMainEntry(import.meta.url)) {
  try {
    const written = writeGolden(parseGoldenArgs(process.argv.slice(2)));
    for (const file of written) console.log(`書いた: ${path.relative(PROJECT_ROOT, file)}`);
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 2;
  }
}
