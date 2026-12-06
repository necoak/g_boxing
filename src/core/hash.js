// @ts-check
// ハッシュ（03 §3.1。GDD §3.10 が 03 に委ねた定義。凍結点 F1）。乱数の種の派生（hash32）と、バイト列・文字列の
// 一致確認（hashBytes・checksum32）。すべて 32bit の整数演算（Math.imul・ビット演算）だけで書き、エンジンの差が
// 出ないようにする（03 §3.2、QR-025）。定義を変えると全セーブの NPC・試合が変わるので、ゴールデン値
// （test/fixtures/golden_rng.json）で固定している（変えるのは意図したときだけ。guidelines §6.4）。

import { InvariantError } from './errors.js';

/** FNV-1a 32bit の初期値（offset basis）。 */
const FNV_OFFSET = 0x811c9dc5;
/** FNV-1a 32bit の素数。 */
const FNV_PRIME = 0x01000193;
/** hash32 の 2 回目の初期値に混ぜる値（1 回目の結果をそのまま初期値にしない。03 §3.1）。 */
const SECOND_PASS_MIX = 0x9e3779b9;
/** hash32 の引数の区切り（U+001F。鍵に使える 0x20〜0x7E の外なので、区切りと鍵の文字が混ざらない）。 */
const KEY_SEPARATOR = String.fromCharCode(0x1f);
/** 1 バイトの取り出し。 */
const BYTE_MASK = 0xff;
/** UTF-16 の 1 単位の上位 8bit を取り出すシフト。 */
const BYTE_BITS = 8;

/**
 * 文字列を UTF-16 のコード単位ごとに「下位 8bit → 上位 8bit」の順で FNV-1a に入れる（ASCII でも上位の 0x00 を入れる）。
 * 入力の検査はしない（hash32・checksum32 が検査してから呼ぶ）。
 * @param {string} str
 * @param {number} [h] 初期値（既定は FNV の offset basis）
 * @returns {number} uint32
 */
export function fnv1a32(str, h = FNV_OFFSET) {
  h >>>= 0;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    h = Math.imul(h ^ (c & BYTE_MASK), FNV_PRIME) >>> 0;
    h = Math.imul(h ^ (c >>> BYTE_BITS), FNV_PRIME) >>> 0;
  }
  return h;
}

/**
 * murmur3 の最終混合（下位ビットの偏りを消して mulberry32 の種にする）。
 * @param {number} h
 * @returns {number} uint32
 */
export function fmix32(h) {
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

/**
 * hash32 の引数を文字列にする: 安全な整数 → 10 進の文字列、文字列 → ASCII の 0x20〜0x7E だけを許す。
 * それ以外（小数・NaN・安全でない整数・オブジェクト・ASCII の外の文字）は、黙って変えると種が衝突しうるので投げる。
 * 鍵は保存データの ID や世界シードから来るが、検証の後に渡るので、ここで見つかるのは検証の抜け（プログラムの誤り）。
 * よって InvariantError（guidelines v1.7 の追補 §5.6。InvalidDataError を投げるのは検証の関数だけ）。
 * 誤りの文には鍵の中身を入れない（名前などの利用者の文字列が記録に残らないように。guidelines §5.7）。
 * @param {unknown} part
 * @param {number} index
 * @returns {string}
 */
function keyOf(part, index) {
  if (typeof part === 'number') {
    if (Number.isSafeInteger(part)) return String(part);
    throw new InvariantError('hash-key', `hash32 の ${index} 番目の鍵が安全な整数でない`);
  }
  if (typeof part !== 'string') throw new InvariantError('hash-key', `hash32 の ${index} 番目の鍵の型が違う（${typeof part}）`);
  if (/[^\x20-\x7e]/.test(part)) throw new InvariantError('hash-key', `hash32 の ${index} 番目の鍵に 0x20〜0x7E の外の文字がある`);
  return part;
}

/**
 * 乱数の種の派生専用のハッシュ（GDD §3.10 の「FNV-1a を 2 回」）。引数を正規化して U+001F でつなぎ、FNV-1a を
 * 2 回（2 回目は 1 回目の結果を混ぜた値を初期値に）かけて fmix32 で混ぜる。ASCII の外は投げるので、セーブなどの
 * チェックサムには checksum32 を使う（ADR-0004）。
 * @param {...(string | number)} parts 安全な整数か、0x20〜0x7E だけの文字列
 * @returns {number} uint32
 * @throws {InvariantError} code 'hash-key'（鍵が上の形でない）
 */
export function hash32(...parts) {
  const s = parts.map(keyOf).join(KEY_SEPARATOR);
  const h1 = fnv1a32(s);
  const h2 = fnv1a32(s, (h1 ^ SECOND_PASS_MIX) >>> 0);
  return fmix32(h2);
}

/**
 * バイト列のハッシュ（画像の一致確認・イベント列のハッシュ用）。標準の FNV-1a 32bit を 1 バイトずつ → fmix32。
 * 暗号のハッシュではない（偶然の違いを見つけるためのもの）。型の誤りは呼ぶ側の誤りなので InvariantError
 * （guidelines v1.7 の追補 §5.6 の分け方。InvalidDataError は検証の関数だけ。T1b のレビュー SPEC-07）。
 * @param {Uint8Array} u8
 * @returns {number} uint32
 * @throws {InvariantError} code 'hash-input'（Uint8Array でない）
 */
export function hashBytes(u8) {
  if (!(u8 instanceof Uint8Array)) throw new InvariantError('hash-input', 'hashBytes の入力が Uint8Array でない');
  let h = FNV_OFFSET;
  for (let i = 0; i < u8.length; i++) h = Math.imul(h ^ u8[i], FNV_PRIME) >>> 0;
  return fmix32(h);
}

/**
 * hashBytes の 16 進の版（小文字・0 埋めの 8 桁）。
 * @param {Uint8Array} u8
 * @returns {string} 例 '0f3a9c21'
 * @throws {InvariantError} code 'hash-input'（Uint8Array でない）
 */
export function hex32(u8) {
  return toHex8(hashBytes(u8));
}

/**
 * 任意の文字列のチェックサム（セーブ・殿堂・書き出しファイル。03 §9）。UTF-16 のコード単位ごとに「下位 8bit →
 * 上位 8bit」で FNV-1a → fmix32。ASCII の制限は無く、どの文字列でも投げない（孤立したサロゲートも 1 単位として入る）。
 * **偶然の破損を見つけるためのもので、暗号のハッシュではない**（改ざんは防げない。guidelines §4.4 V6）。
 * @param {string} str
 * @returns {string} 小文字・0 埋めの 8 桁の 16 進
 * @throws {InvariantError} code 'hash-input'（文字列でない。呼ぶ側の誤り。guidelines §5.6）
 */
export function checksum32(str) {
  if (typeof str !== 'string') throw new InvariantError('hash-input', 'checksum32 の入力が文字列でない');
  return toHex8(fmix32(fnv1a32(str)));
}

/**
 * uint32 を小文字・0 埋めの 8 桁の 16 進にする（整数の toString(16) は決定的）。
 * @param {number} n uint32
 * @returns {string}
 */
function toHex8(n) {
  return n.toString(16).padStart(8, '0');
}
