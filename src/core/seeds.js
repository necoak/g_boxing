// @ts-check
// 派生シードとシードのコード（03 §3.1。GDD §3.10 の乱数ストリーム。凍結点 F1）。用途ごとに種を分け、予報や演出が
// 本番の乱数列を消費しないようにする（GDD §3.1 の I5）。シードのコードは英数 8 文字（Crockford base32）。

import { InvariantError } from './errors.js';
import { hash32 } from './hash.js';

/**
 * 乱数ストリームの名前（GDD §3.10 の 11 種＋03 で足した 5 種。03 §15 Q-08）。
 * sim 専用の 'simBot'・'simFork' はゲームの一覧に入れない（tools/sim だけが deriveSeed に直接渡す）。
 */
export const STREAMS = Object.freeze({
  fight: 'fight', // (fightNo)           本番の試合
  fx: 'fx', // (fightNo) → fxSeed。tick ごとの値は hash32(fxSeed, t, …)（03 §3.1・§6.5）。カウント数などの演出用
  forecast: 'forecast', // (fightNo, k)  予報の k 本目（GDD §5.6）
  cf: 'cf', // (fightNo, 変形ID, k)        答え合わせの反実仮想（GDD §5.7）
  offer: 'offer', // (サイクル番号)        オファーの生成
  npc: 'npc', // (npcId)                 NPC の能力・名前・肖像パーツ
  league: 'league', // (サイクル番号)      AI リーグの勝敗
  camp: 'camp', // (サイクル番号)          ケガ・スパーの対象能力
  event: 'event', // (サイクル番号)        人生イベントの抽選・成否
  face: 'face', // (charId)              肖像パーツ（GDD §10b）
  child: 'child', // (子の ID)            継承値・子の顔（Phase3）
  tactic: 'tactic', // (fightNo)          相手 AI の作戦選択（読まれ度を含む）
  scout: 'scout', // (npcId, fightNo)     スカウティングの表示幅の中心のずれ
  cap: 'cap', // (charId, roll)           才能上限（「才能を振り直す」の回数ごと）
  name: 'name', // (charId)               おまかせ名・NPC の名前と異名
  weigh: 'weigh', // (fightNo)            計量失敗の判定
});

/**
 * 派生シード（GDD §3.10）。世界シードは uint32 の整数（0〜0xFFFFFFFF）だけを受ける（03 §3.1 の引数の検査、
 * T1_spec v0.9.12。seedToCode・rngFromState と同じ範囲）。−1 や 2^32 + 5、NaN・undefined・文字列・小数を `>>> 0` で
 * 黙って別の世界の種にしない（T1b のレビュー SEC-05・SPEC-03）。保存データから来た値でも検証の後に渡るので、ここで
 * 見つかるのはプログラムの誤り（InvariantError。guidelines v1.7 の追補 §5.6）。`>>> 0` は 03 の定義のまま残すが、
 * 検査の後では値を変えない。
 * @param {number} worldSeed 世界シード（uint32）
 * @param {string} stream STREAMS の値（sim は 'simBot'・'simFork' も）
 * @param {...(string | number)} ids 用途ごとの ID（安全な整数か ASCII の文字列）
 * @returns {number} uint32
 * @throws {InvariantError} code 'seed-range'（世界シードが uint32 の整数でない）、'hash-key'（hash32 の鍵の形でない）
 */
export function deriveSeed(worldSeed, stream, ...ids) {
  checkSeedRange(worldSeed);
  return hash32(worldSeed >>> 0, stream, ...ids);
}

/**
 * 世界シードが uint32 の整数かを見る（deriveSeed・seedToCode で同じ検査と文。誤りの文に値を入れない）。
 * @param {number} seed
 * @throws {InvariantError} code 'seed-range'
 */
function checkSeedRange(seed) {
  if (!Number.isInteger(seed) || seed < 0 || seed > UINT32_MAX) {
    throw new InvariantError('seed-range', 'シードが uint32 の整数でない');
  }
}

/** Crockford base32 の文字（I・L・O・U を使わない）。添字が値。 */
const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
/** 1 文字の値の数（base32）。 */
const BASE = 32;
/** 値の文字の数（7 文字＝35bit に uint32 を入れる）。 */
const VALUE_CHARS = 7;
/** コードの長さ（値の 7 文字＋検査文字 1 文字）。 */
const CODE_LENGTH = 8;
/** uint32 の最大値。 */
const UINT32_MAX = 0xffffffff;

/**
 * 読むときに受ける文字 → 値（小文字と、Crockford の読み替え O→0・I と L→1 を含む。U・記号・全角は無い）。
 * toUpperCase は ASCII の外の文字を英字に変えうる（例 'ı' → 'I'）ので使わず、受ける文字を並べる。
 * @type {Readonly<Record<string, number>>}
 */
const DECODE = Object.freeze({
  ...Object.fromEntries([...CROCKFORD].map((ch, value) => [ch, value])),
  ...Object.fromEntries([...CROCKFORD].map((ch, value) => [ch.toLowerCase(), value])),
  O: 0,
  o: 0,
  I: 1,
  i: 1,
  L: 1,
  l: 1,
});

/**
 * 世界シード → 英数 8 文字（Crockford base32 の 7 文字に uint32 を上の桁から入れ、8 文字目は検査文字 = 7 文字の値の和 mod 32）。
 * @param {number} seed uint32
 * @returns {string} 例 0 → '00000000'
 * @throws {InvariantError} code 'seed-range'（uint32 の整数でない）
 */
export function seedToCode(seed) {
  checkSeedRange(seed);
  let code = '';
  let rest = seed;
  let sum = 0;
  for (let i = 0; i < VALUE_CHARS; i++) {
    const digit = rest % BASE;
    code = CROCKFORD[digit] + code;
    sum += digit;
    rest = Math.floor(rest / BASE);
  }
  return code + CROCKFORD[sum % BASE];
}

/**
 * 英数 8 文字 → 世界シード。小文字と O・I・L の読み替えを受ける。どんな入力でも投げず、読めなければ null
 * （文字列でない・長さが 8 でない・受けない文字・検査文字の不一致・35bit の値が uint32 を超える）。
 * @param {unknown} code
 * @returns {number | null} uint32
 */
export function codeToSeed(code) {
  if (typeof code !== 'string' || code.length !== CODE_LENGTH) return null;
  let value = 0;
  let sum = 0;
  for (let i = 0; i < VALUE_CHARS; i++) {
    const digit = decodeChar(code[i]);
    if (digit === null) return null;
    value = value * BASE + digit;
    sum += digit;
  }
  if (decodeChar(code[VALUE_CHARS]) !== sum % BASE || value > UINT32_MAX) return null;
  return value;
}

/**
 * 1 文字の値（受けない文字は null）。
 * @param {string} ch
 * @returns {number | null}
 */
function decodeChar(ch) {
  return Object.hasOwn(DECODE, ch) ? DECODE[ch] : null;
}

/**
 * 今日の人生の種（P3。03 §3.1: hash32('daily', 'YYYYMMDD')）。日付の正しさ（月が 13 など）は呼ぶ側が見る。
 * @param {string} yyyymmdd 8 桁の数字の文字列（例 '20261205'）
 * @returns {number} uint32
 * @throws {InvariantError} code 'daily-date'（8 桁の数字の文字列でない）
 */
export function dailySeed(yyyymmdd) {
  if (typeof yyyymmdd !== 'string' || !/^\d{8}$/.test(yyyymmdd)) {
    throw new InvariantError('daily-date', '日付が 8 桁の数字の文字列でない');
  }
  return hash32('daily', yyyymmdd);
}
