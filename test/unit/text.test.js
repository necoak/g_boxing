// @ts-check
// core/text.js（guidelines §4.3 D3、T1_spec §2.1 の細目・AC-T1b-08。QU-06・QR-039）。手で書いたケース（リードQA M-5 の
// 6 例・空白・切る境界・先頭の 1,024 単位〔v0.9.11〕・U+061C）、性質テスト（ランダムな Unicode 列と、除く文字・結合文字・
// 空白・サロゲートペアを多めに混ぜた列と、1,024 単位の前後にまたがる列。quick 2,000／full 20,000 件）、
// isStoredNameValid（書記素もサロゲートも見ない）。
// 期待値は手で書く。出力の検査は実装の正規表現を使わず、コードポイントの範囲で書く。性質テストは、テストの側に
// UTF-16 の単位で書いた基準の手順（referenceNormalize。先頭で切らない）とも突き合わせる。

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { GameError, InvariantError } from '../../src/core/errors.js';
import { createRng } from '../../src/core/rng.js';
import { isStoredNameValid, normalizeName } from '../../src/core/text.js';

const IS_FULL = process.env.TEST_TIER === 'full';
/** 性質テストの件数（入力の作り方ごと。guidelines §7.3）。 */
const CASES = IS_FULL ? 20_000 : 2_000;

/**
 * 型の検査をわざと外して、不正な値を渡す（実行時の検査を確かめるため）。
 * @param {unknown} v
 * @returns {never}
 */
const unchecked = (v) => /** @type {never} */ (v);

/** コードポイントから文字列を作る（読みやすさのため。テストの中の文字を目で見分けられるように）。 */
const cp = (/** @type {number[]} */ ...points) => String.fromCodePoint(...points);

/** 書記素を数える（テストの側の基準。ロケールは実装と同じ 'ja'）。 */
const graphemes = (/** @type {string} */ s) =>
  [...new Intl.Segmenter('ja', { granularity: 'grapheme' }).segment(s)].length;

/**
 * 失敗したときに入力を再現できるよう、UTF-16 の単位を 16 進で並べる。
 * @param {string} s
 * @returns {string}
 */
const dump = (s) => [...Array(s.length).keys()].map((i) => s.charCodeAt(i).toString(16).padStart(4, '0')).join(' ');

/**
 * 除く単位か（制御文字 Cc・双方向の制御文字〔Bidi_Control の全部。U+061C は v0.9.11〕・U+FEFF。サロゲートは別に見る）。
 * @param {number} c UTF-16 の 1 単位
 * @returns {boolean}
 */
function isRemovedUnit(c) {
  const isCc = c <= 0x1f || (c >= 0x7f && c <= 0x9f);
  const isBidi =
    c === 0x061c || c === 0x200e || c === 0x200f || (c >= 0x202a && c <= 0x202e) || (c >= 0x2066 && c <= 0x2069);
  return isCc || isBidi || c === 0xfeff;
}

/**
 * 出力に有ってはいけない単位があれば、その単位を返す（制御文字 Cc・双方向の制御文字・U+FEFF・孤立したサロゲート）。
 * @param {string} s
 * @returns {number | null}
 */
function forbiddenUnit(s) {
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (isRemovedUnit(c)) return c;
    if (c >= 0xd800 && c <= 0xdbff) {
      const d = s.charCodeAt(i + 1);
      if (!(d >= 0xdc00 && d <= 0xdfff)) return c;
      i += 1; // 対になった下位のサロゲートを飛ばす
    } else if (c >= 0xdc00 && c <= 0xdfff) return c;
  }
  return null;
}

/** 空白（String.prototype.trim が除く集合）か。 */
const isSpace = (/** @type {string} */ ch) => ch.length === 1 && ch.trim() === '';

/**
 * normalizeName の出力が D3 の性質を満たすかを見る（満たさなければ入力を出して落とす）。
 * @param {string} input
 * @param {string} where
 */
function assertNormalized(input, where) {
  const out = normalizeName(input);
  const fail = (/** @type {string} */ why) => assert.fail(`${where}: ${why}\n入力 ${dump(input)}\n出力 ${dump(out)}`);
  if (out.length > 64) fail(`UTF-16 で ${out.length}`);
  if (graphemes(out) > 16) fail(`書記素 ${graphemes(out)}`);
  const bad = forbiddenUnit(out);
  if (bad !== null) fail(`除くはずの単位 ${bad.toString(16)}`);
  if (out !== out.normalize('NFC')) fail('NFC でない');
  if (normalizeName(out) !== out) fail('冪等でない');
  if (!isStoredNameValid(out)) fail('isStoredNameValid が false');
  if (out !== out.trim()) fail('前後に空白');
  for (let i = 1; i < out.length; i++) if (isSpace(out[i - 1]) && isSpace(out[i])) fail('空白が続く');
  if (out.includes(cp(0x2028)) || out.includes(cp(0x2029))) fail('U+2028・U+2029 が残る');
}

/** normalizeName が見る入力の先頭の長さ（UTF-16 の単位。guidelines §4.3 D3 v1.7、T1_spec §2.1 ⑤）。 */
const INPUT_LIMIT = 1024;

/**
 * テストの側の基準の手順（D3 の「除く → NFC → 空白 → 切る」。**先頭で切らない**）。実装の正規表現を使わず、UTF-16 の
 * 単位を 1 つずつ見て書く。normalizeName(s) が referenceNormalize(s.slice(0, 1,024)) と同じことを見る（1,024 単位以下の
 * 入力では、先頭で切らない手順と出力が同じ。AC-T1b-08 v0.9.11）。
 * @param {string} s
 * @returns {string}
 */
function referenceNormalize(s) {
  // 除く: 制御文字・双方向の制御文字・U+FEFF と、孤立したサロゲート（元の文字列で対になっているものだけ残す）
  let kept = '';
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff) {
      const d = s.charCodeAt(i + 1);
      if (d >= 0xdc00 && d <= 0xdfff) {
        kept += s[i] + s[i + 1];
        i += 1;
      }
    } else if (!(c >= 0xdc00 && c <= 0xdfff) && !isRemovedUnit(c)) kept += s[i];
  }
  // NFC → U+2028・U+2029 を U+0020 に → 連続する空白は最初の 1 つ → 前後の空白を除く
  const composed = kept.normalize('NFC');
  let spaced = '';
  for (let i = 0; i < composed.length; i++) {
    const c = composed.charCodeAt(i);
    const unit = c === 0x2028 || c === 0x2029 ? ' ' : composed[i];
    if (isSpace(unit) && spaced.length > 0 && isSpace(spaced[spaced.length - 1])) continue;
    spaced += unit;
  }
  spaced = spaced.trim();
  // 書記素の境界で、16 書記素・UTF-16 で 64 以下（超える書記素の手前で止める）→ 末尾の空白を除く
  let out = '';
  let count = 0;
  for (const { segment } of new Intl.Segmenter('ja', { granularity: 'grapheme' }).segment(spaced)) {
    if (count === 16 || out.length + segment.length > 64) break;
    out += segment;
    count += 1;
  }
  return out.trimEnd();
}

/**
 * normalizeName(input) が、先頭の 1,024 単位を基準の手順に通したものと同じかを見る（1,024 単位以下ならそのまま）。
 * @param {string} input
 * @param {string} where
 */
function assertMatchesReference(input, where) {
  const out = normalizeName(input);
  const want = referenceNormalize(input.slice(0, INPUT_LIMIT));
  if (out !== want) assert.fail(`${where}: 基準の手順と違う（長さ ${input.length}）\n出力 ${dump(out)}\n基準 ${dump(want)}`);
}

describe('normalizeName: リードQA M-5 の 6 例（除く → NFC の順。AC-T1b-08）', () => {
  const cases = [
    { input: cp(0x304b, 0x0001, 0x3099), want: cp(0x304c), label: "'か'＋U+0001＋U+3099 → 'が'（U+304C）" },
    { input: cp(0x65, 0x0001, 0x0301), want: cp(0xe9), label: "'e'＋U+0001＋U+0301 → U+00E9" },
    { input: cp(0x65, 0x200e, 0x0301), want: cp(0xe9), label: "'e'＋U+200E＋U+0301 → U+00E9" },
    { input: cp(0x65, 0xfeff, 0x0301), want: cp(0xe9), label: "'e'＋U+FEFF＋U+0301 → U+00E9" },
    { input: `e${String.fromCharCode(0xd800)}${cp(0x0301)}`, want: cp(0xe9), label: "'e'＋孤立した U+D800＋U+0301 → U+00E9" },
    { input: cp(0x1100, 0x0001, 0x1161), want: cp(0xac00), label: 'U+1100＋U+0001＋U+1161 → U+AC00' },
  ];
  for (const c of cases) {
    test(`${c.label}。出力は NFC で、2 回かけても同じ`, () => {
      const out = normalizeName(c.input);
      assert.equal(out, c.want);
      assert.equal(out, out.normalize('NFC'));
      assert.equal(normalizeName(out), out);
    });
  }
});

describe('normalizeName: 除く文字（U7）', () => {
  test('制御文字（Cc: NUL・タブ・改行・DEL・U+0085・U+009F）は空白にせず除く', () => {
    assert.equal(normalizeName(`山${cp(0x0)}田${cp(0x9)}太${cp(0xa)}郎${cp(0xd)}`), '山田太郎');
    assert.equal(normalizeName(`a${cp(0x7f)}b${cp(0x85)}c${cp(0x9f)}d`), 'abcd');
  });

  test('双方向の制御文字（U+061C・200E・200F・202A〜202E・2066〜2069。Bidi_Control の全部）と U+FEFF は除く', () => {
    const bidi = [0x061c, 0x200e, 0x200f, 0x202a, 0x202b, 0x202c, 0x202d, 0x202e, 0x2066, 0x2067, 0x2068, 0x2069];
    for (const c of [...bidi, 0xfeff]) assert.equal(normalizeName(`ab${cp(c)}cd`), 'abcd', c.toString(16));
    assert.equal(normalizeName(`${cp(0x202e)}olleh${cp(0x202c)}`), 'olleh');
  });

  test('U+061C（ARABIC LETTER MARK）は除く（T1_spec §2.1 ⑥ v0.9.11。T1b のレビュー SEC-03）', () => {
    assert.equal(normalizeName(cp(0x061c)), '');
    assert.equal(normalizeName(`${cp(0x061c)}山田${cp(0x061c, 0x061c)}太郎${cp(0x061c)}`), '山田太郎');
    assert.equal(normalizeName(`e${cp(0x061c, 0x0301)}`), cp(0xe9)); // 除いてから NFC（M-5 の形）
  });

  test('孤立したサロゲート（上位だけ・下位だけ）は除き、対になったサロゲート（絵文字）は残す', () => {
    const hi = String.fromCharCode(0xd83e);
    const lo = String.fromCharCode(0xdd4a);
    assert.equal(normalizeName(`a${hi}b`), 'ab');
    assert.equal(normalizeName(`a${lo}b`), 'ab');
    assert.equal(normalizeName(`a${lo}${hi}b`), 'ab'); // 逆順は対にならない
    assert.equal(normalizeName(`a${hi}${lo}b`), `a${cp(0x1f94a)}b`); // 🥊
  });

  test('孤立した上位のサロゲートの後ろに U+FC00〜U+FFFF（U+FEFF・U+FE0F・全角英字など）が続いても、サロゲートと除く文字を除く', () => {
    // JavaScriptCore の u フラグの正規表現の JIT が、この並びを 1 つのコードポイントとして読んで見逃した（T1b のレビュー
    // SEC-01）。Node（V8）では元から通るので、WebKit での確かめは T1c の自己診断と E2E に回す。ここは回帰の網。
    const C = String.fromCharCode;
    assert.equal(normalizeName(`a${C(0xd800, 0xfeff)}b`), 'ab');
    assert.equal(normalizeName(`a${C(0xd800, 0xfe0f)}b`), `a${cp(0xfe0f)}b`);
    assert.equal(normalizeName(`a${C(0xdbff, 0xff21)}b`), `a${cp(0xff21)}b`);
    for (const lead of [0xd800, 0xda00, 0xdbff]) {
      for (let x = 0xfc00; x <= 0xffff; x++) {
        const out = normalizeName(`a${C(lead, x)}b`);
        const bad = forbiddenUnit(out);
        if (bad !== null) assert.fail(`${lead.toString(16)}+${x.toString(16)} → 除くはずの単位 ${bad.toString(16)}`);
      }
    }
    // 下位のサロゲートの前に U+FC00〜U+FFFF がある並びも同じ
    assert.equal(normalizeName(`a${C(0xfeff, 0xdc00)}b`), 'ab');
    assert.equal(normalizeName(`a${C(0xff21, 0xdfff)}b`), `a${cp(0xff21)}b`);
  });

  test('除く文字で隔てられた上位と下位のサロゲートは、除いた後に対にせず両方除く（1 回の置換）', () => {
    const hi = String.fromCharCode(0xd83e);
    const lo = String.fromCharCode(0xdd4a);
    assert.equal(normalizeName(`a${hi}${cp(0x1)}${lo}b`), 'ab');
  });

  test('除いて空になったら空文字（おまかせ名に置き換えるのは呼ぶ側）', () => {
    assert.equal(normalizeName(''), '');
    assert.equal(normalizeName(cp(0x1, 0x202e, 0xfeff)), '');
    assert.equal(normalizeName(`  ${cp(0x3000)} `), '');
  });

  test('文字列でない入力は InvariantError（code name-type）', () => {
    for (const v of [null, undefined, 1, {}, ['a']]) {
      assert.throws(
        () => normalizeName(unchecked(v)),
        (e) => e instanceof InvariantError && e instanceof GameError && e.code === 'name-type',
      );
    }
  });
});

describe('normalizeName: 空白（guidelines §4.3 D3 ①）', () => {
  test('前後の空白を除き、連続する空白は最初の 1 文字を残す（全角の空白を半角にしない）', () => {
    const ideo = cp(0x3000);
    assert.equal(normalizeName(`  山田${ideo}${ideo}太郎  `), `山田${ideo}太郎`);
    assert.equal(normalizeName(`山田 ${ideo}太郎`), '山田 太郎');
    assert.equal(normalizeName(`山田${ideo} 太郎`), `山田${ideo}太郎`);
    assert.equal(normalizeName(`${ideo}a${ideo}`), 'a');
  });

  test('trim と同じ集合の空白（NBSP・U+1680・U+2002〜200A・U+202F・U+205F・U+3000）を空白として扱う', () => {
    for (const c of [0xa0, 0x1680, 0x2002, 0x2007, 0x200a, 0x202f, 0x205f, 0x3000]) {
      assert.equal(normalizeName(`${cp(c)}a${cp(c)}${cp(c)}b${cp(c)}`), `a${cp(c)}b`, c.toString(16));
    }
  });

  test('U+2000・U+2001 は NFC で U+2002・U+2003 に変わってから空白として扱う（NFC → 空白の順）', () => {
    assert.equal(normalizeName(`a${cp(0x2000)}b`), `a${cp(0x2002)}b`);
    assert.equal(normalizeName(`a${cp(0x2001, 0x2000)}b`), `a${cp(0x2003)}b`);
  });

  test('U+2028・U+2029 は U+0020 にしてから空白を処理する', () => {
    assert.equal(normalizeName(`a${cp(0x2028)}b`), 'a b');
    assert.equal(normalizeName(`a${cp(0x2029, 0x2028)}b`), 'a b');
    assert.equal(normalizeName(`${cp(0x2028)}a${cp(0x2029)}`), 'a');
  });

  test('除く文字を挟んだ空白も 1 つにまとまる（除く → 空白の順）', () => {
    assert.equal(normalizeName(`a ${cp(0x1)} b`), 'a b');
  });
});

describe('normalizeName: 切る（書記素 16・UTF-16 64。U1）', () => {
  test('書記素 16 はそのまま、17 は 16 に切る', () => {
    assert.equal(normalizeName('あ'.repeat(16)), 'あ'.repeat(16));
    assert.equal(normalizeName('あ'.repeat(17)), 'あ'.repeat(16));
  });

  test('国旗（4 単位の書記素）16 個はちょうど UTF-16 で 64 なので残り、17 個は 16 個に切る', () => {
    const jp = cp(0x1f1ef, 0x1f1f5);
    assert.equal(normalizeName(jp.repeat(16)), jp.repeat(16));
    assert.equal(normalizeName(jp.repeat(17)), jp.repeat(16));
  });

  test('UTF-16 で 64 を超える書記素の手前で止める（家族の絵文字 11 単位 × 6 は 5 個 55 単位）', () => {
    const family = cp(0x1f468, 0x200d, 0x1f469, 0x200d, 0x1f467, 0x200d, 0x1f466);
    assert.equal(family.length, 11);
    assert.equal(normalizeName(family.repeat(6)), family.repeat(5));
  });

  test('1 つの書記素が UTF-16 で 64 ならそのまま、65 なら空になる（その書記素の手前で止める）', () => {
    const g64 = `x${cp(0x332).repeat(63)}`; // 'x' に下線の結合文字（合成されない）63 個
    const g65 = `x${cp(0x332).repeat(64)}`;
    assert.equal(normalizeName(g64), g64);
    assert.equal(normalizeName(g65), '');
    assert.equal(normalizeName(`ab${g65}`), 'ab');
  });

  test('64 を超える書記素の後ろに短い書記素が続いても拾わない（飛ばして先へ進まず、そこで止める）', () => {
    // 超える書記素が末尾にある形では、止めても飛ばしても同じ出力になる（T1b のレビュー BREAK-02）
    const g65 = `x${cp(0x332).repeat(64)}`;
    const family = cp(0x1f468, 0x200d, 0x1f469, 0x200d, 0x1f467, 0x200d, 0x1f466);
    assert.equal(normalizeName(`${g65}ab`), '');
    assert.equal(normalizeName(`a${g65}b`), 'a');
    assert.equal(normalizeName(`${family.repeat(6)}a`), family.repeat(5));
  });

  test('切るのは書記素の境界だけ（結合文字・サロゲートペア・ZWJ の列を途中で切らない）', () => {
    const decomposed = `${'あ'.repeat(15)}k${cp(0x332, 0x332)}z`; // 16 番目の書記素は k＋結合文字 2 つ
    assert.equal(normalizeName(decomposed), `${'あ'.repeat(15)}k${cp(0x332, 0x332)}`);
    const emoji = `${'a'.repeat(15)}${cp(0x1f94a)}b`;
    assert.equal(normalizeName(emoji), `${'a'.repeat(15)}${cp(0x1f94a)}`);
  });

  test('切った後の末尾の空白も除く（16 番目が空白なら 15 個になる）', () => {
    assert.equal(normalizeName(`${'あ'.repeat(15)} い`), 'あ'.repeat(15));
    assert.equal(normalizeName(`${'あ'.repeat(15)}${cp(0x3000)}いう`), 'あ'.repeat(15));
  });

  test('NFC で長さが変わる文字は、NFC の後に数える（e＋U+0301 × 40 は é × 16）', () => {
    assert.equal(normalizeName(`e${cp(0x301)}`.repeat(40)), cp(0xe9).repeat(16));
    assert.equal(normalizeName(cp(0x212b)), cp(0xc5)); // オングストローム記号 → Å
  });

  test('100 万字の入力でも 1 秒以内に終わり、16 書記素に切る', () => {
    const big = 'あい'.repeat(500_000);
    const started = performance.now();
    const out = normalizeName(big);
    const elapsedMs = performance.now() - started;
    assert.equal(out, 'あい'.repeat(8));
    assert.ok(elapsedMs < 1000, `${elapsedMs} ms`);
  });
});

describe('normalizeName: 入力の先頭の 1,024 単位だけを見る（T1_spec §2.1 ⑤・AC-T1b-08 v0.9.11。T1b のレビュー SEC-02）', () => {
  test('空白 1,000 個の後ろの名前は残り、空白 2,000 個の後ろの名前は空になる（おまかせ名に置き換えるのは呼ぶ側）', () => {
    assert.equal(normalizeName(`${' '.repeat(1000)}山田太郎`), '山田太郎');
    assert.equal(normalizeName(`${' '.repeat(2000)}山田太郎`), '');
  });

  test('切る位置はちょうど 1,024 単位（空白 1,020 個＋abcd は全部残り、1,021 個なら d が落ちる。空白 1,023 個＋a は残り、1,024 個＋a は空）', () => {
    assert.equal(normalizeName(`${' '.repeat(1020)}abcd`), 'abcd');
    assert.equal(normalizeName(`${' '.repeat(1021)}abcd`), 'abc');
    assert.equal(normalizeName(`${' '.repeat(1023)}a`), 'a');
    assert.equal(normalizeName(`${' '.repeat(1024)}a`), '');
  });

  test('除く文字の詰め物でも、除く前の単位で数えて同じ位置で切る（U+0001 × 1,023＋a は a、× 1,024＋a は空）', () => {
    assert.equal(normalizeName(`${cp(0x1).repeat(1023)}a`), 'a');
    assert.equal(normalizeName(`${cp(0x1).repeat(1024)}a`), '');
    assert.equal(normalizeName(`${cp(0x61c).repeat(1021)}abcd`), 'abc');
  });

  test('1,024 単位目と 1,025 単位目で分かれたサロゲートペアは、孤立した上位のサロゲートとして除く', () => {
    const glove = cp(0x1f94a); // 🥊（D83E DD4A）
    assert.equal(normalizeName(`${' '.repeat(1023)}${glove}`), ''); // 上位が 1,024 単位目、下位は切られる
    assert.equal(normalizeName(`${' '.repeat(1022)}${glove}`), glove); // ちょうど 1,024 単位で、対のまま残る
    assert.equal(normalizeName(`${' '.repeat(1022)}a${glove}`), 'a'); // 上位が 1,024 単位目
    assert.equal(normalizeName(`${' '.repeat(1021)}a${glove}`), `a${glove}`); // 下位が 1,024 単位目
    assert.equal(normalizeName(`${cp(0x1).repeat(1021)}ab${glove}`), 'ab');
  });

  test('結合文字の長い列（ccc の違う 2 つを交互に 100 万字、と、同じ 2 つを 50 万字ずつ並べたもの）でも 1 秒以内に終わる', () => {
    // 切らないと、NFC の正準順序の並べ替えが入力の長さの 2 乗の時間になる（5 万字で 6 秒）
    const acute = cp(0x301); // ccc 230
    const graveBelow = cp(0x316); // ccc 220
    const inputs = [
      { label: '交互', input: `ab${(acute + graveBelow).repeat(500_000)}` },
      { label: '50 万字ずつ', input: `ab${acute.repeat(500_000)}${graveBelow.repeat(500_000)}` },
    ];
    for (const { label, input } of inputs) {
      assert.equal(input.length, 1_000_002);
      const started = performance.now();
      const out = normalizeName(input);
      const elapsedMs = performance.now() - started;
      // 'b'＋結合文字は 1 つの書記素で UTF-16 の 64 を超えるので、その手前で止める
      assert.equal(out, 'a', label);
      assert.ok(elapsedMs < 1000, `${label}: ${elapsedMs} ms`);
    }
  });
});

/**
 * ランダムな Unicode 列（BMP の全域の単位＝孤立したサロゲートを含む、と補助面のコードポイント）。
 * @param {import('../../src/core/types.js').Rng} rng
 * @returns {string}
 */
function randomUnicode(rng) {
  const len = rng.int(0, 90);
  let s = '';
  for (let i = 0; i < len; i++) {
    const isAstral = rng.int(0, 9) === 0; // 1 割は補助面のコードポイント（サロゲートペア）
    s += isAstral ? String.fromCodePoint(rng.int(0x10000, 0x10ffff)) : String.fromCharCode(rng.int(0, 0xffff));
  }
  return s;
}

/** 混ぜる除く文字（制御文字・双方向の制御文字・U+FEFF）。 */
const REMOVED_SAMPLES = Object.freeze([
  0x0, 0x1, 0x9, 0xa, 0x1f, 0x7f, 0x85, 0x061c, 0x200e, 0x200f, 0x202a, 0x202e, 0x2066, 0x2069, 0xfeff,
]);

/** 混ぜる部品（除く文字・結合文字・空白・サロゲートペア・基底の文字・ハングルの字母）。 */
const PARTS = Object.freeze([
  ...REMOVED_SAMPLES.map((c) => cp(c)),
  String.fromCharCode(0xd800),
  String.fromCharCode(0xdfff),
  ...[0x300, 0x301, 0x308, 0x316, 0x323, 0x332, 0x3099, 0x309a, 0x200d, 0xfe0f].map((c) => cp(c)),
  ...[0x20, 0xa0, 0x3000, 0x2028, 0x2029, 0x2003].map((c) => cp(c)),
  cp(0x1f94a),
  cp(0x1f1ef),
  cp(0x1f1f5),
  cp(0x1f468),
  ...'aeoAKかはカハ山'.split(''),
  cp(0x1100),
  cp(0x1161),
  cp(0x11a8),
  cp(0xac00),
]);

/**
 * 除く文字・結合文字・空白・サロゲートペアを多めに混ぜた列（M-5 の形に当たるように。AC-T1b-08）。
 * @param {import('../../src/core/types.js').Rng} rng
 * @returns {string}
 */
function randomMixed(rng) {
  const len = rng.int(0, 40);
  let s = '';
  for (let i = 0; i < len; i++) s += PARTS[rng.int(0, PARTS.length - 1)];
  return s;
}

/** 1,024 単位の前後にまたがる入力の、先頭の詰め物の部品（空白・結合文字・除く文字・英字など。AC-T1b-08 v0.9.11）。 */
const PAD_PARTS = Object.freeze([' ', cp(0x3000), cp(0x301), cp(0x316), cp(0x1), cp(0x61c), cp(0xfeff), 'a', 'あ']);

/**
 * 先頭に 984〜1,064 単位の詰め物（1 種類か混ぜたもの）を置き、後ろにランダムな列を続けた入力。
 * @param {import('../../src/core/types.js').Rng} rng
 * @returns {string}
 */
function randomAcrossCut(rng) {
  const padLength = rng.int(984, 1064);
  let pad = '';
  if (rng.int(0, 1) === 0) pad = PAD_PARTS[rng.int(0, PAD_PARTS.length - 1)].repeat(padLength);
  else for (let i = 0; i < padLength; i++) pad += PAD_PARTS[rng.int(0, PAD_PARTS.length - 1)];
  // 半分は短い後ろ（混ぜた列だけ）にして、全体が 1,024 単位以下の入力も混ぜる
  return pad + randomMixed(rng) + (rng.int(0, 1) === 0 ? '' : randomUnicode(rng));
}

describe('normalizeName: 性質テスト（AC-T1b-08。guidelines §7.3）', () => {
  test(`ランダムな Unicode 列 ${CASES.toLocaleString('en-US')} 件で、上限・除く文字・NFC・冪等・空白の性質を満たし、基準の手順と同じ（seed 0x7e57a001）`, () => {
    const rng = createRng(0x7e57a001);
    for (let i = 0; i < CASES; i++) {
      const input = randomUnicode(rng);
      assertNormalized(input, `seed 0x7e57a001 の i=${i}`);
      assertMatchesReference(input, `seed 0x7e57a001 の i=${i}`);
    }
  });

  test(`除く文字・結合文字・空白・サロゲートペアを多めに混ぜた列 ${CASES.toLocaleString('en-US')} 件で、同じ性質を満たし、基準の手順と同じ（seed 0x7e57a002）`, () => {
    const rng = createRng(0x7e57a002);
    for (let i = 0; i < CASES; i++) {
      const input = randomMixed(rng);
      assertNormalized(input, `seed 0x7e57a002 の i=${i}`);
      assertMatchesReference(input, `seed 0x7e57a002 の i=${i}`);
    }
  });

  test(`1,024 単位の前後にまたがる入力（先頭の詰め物 984〜1,064 単位）${CASES.toLocaleString('en-US')} 件で、同じ性質を満たし、先頭の 1,024 単位を基準の手順に通したものと同じ（seed 0x7e57a003。AC-T1b-08 v0.9.11）`, () => {
    const rng = createRng(0x7e57a003);
    let atOrBelow = 0;
    for (let i = 0; i < CASES; i++) {
      const input = randomAcrossCut(rng);
      if (input.length <= INPUT_LIMIT) atOrBelow += 1;
      assertNormalized(input, `seed 0x7e57a003 の i=${i}`);
      assertMatchesReference(input, `seed 0x7e57a003 の i=${i}`);
    }
    assert.ok(atOrBelow > 0 && atOrBelow < CASES, `1,024 単位以下の入力 ${atOrBelow} 件（両側を含む）`);
  });
});

describe('isStoredNameValid（guidelines §4.4 V3。書記素もサロゲートも見ない）', () => {
  test('UTF-16 の長さ 64 は true、65 は false（空文字も true）', () => {
    assert.equal(isStoredNameValid(''), true);
    assert.equal(isStoredNameValid('a'.repeat(64)), true);
    assert.equal(isStoredNameValid('a'.repeat(65)), false);
  });

  test('書記素の数は見ない（書記素 64 個の名前も true）', () => {
    assert.equal(isStoredNameValid('あ'.repeat(64)), true);
    assert.equal(isStoredNameValid(cp(0x1f94a).repeat(32)), true);
  });

  test('制御文字・双方向の制御文字（U+061C を含む）・U+FEFF があると false', () => {
    const bad = [0x0, 0x9, 0xa, 0x1f, 0x7f, 0x85, 0x9f, 0x061c, 0x200e, 0x200f, 0x202a, 0x202e, 0x2066, 0x2069, 0xfeff];
    for (const c of bad) assert.equal(isStoredNameValid(`ab${cp(c)}`), false, c.toString(16));
  });

  test('U+061C を含む文字列は false（guidelines §4.4 V3 v1.7。T1b のレビュー SEC-03）', () => {
    assert.equal(isStoredNameValid(cp(0x061c)), false);
    assert.equal(isStoredNameValid(`山田${cp(0x061c)}太郎`), false);
    assert.equal(isStoredNameValid(`${cp(0x061b, 0x061d)}`), true); // 前後の文字は除く文字ではない
  });

  test('孤立した上位のサロゲートの直後の U+FEFF も見逃さない（false。T1b のレビュー SEC-01）', () => {
    const C = String.fromCharCode;
    assert.equal(isStoredNameValid(`a${C(0xd800, 0xfeff)}b`), false);
    assert.equal(isStoredNameValid(`a${C(0xdbff, 0xfeff)}`), false);
    assert.equal(isStoredNameValid(`a${C(0xd800, 0xfe0f)}b`), true); // 異体字セレクタは除く文字ではない
  });

  test('孤立したサロゲート・NFC でない列・空白の並び・NBSP は見ない（true）', () => {
    assert.equal(isStoredNameValid(`a${String.fromCharCode(0xd800)}`), true);
    assert.equal(isStoredNameValid(`e${cp(0x301)}`), true);
    assert.equal(isStoredNameValid(`  a  ${cp(0xa0)}`), true);
  });

  test('文字列でない値は false（投げない）', () => {
    for (const v of [null, undefined, 1, {}, ['a'], new String('a')]) {
      assert.equal(isStoredNameValid(v), false, String(v));
    }
  });
});
