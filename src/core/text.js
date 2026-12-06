// @ts-check
// 名前・異名の正規化と、保存された名前の検査（guidelines §4.3 D3、T1_spec §2.1 の細目、ADR-0009 の追補。REQ-039・QU-06）。
// core で Intl.Segmenter と String.prototype.normalize を使ってよい唯一のファイル（guidelines §5.2 の例外）。
// 正規化は入力のとき（画面から dispatch する前）に 1 回だけ行い、reduce・試合の計算は結果の文字列をそのまま使う。
// 空になったときの「おまかせ名」への置き換えは呼ぶ側（T8a）が行う。

import { InvariantError } from './errors.js';

/** 名前の書記素の上限（guidelines §4.3 D3）。 */
const MAX_GRAPHEMES = 16;
/** 名前の UTF-16 の長さの上限（guidelines §4.3 D3・§4.4 V3）。 */
const MAX_UTF16_LENGTH = 64;
/** 書記素の区切りのロケール（端末の言語で区切りが変わらないように固定する）。 */
const SEGMENTER_LOCALE = 'ja';
/**
 * 正規化で見る入力の先頭の長さ（UTF-16 の単位。guidelines §4.3 D3 v1.7、T1_spec §2.1 ⑤）。NFC の正準順序の並べ替えは、
 * 結合文字の長い列で入力の長さの 2 乗の時間がかかる（5 万字で 6 秒。T1b のレビュー SEC-02）ので、最初にここで切る。
 * 出力の上限（UTF-16 で 64）より十分に長いので、先頭に空白や除く文字が詰まった名前も残る。これより後ろの文字は使わない
 * （例: 空白 2,000 個の後ろの名前は空になる）。切った所で分かれたサロゲートは、次の「除く」で除かれる。
 */
const MAX_INPUT_UNITS = 1024;

// このファイルの正規表現は u フラグを使わず、UTF-16 のコード単位で書く。JavaScriptCore（Safari）の正規表現の JIT は、
// u フラグのとき、孤立した上位のサロゲートの後ろに U+FC00〜U+FFFF が続くと、2 つを 1 つのコードポイントとして読む。
// そのため、孤立したサロゲートと U+FEFF を見逃し、V8 と結果が食い違う（T1b のレビュー SEC-01。Playwright の WebKit で再現）。
// 制御文字（Cc: U+0000〜001F・U+007F〜009F）・双方向の制御文字（U+061C・200E・200F・202A〜202E・2066〜2069。Unicode の
// Bidi_Control の全部。U+061C は T1b のレビュー SEC-03）・U+FEFF。
// 保存された名前の検査（V3）にもそのまま使う（孤立したサロゲートは見ない。ADR-0009 の追補）。g を付けない（lastIndex を持たない）。
const STORED_FORBIDDEN = /[\x00-\x1f\x7f-\x9f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/;
// 孤立した上位のサロゲート（後ろに下位が続かない）と、孤立した下位のサロゲート（前に上位が無い）。
const LONE_HIGH_SURROGATE = /[\ud800-\udbff](?![\udc00-\udfff])/;
const LONE_LOW_SURROGATE = /(?<![\ud800-\udbff])[\udc00-\udfff]/;
// 除く文字（上の 3 つ）。元の文字列に 1 回の置換で当てる（先読み・後読みは元の文字列を見るので、除いた後に
// サロゲートが新しく対になることは無い: 間に挟まった文字ごと両側が孤立している）。
const REMOVED_CHARS = new RegExp(
  `${STORED_FORBIDDEN.source}|${LONE_HIGH_SURROGATE.source}|${LONE_LOW_SURROGATE.source}`,
  'g',
);
// 改行の扱いの文字（U+2028・U+2029）。空白の処理の前に U+0020 にする。
const LINE_SEPARATORS = /[\u2028\u2029]/g;
// 連続する空白（String.prototype.trim が除く文字と同じ集合。U+3000 を含む）。最初の 1 文字だけを残す。
const WHITESPACE_RUN = /(\s)\s+/g;

/**
 * 名前を正規化する（D3）。最初に入力の先頭の 1,024 単位だけを取り（MAX_INPUT_UNITS）、それを「除く → NFC → 空白 → 切る」
 * の順に通す（guidelines v1.5 の追補 2、リードQA M-5: NFC の後に除くと、除いた文字を挟んでいた基底の文字と結合文字が
 * 合成されないまま残り、2 回目で合成されて冪等が崩れる）。1,024 単位以下の入力では、先頭で切らないときと出力が同じ。
 * - 空白: U+2028・U+2029 を U+0020 にしてから、連続する空白を最初の 1 文字にし（全角の空白を半角にしない）、前後を除く。
 * - 切る: 書記素の境界だけで、書記素 16 以下・UTF-16 で 64 以下に切る。1 つの書記素が 64 を超えるときはその前で止める。
 *   切った後の末尾の空白も除く（冪等のため）。書記素を数えるのは 16 個で止める（巨大な入力で遅くならないように）。
 * 出力は NFC で、2 回かけても同じ。空になったら ''（おまかせ名に置き換えるのは呼ぶ側）。
 * @param {string} s 入力欄の文字列
 * @returns {string}
 * @throws {InvariantError} code 'name-type'（文字列でない）
 */
export function normalizeName(s) {
  if (typeof s !== 'string') throw new InvariantError('name-type', '名前が文字列でない');
  const head = s.slice(0, MAX_INPUT_UNITS);
  const composed = head.replace(REMOVED_CHARS, '').normalize('NFC');
  const spaced = composed.replace(LINE_SEPARATORS, ' ').replace(WHITESPACE_RUN, '$1').trim();
  return truncateGraphemes(spaced);
}

/**
 * 書記素の境界で、書記素 16 以下・UTF-16 で 64 以下に切り、末尾の空白を除く。
 * @param {string} s
 * @returns {string}
 */
function truncateGraphemes(s) {
  const segmenter = new Intl.Segmenter(SEGMENTER_LOCALE, { granularity: 'grapheme' });
  let out = '';
  let count = 0;
  for (const { segment } of segmenter.segment(s)) {
    if (count === MAX_GRAPHEMES || out.length + segment.length > MAX_UTF16_LENGTH) break;
    out += segment;
    count += 1;
  }
  return out.trimEnd();
}

/**
 * 保存データの名前の検査（guidelines §4.4 V3）。UTF-16 の長さ 64 以下と、制御文字・双方向の制御文字・U+FEFF が
 * 無いことだけを見る。**書記素の数は見ない**（ブラウザの Unicode の版で数が変わりうるので、新しい端末で作った
 * セーブが古い端末で拒否されないように。P1-A_tasks §8 ③）。孤立したサロゲートも見ない。
 * normalizeName の出力には必ず true。
 * @param {unknown} s
 * @returns {boolean}
 */
export function isStoredNameValid(s) {
  return typeof s === 'string' && s.length <= MAX_UTF16_LENGTH && !STORED_FORBIDDEN.test(s);
}
