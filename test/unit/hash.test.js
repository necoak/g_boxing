// @ts-check
// core/hash.js（03 §3.1。T1_spec AC-T1b-02〜04）。外の基準（標準の FNV-1a 32bit と murmur3 の公開値）との突き合わせ、
// ゴールデン値（test/fixtures/golden_rng.json。作り直さずに一致を見る）、hash32 の異常系、checksum32 が投げないこと。

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GameError, InvalidDataError, InvariantError } from '../../src/core/errors.js';
import { checksum32, fmix32, fnv1a32, hash32, hashBytes, hex32 } from '../../src/core/hash.js';
import { createRng } from '../../src/core/rng.js';

const GOLDEN = JSON.parse(readFileSync(new URL('../fixtures/golden_rng.json', import.meta.url), 'utf8'));
const IS_FULL = process.env.TEST_TIER === 'full';

/**
 * 型の検査をわざと外して、不正な値を渡す（実行時の検査を確かめるため）。
 * @param {unknown} v
 * @returns {never}
 */
const unchecked = (v) => /** @type {never} */ (v);

/**
 * ASCII の文字列をバイト列にする。
 * @param {string} s
 * @returns {Uint8Array}
 */
const ascii = (s) => Uint8Array.from([...s].map((c) => c.charCodeAt(0)));

/**
 * 16 進の文字列をバイト列にする。
 * @param {string} hex
 * @returns {Uint8Array}
 */
const fromHex = (hex) => Uint8Array.from(hex.match(/../g) ?? [], (b) => Number.parseInt(b, 16));

/**
 * 決まった型の誤りか（InvariantError で code が一致し、GameError の派生。InvalidDataError ではない。T1b の core は
 * InvalidDataError を投げない: guidelines v1.7 の追補 §5.6、T1_spec AC-T1b-04 v0.9.12）。
 * @param {string} code
 * @returns {(e: unknown) => boolean}
 */
const invariant = (code) => (e) =>
  e instanceof InvariantError && e instanceof GameError && !(e instanceof InvalidDataError) && e.code === code;

describe('hash: 外の基準との突き合わせ（AC-T1b-03）', () => {
  test('hashBytes の FNV-1a の部分は標準の FNV-1a 32bit の公開値と一致する（"" 0x811c9dc5・"a" 0xe40c292c・"foobar" 0xbf9cf968）', () => {
    assert.equal(hashBytes(new Uint8Array(0)), fmix32(0x811c9dc5));
    assert.equal(hashBytes(ascii('a')), fmix32(0xe40c292c));
    assert.equal(hashBytes(ascii('foobar')), fmix32(0xbf9cf968));
  });

  // 空の入力の murmur3_32 は fmix32(seed) なので、公開のテストベクトル（seed 0 → 0、1 → 0x514e28b7、0xffffffff → 0x81f16f39）
  test('fmix32 は murmur3 の最終混合の公開値と一致する（空の入力の murmur3_32 の seed 0・1・0xffffffff）', () => {
    assert.equal(fmix32(0), 0);
    assert.equal(fmix32(1), 0x514e28b7);
    assert.equal(fmix32(0xffffffff), 0x81f16f39);
  });

  test('fnv1a32 の空文字は FNV の offset basis 0x811c9dc5、初期値を渡すと空文字ではその値（uint32 にして）を返す', () => {
    assert.equal(fnv1a32(''), 0x811c9dc5);
    assert.equal(fnv1a32('', 0x12345678), 0x12345678);
    assert.equal(fnv1a32('', -1), 0xffffffff);
  });

  test('fnv1a32 は UTF-16LE のバイト列の標準 FNV-1a 32bit（BigInt で書いた別の実装）と一致し、uint32 を返す', () => {
    // fmix32 を通すと符号の違い（>>> 0 の抜け）が消えるので、fmix32 の前の値を直接比べる（T1b のレビュー BREAK-10）
    /** @param {Uint8Array} bytes */
    const reference = (bytes) => {
      let h = 0x811c9dc5n;
      for (const b of bytes) h = ((h ^ BigInt(b)) * 0x01000193n) % 0x100000000n;
      return Number(h);
    };
    const inputs = ['', 'a', 'b', 'ab', 'リングライン', '🥊', `x${String.fromCharCode(0xdc00)}y`];
    const rng = createRng(0xf1a32);
    for (let i = 0; i < 200; i++) {
      inputs.push(String.fromCharCode(...Array.from({ length: rng.int(1, 12) }, () => rng.int(0, 0xffff))));
    }
    let topBitSet = 0;
    for (const s of inputs) {
      const h = fnv1a32(s);
      assert.equal(h, reference(Buffer.from(s, 'utf16le')), JSON.stringify(s));
      if (h >= 0x80000000) topBitSet += 1;
    }
    assert.ok(topBitSet > 0, '最上位ビットが 1 の結果を含む');
    assert.equal(fnv1a32('b'), 0x9d2c3f7f);
    assert.equal(fnv1a32('ab'), 0x81977b96);
  });

  test('fnv1a32 は UTF-16 の 1 単位を「下位 8bit → 上位 8bit」の 2 バイトで入れる（UTF-16LE のバイト列の hashBytes と一致）', () => {
    for (const s of ['a', 'リングライン', '🥊', `x${String.fromCharCode(0xdc00)}y`, '']) {
      assert.equal(hashBytes(Buffer.from(s, 'utf16le')), fmix32(fnv1a32(s)), JSON.stringify(s));
    }
  });

  test('checksum32 は UTF-16LE のバイト列の hex32 と同じ（日本語・絵文字・孤立したサロゲート・NUL を含む）', () => {
    const lone = String.fromCharCode(0xd800);
    const inputs = ['', 'ringline', 'リングライン —拳で描く人生曲線—', '🥊', lone, `a${String.fromCharCode(0)}b`];
    for (const s of inputs) assert.equal(checksum32(s), hex32(Buffer.from(s, 'utf16le')), JSON.stringify(s));
  });
});

describe('hash: ゴールデン値（AC-T1b-02。test/fixtures/golden_rng.json）', () => {
  test('hash32 は 10 組以上（0・MAX_SAFE_INTEGER・負の整数・空文字・STREAMS の全種を含む）で固定値と一致する', () => {
    const cases = /** @type {{args: (string | number)[], hex: string}[]} */ (GOLDEN.hash32);
    assert.ok(cases.length >= 10);
    const flat = cases.flatMap((c) => c.args);
    for (const must of [0, Number.MAX_SAFE_INTEGER, -1, '']) {
      assert.ok(flat.includes(must), `ゴールデン値に ${String(must)} が無い`);
    }
    for (const c of cases) assert.equal(hash32(...c.args).toString(16).padStart(8, '0'), c.hex, JSON.stringify(c.args));
  });

  test("hash32(1, 'fight', 1) は 0x68035f28", () => {
    assert.equal(hash32(1, 'fight', 1), 0x68035f28);
    assert.equal(GOLDEN.hash32[0].hex, '68035f28');
  });

  test('fnv1a32・fmix32・hashBytes・checksum32 の固定値は必須の行を含む（節が空でも素通りしない）', () => {
    const fnv = /** @type {{input: string, hex: string}[]} */ (GOLDEN.fnv1a32);
    for (const must of ['', 'a', 'b', 'ab']) {
      assert.ok(fnv.some((c) => c.input === must), `fnv1a32 の ${JSON.stringify(must)}`);
    }
    assert.ok(fnv.some((c) => Number.parseInt(c.hex, 16) >= 0x80000000), 'fnv1a32 の最上位ビットが 1 の行');
    const fmix = GOLDEN.fmix32.map((/** @type {{input: string}} */ c) => c.input);
    for (const must of ['00000000', '00000001', 'ffffffff']) assert.ok(fmix.includes(must), `fmix32 の ${must}`);
    const bytes = GOLDEN.hashBytes.map((/** @type {{bytes: string}} */ c) => c.bytes);
    for (const must of ['', '61', '666f6f626172']) {
      assert.ok(bytes.includes(must), `hashBytes の ${JSON.stringify(must)}`);
    }
    const checksums = /** @type {{input: string}[]} */ (GOLDEN.checksum32);
    assert.ok(checksums.some((c) => /^[ -~]+$/.test(c.input)), 'checksum32 の ASCII の行');
  });

  test('fnv1a32・fmix32 は固定値と一致する', () => {
    for (const c of GOLDEN.fnv1a32) assert.equal(fnv1a32(c.input), Number.parseInt(c.hex, 16), c.input);
    for (const c of GOLDEN.fmix32) {
      assert.equal(fmix32(Number.parseInt(c.input, 16)), Number.parseInt(c.hex, 16), c.input);
    }
  });

  test('hashBytes と hex32 は固定値と一致し、hex32 は hashBytes の小文字・0 埋めの 8 桁の 16 進', () => {
    for (const c of GOLDEN.hashBytes) {
      const u8 = fromHex(c.bytes);
      assert.equal(hex32(u8), c.hex, c.bytes);
      assert.equal(hashBytes(u8), Number.parseInt(c.hex, 16), c.bytes);
    }
  });

  test('checksum32 は空・ASCII・日本語・サロゲートペア・孤立したサロゲート・NUL・1 万字の既知ベクトルと一致する', () => {
    const cases = /** @type {{input: string, repeat: number, length: number, hex: string}[]} */ (GOLDEN.checksum32);
    const lengths = cases.map((c) => c.input.repeat(c.repeat).length);
    assert.ok(lengths.includes(0) && lengths.includes(10000), '空と 1 万字のベクトルがある');
    assert.ok(cases.some((c) => /[ぁ-んァ-ン一-龯]/.test(c.input)), '日本語のベクトルがある');
    assert.ok(cases.some((c) => /[\u{10000}-\u{10FFFF}]/u.test(c.input)), 'サロゲートペアのベクトルがある');
    for (const c of cases) {
      const s = c.input.repeat(c.repeat);
      assert.equal(s.length, c.length);
      assert.equal(checksum32(s), c.hex, `${JSON.stringify(c.input)} × ${c.repeat}`);
    }
  });
});

describe('hash: 16 進の形（T1_spec §2.1 の細目）', () => {
  test('hex32 と checksum32 は小文字・0 埋めの 8 桁（上位が 0 の値も 8 桁）', () => {
    assert.equal(hex32(Uint8Array.of(0)), '0578ab1b');
    assert.equal(hex32(ascii('foobar')), '0c0da6dc');
    for (const s of ['', 'A', 'リング', '🥊']) assert.match(checksum32(s), /^[0-9a-f]{8}$/);
  });

  test('hashBytes は Buffer（Uint8Array の派生）も受け、同じ中身の Uint8Array と同じ値', () => {
    assert.equal(hashBytes(Buffer.from('foobar')), hashBytes(ascii('foobar')));
  });
});

describe('hash32: 鍵の正規化と異常系（AC-T1b-04 v0.9.12。鍵の誤りは InvariantError の hash-key）', () => {
  test('安全な整数は 10 進の文字列と同じ鍵になる（5 と "5"、−0 と 0）', () => {
    assert.equal(hash32(5), hash32('5'));
    assert.equal(hash32(-0), hash32(0));
    assert.equal(hash32(1, 'fight', 1), hash32('1', 'fight', '1'));
  });

  test('鍵の文字の境界: 0x20（空白）と 0x7E（~）は受け、0x1F（区切り）と 0x7F は InvariantError（code hash-key）', () => {
    assert.equal(typeof hash32(' ~'), 'number');
    assert.throws(() => hash32(`a${String.fromCharCode(0x1f)}b`), invariant('hash-key'));
    assert.throws(() => hash32(String.fromCharCode(0x7f)), invariant('hash-key'));
  });

  test('ASCII の外の文字（日本語・é・全角・絵文字・孤立したサロゲート）と制御文字（タブ・NUL）は InvariantError', () => {
    const bad = ['名前', 'é', 'Ａ', '🥊', String.fromCharCode(0xd800), '\t', String.fromCharCode(0)];
    for (const s of bad) assert.throws(() => hash32(1, s), invariant('hash-key'), JSON.stringify(s));
  });

  test('安全でない整数・小数・NaN・Infinity は InvariantError（MAX_SAFE_INTEGER は受ける）', () => {
    assert.equal(typeof hash32(Number.MAX_SAFE_INTEGER, -Number.MAX_SAFE_INTEGER), 'number');
    for (const n of [Number.MAX_SAFE_INTEGER + 1, -Number.MAX_SAFE_INTEGER - 1, 1.5, -0.1, NaN, Infinity, -Infinity]) {
      assert.throws(() => hash32(n), invariant('hash-key'), String(n));
    }
  });

  test('オブジェクト・配列・null・undefined・真偽値・BigInt は InvariantError（文字列に変えて受けない）', () => {
    for (const v of [{}, [], [1], null, undefined, true, 1n, new String('a')]) {
      assert.throws(() => hash32(unchecked(v)), invariant('hash-key'), String(v));
    }
  });

  test('誤りの文に鍵の中身を入れない（利用者の文字列を記録に残さない）', () => {
    assert.throws(
      () => hash32('秘密の名前'),
      (e) => e instanceof InvariantError && !e.message.includes('秘密') && e.message.includes('0 番目'),
    );
  });
});

describe('checksum32・hashBytes: 入力', () => {
  test(`checksum32 は任意の文字列で投げない（ランダムな UTF-16 の列 ${IS_FULL ? '20,000' : '2,000'} 件。孤立したサロゲート・制御文字を含む）`, () => {
    const rng = createRng(20261205);
    const n = IS_FULL ? 20000 : 2000;
    for (let i = 0; i < n; i++) {
      const len = rng.int(0, 40);
      const s = String.fromCharCode(...Array.from({ length: len }, () => rng.int(0, 0xffff)));
      assert.match(checksum32(s), /^[0-9a-f]{8}$/, `i=${i}`);
    }
  });

  test('checksum32 に文字列でない値・hashBytes と hex32 に Uint8Array でない値を渡すと InvariantError（code hash-input。呼ぶ側の誤り。guidelines §5.6 v1.7）', () => {
    for (const v of [null, undefined, 1, {}, ['a'], new String('a'), Symbol('x')]) {
      assert.throws(() => checksum32(unchecked(v)), invariant('hash-input'), typeof v);
    }
    for (const v of ['abc', [1, 2], new Uint16Array(2), new ArrayBuffer(2), null, undefined]) {
      assert.throws(() => hashBytes(unchecked(v)), invariant('hash-input'), String(v));
      assert.throws(() => hex32(unchecked(v)), invariant('hash-input'), String(v));
    }
  });

  test('1 文字違えば checksum32 は変わる（"a" と "b"、"あ" と "ぃ"）', () => {
    assert.notEqual(checksum32('a'), checksum32('b'));
    assert.notEqual(checksum32('あ'), checksum32('ぃ'));
  });
});
