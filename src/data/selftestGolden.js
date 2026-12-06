// @ts-check
// 自己診断（?selftest=1）と __game.debug.hashFights の「決定性」の期待値（T1_spec §3.1・§3.4・AC-T1c-07・19、
// guidelines §6.3・§6.4）。正は test/fixtures/golden_rng.json（node tools/golden.mjs が作る）で、ここはその写し。
// src から JSON を束ねると LINT-07 の誤りになるので、.js の定数に置く（T1_spec v0.9.9）。同じ項目が JSON と一致する
// ことは test/unit/selftestGolden.test.js が確かめる（ゴールデン値を作り直したら、ここも直す）。
// 名前の正規化の固定の例（AC-T1c-19 ①②）は、孤立したサロゲートを文字列のまま持たず、UTF-16 のコード単位の配列で持つ
// （画面と E2E の受け渡しで値を崩さないため）。期待値は Node（V8）で core/text.js を通した結果と同じ。
// data の層なので import をしない（guidelines §5.2。data から import してよいのは config だけ）。

/**
 * 大量の点のダイジェストの作り方と期待値（golden_rng.json の digest。tools/golden.mjs の mathDigest と同じ作り方）。
 * uniform は x = lo + (hi − lo)·next()、bits は上位 32bit を int(0, 0x7fefffff)・下位 32bit を int(0, 0xffffffff) の順に
 * 引いた float64。n 点の出力の float64（ビッグエンディアン）をつないだバイト列の hex32。
 * @typedef {object} DigestGolden
 * @property {'detExp' | 'detLog' | 'logistic'} fn
 * @property {'uniform' | 'bits'} input
 * @property {number} [lo]
 * @property {number} [hi]
 * @property {number} seed
 * @property {number} n
 * @property {string} hex  小文字・0 埋めの 8 桁の 16 進
 */

/**
 * 名前の正規化の固定の例（AC-T1c-19 ①）。input・expected はコード単位の配列（expected が真偽値なら isStoredNameValid）。
 * @typedef {object} NameFixedGolden
 * @property {string} id
 * @property {'normalizeName' | 'isStoredNameValid'} fn
 * @property {readonly number[]} input
 * @property {readonly number[] | boolean} expected
 */

/** 期待値の一式。 */
export const SELFTEST_GOLDEN = Object.freeze({
  /** @type {readonly DigestGolden[]} AC-T1c-19 ③ の 4 つ（ed230909・b5f05b1f・29186315・0e3babde）。 */
  digest: Object.freeze([
    Object.freeze({ fn: 'detExp', input: 'uniform', lo: -700, hi: 700, seed: 3521576961, n: 20000, hex: 'ed230909' }),
    Object.freeze({ fn: 'detLog', input: 'uniform', lo: 0.5, hi: 2, seed: 3521576962, n: 20000, hex: 'b5f05b1f' }),
    Object.freeze({ fn: 'detLog', input: 'bits', seed: 3521576963, n: 20000, hex: '29186315' }),
    Object.freeze({ fn: 'logistic', input: 'uniform', lo: -40, hi: 40, seed: 3521576964, n: 20000, hex: '0e3babde' }),
  ]),
  /** hash32 の組（golden_rng.json の hash32 から、整数の端・負の数・文字列の ID を含む 3 つ）。 */
  hash32: Object.freeze([
    Object.freeze({ args: Object.freeze([1, 'fight', 1]), hex: '68035f28' }),
    Object.freeze({ args: Object.freeze([-9007199254740991, 'fx', -42]), hex: '021200d5' }),
    Object.freeze({ args: Object.freeze([4294967295, 'npc', 'c3_npc12']), hex: '29af9a3e' }),
  ]),
  /** checksum32（UTF-16 のコード単位。日本語とサロゲートペア）。 */
  checksum32: Object.freeze([
    Object.freeze({ input: 'リングライン —拳で描く人生曲線—', repeat: 1, hex: 'de25b199' }),
    Object.freeze({ input: '🥊', repeat: 1, hex: '3e9b5b35' }),
  ]),
  /** createRng(seed).next() の最初の 5 つ（float64 のビッグエンディアンの 16 桁の 16 進）。 */
  rngFirst5: Object.freeze([
    Object.freeze({
      seed: 1,
      values: Object.freeze([
        '3fe410fd5e600000',
        '3f66693920000000',
        '3fe0e0d89d600000',
        '3fef64c4ffa00000',
        '3feefcf3a5600000',
      ]),
    }),
  ]),
  /** 名前の正規化（AC-T1c-19 ①②。JavaScriptCore の u フラグの正規表現の誤りの形。guidelines §4.3 D3）。 */
  names: Object.freeze({
    /** @type {readonly NameFixedGolden[]} ① の 2 つ。 */
    fixed: Object.freeze([
      Object.freeze({
        id: 'a-d800-feff-b',
        fn: 'normalizeName',
        input: Object.freeze([0x61, 0xd800, 0xfeff, 0x62]),
        expected: Object.freeze([0x61, 0x62]),
      }),
      Object.freeze({ id: 'a-feff', fn: 'isStoredNameValid', input: Object.freeze([0x61, 0xfeff]), expected: false }),
    ]),
    /** ② の入力の形: prefix ＋ 1 単位（from〜to）＋ suffix。E2E は 1,024 通りの全部、自己診断は points だけを見る。 */
    sweep: Object.freeze({
      prefix: Object.freeze([0x61, 0xd800]),
      suffix: Object.freeze([0x62]),
      from: 0xfc00,
      to: 0xffff,
    }),
    /** ② の代表の点（先頭・U+FEFF〔BOM〕・末尾。T1_spec v0.9.14 の追い）と、normalizeName の出力のコード単位。 */
    points: Object.freeze([
      Object.freeze({ unit: 0xfc00, expected: Object.freeze([0x61, 0xfc00, 0x62]) }),
      Object.freeze({ unit: 0xfeff, expected: Object.freeze([0x61, 0x62]) }),
      Object.freeze({ unit: 0xffff, expected: Object.freeze([0x61, 0xffff, 0x62]) }),
    ]),
  }),
});
