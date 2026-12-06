// @ts-check
// T1a-5a の網（T1_spec §1.1 の T1a-5a、AC-T1a-18）のソースの側: lintFile に落ちる入力と通る入力を 1 つずつ渡し、規則・行・
// 文言と件数を完全に一致で確かめる。期待は入力を見て手で書いた（tools/check*.mjs の定数から作らない）。入力の前に
// "// @ts-check" の行を付けるので、1 行の入力は 2 行目になる。
// ⓪ DEF-005（T1a-4 で緩んだ所）: src の .html の LINT-01・05・09 を、今の読み方と T1a-3 までの読み方の和で当てる。
//   CSP が止めない meta refresh は、字句の規則で読んだタグの属性でも見る。
// ① SEC-01: src の .js の "/// <reference" の指示は LINT-14。.d.ts は check_tsc.test.js の tsc の網、dist の側は
//   check_dist_nets.test.js。

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { lintFile } from '../../tools/check.mjs';

/**
 * 入力を virtualPath のファイルとして検査し、「規則:行:文言」を lintFile の順で返す。
 * @param {string} virtualPath
 * @param {string | string[]} input 1 行（2 行目になる）か、行の並び
 * @returns {string[]}
 */
const details = (virtualPath, input) =>
  lintFile(virtualPath, ['// @ts-check', ...[input].flat(), ''].join('\n')).map(
    (f) => `${f.rule}:${f.line}:${f.message}`,
  );

/** 期待の文言（手で書いた）。 */
const EVENT_ATTR = 'LINT-09:2:インラインのイベント属性';
const META_REFRESH = 'LINT-01:2:外部へ出る API・入口がある: <meta http-equiv="refresh"';
const LINK_PRECONNECT = 'LINT-01:2:外部へ出る API・入口がある: <link rel=preconnect 等';
const A_HREF_HTTP = 'LINT-01:2:外部へ出る API・入口がある: <a href="http';
const REFERENCE = '/// <reference の指示がある（tsc に lib・types・ファイルを足して、型の網を外す。T1a-5a の SEC-01）';

describe('T1a-5a ⓪（AC-T1a-18。DEF-005）: src の .html は、今の読み方と T1a-3 までの読み方の和で当てる', () => {
  test('LINT-09: 属性値の中に閉じたコメントがあるタグのイベント属性は、どの閉じ方・引用符でも 1 件', () => {
    for (const input of [
      '<a title="x<!--y-->" onclick="x()">a</a>',
      '<div title="a<!--b-->c" onmouseover="x()"></div>',
      '<a title="x<!--y--!>" onclick="x()">a</a>',
      `<a title='x<!--y-->' onclick="x()">a</a>`,
      '<a title="<!-- y -->" onclick="x()">a</a>',
      '<a title="x<!---->" onclick="x()">a</a>',
      // 2 つの属性値にまたがるコメント
      '<a title="x<!--y" data-a="z-->" onclick="x()">a</a>',
    ]) {
      assert.deepEqual(details('src/index.html', input), [EVENT_ATTR], input);
    }
  });

  test('LINT-01: 属性値の中に閉じたコメントがあるタグの入口（link rel・meta refresh〔大文字も〕）は、入口の行の文で 1 件', () => {
    /** @type {[string, string[]][]} 入力・期待（手で書いた） */
    const cases = [
      ['<link title="x<!--y-->" rel="preconnect" href="#a">', [LINK_PRECONNECT]],
      ['<meta title="x<!--y-->" http-equiv="refresh" content="0">', [META_REFRESH]],
      ['<meta title="x<!--y-->" http-equiv="REFRESH" content="3600;url=./x">', [META_REFRESH]],
    ];
    for (const [input, expected] of cases) assert.deepEqual(details('src/index.html', input), expected, input);
  });

  test('LINT-01: 属性値の中に閉じたコメントがある a の外の URL は、入口の行と URL の行の 2 件（T1a-4 は URL の 1 件だけ）', () => {
    assert.deepEqual(details('src/index.html', '<a title="x<!--y-->" href="http://evil.example/">a</a>'), [
      A_HREF_HTTP,
      'LINT-01:2:外部 URL がある: http://evil.example/',
    ]);
  });

  test('LINT-05: 属性値の中に閉じたコメントがある style の中の :hover も、和で 1 件（4833723 で落ちた形）', () => {
    assert.deepEqual(details('src/index.html', '<style title="x<!--y-->">a:hover { color: red; }</style>'), [
      'LINT-05:2:@media (hover: hover) の外の :hover',
    ]);
  });

  test('LINT-05: 和の今の読み方の側。style の中の "<!--" と、title・textarea の中の "<!--" の後の :hover は 1 件（T1a-4 で落ちた形）', () => {
    // T1a-3 までの読み方は "<!--" から後（閉じが無ければ終わりまで）を空白にして 0 件、今の読み方は style・title・textarea の
    // 中の "<!--" をコメントの始まりにしないので 1 件。和の片側（T1a-3 までの読み方だけ）に戻すと落ちる（BREAK-01）
    for (const input of [
      '<style><!-- a:hover { color: red; } --></style>',
      '<style>/* <!-- */ a:hover { color: red; }</style>',
      '<title><!--</title><style>a:hover { color: red; }</style>',
      '<textarea><!--</textarea><style>a:hover { color: red; }</style>',
    ]) {
      assert.deepEqual(details('src/index.html', input), ['LINT-05:2:@media (hover: hover) の外の :hover'], input);
    }
  });

  test('タグの読み: 属性値に ">" がある meta refresh も 1 件（行の正規表現は ">" を越えない。4833723 でも T1a-4 でも通った形）', () => {
    assert.deepEqual(details('src/index.html', '<meta title=">" http-equiv="refresh" content="0">'), [META_REFRESH]);
  });

  test('タグの読み: http-equiv の値は文字参照を戻し、前後の ASCII の空白を除き、大文字・小文字を区別せずに refresh と比べる', () => {
    for (const input of [
      '<meta title=">" http-equiv="&#114;efresh" content="0">',
      '<meta title=">" http-equiv=" ReFresh&#9;" content="0">',
      "<meta title='>' http-equiv=refresh content=0>",
      '<META TITLE=">" HTTP-EQUIV="refresh" content="0">',
    ]) {
      assert.deepEqual(details('src/index.html', input), [META_REFRESH], input);
    }
    // ASCII の外の空白（&nbsp;）は除かない（ブラウザも refresh と読まない）。refresh で始まる別の値も refresh ではない
    for (const input of [
      '<meta title=">" http-equiv="&nbsp;refresh" content="0">',
      '<meta title=">" http-equiv="refreshx" content="0">',
      '<meta title=">" http-equiv content="0">',
      '<meta title=">" name="refresh" content="0">',
    ]) {
      assert.deepEqual(details('src/index.html', input), [], input);
    }
  });

  test('1 つのタグで 1 件: 行の正規表現・タグの読み・2 つの読み方のどれで当たっても同じ位置なので 1 件、タグが 2 つなら 2 件', () => {
    assert.deepEqual(details('src/index.html', '<meta http-equiv="refresh" content="0">'), [META_REFRESH]);
    assert.deepEqual(details('src/index.html', '<meta title="x<!--y-->" http-equiv="&#114;efresh" content="0">'), [
      META_REFRESH,
    ]);
    const twoTags = '<meta title=">" http-equiv="refresh"><meta title=">" http-equiv="refresh">';
    assert.deepEqual(details('src/index.html', twoTags), [META_REFRESH, META_REFRESH]);
  });

  test('和は行と文言ごとに当たりの多い読み方の当たり: 同じ行の同じ誤りを違う位置に数えても 2 件にせず、どちらの読み方より減らさない', () => {
    // "<!--!>" の後の a: T1a-3 までの読み方は 1 つ目の <a から、今の読み方は 2 つ目の <a から入口の行が当たる（位置は違うが
    // 同じ行の同じ文言なので 1 件。check_nets.test.js の SEC-02 の期待と同じ）
    assert.deepEqual(details('src/index.html', '<a title="<!--"><!--!><a href="https://evil.example">x</a><i title="-->">'), [
      A_HREF_HTTP,
      'LINT-01:2:外部 URL がある: https://evil.example',
    ]);
    // 1 行に 2 つのタグ: T1a-3 までの読み方は 2 件、今の読み方は 1 件 → 2 件（「同じ行に同じ文言があれば足さない」では 1 件に減る）
    for (const input of [
      '<a onclick="x()"><a title="x<!--y-->" onclick="x()">',
      '<a title="x<!--y-->" onclick="x()"><a onclick="x()">',
    ]) {
      assert.deepEqual(details('src/index.html', input), [EVENT_ATTR, EVENT_ATTR], input);
    }
    // 逆に今の読み方が多い形: T1a-3 までの読み方は style の中の "<!--" から終わりまでを隠して 0 件、今の読み方は 2 件 → 2 件
    assert.deepEqual(details('src/index.html', '<style>/* <!-- */</style><a onclick="x()">a</a><b onclick="y()">b</b>'), [
      EVENT_ATTR,
      EVENT_ATTR,
    ]);
    // 違う行は別に数える（T1a-3 までの読み方は 2 行目の <a から、今の読み方は 3 行目の <a から当たる。誤検知の側）
    assert.deepEqual(details('src/index.html', ['<a title="<!--">', '<!--!><a href="https://evil.example">x</a><i title="-->">']), [
      A_HREF_HTTP,
      'LINT-01:3:外部へ出る API・入口がある: <a href="http',
      'LINT-01:3:外部 URL がある: https://evil.example',
    ]);
  });

  test('通る: 属性値の中に閉じたコメントがあっても入口・イベント属性の無いタグと、本当のコメントの中は誤り 0 件', () => {
    for (const input of [
      '<a title="x<!--y-->" href="#top">a</a>',
      '<p title="a<!--b-->c">x</p>',
      '<!-- <a onclick="x()"> --><p>x</p>',
      '<meta name="description" title="x<!--y-->" content="z">',
      // 本当のコメントの中の meta refresh（src の .html は、コメントを空白にした形をタグの読みに渡すので当てない）
      '<!-- <meta http-equiv="refresh" content="0"> --><p>x</p>',
      '<!-- <meta title=">" http-equiv="refresh" content="0"> --><p>x</p>',
      // 閉じのタグの属性はブラウザが捨てる
      '</meta title=">" http-equiv="refresh">',
    ]) {
      assert.deepEqual(details('src/index.html', input), [], input);
    }
  });

  test('通る: タグの読みは名前が meta のタグだけ。属性値に ">" がある link・div の http-equiv="refresh" は誤り 0 件', () => {
    // 行の正規表現は ">" を越えないので、当てるならタグの読みだけ。meta の外を当てると誤検知になる（BREAK-04）
    for (const input of [
      '<link title=">" http-equiv="refresh" content="0">',
      '<div title=">" http-equiv="refresh"></div>',
    ]) {
      assert.deepEqual(details('src/index.html', input), [], input);
    }
  });

  test('タグの読み: http-equiv が 2 つあり 2 つ目が refresh の meta も 1 件（開発者の決め。仕様には無く、ブラウザより広い）', () => {
    // ブラウザは最初の http-equiv（x）だけを使うので refresh にならない。道具は、どれか 1 つが refresh なら当てる（誤検知の側）。
    // 仕様に決まりは無いので、テックリードが「最初の 1 つ」に決めたら、この期待は [] に変わる（BREAK-04）
    assert.deepEqual(details('src/index.html', '<meta title=">" http-equiv="x" http-equiv="refresh">'), [META_REFRESH]);
  });
});

describe('T1a-5a ①（AC-T1a-18。SEC-01）: src の .js の "/// <reference" の指示は LINT-14', () => {
  test('純粋な層（src/core・*.calc.js）の 2 行目の lib・types・path の指示は、どれも LINT-14 が 1 件', () => {
    for (const virtualPath of ['src/core/x.js', 'src/platform/x.calc.js']) {
      for (const input of [
        '/// <reference lib="dom" />',
        '/// <reference types="node" />',
        '/// <reference path="./g.d.ts" />',
      ]) {
        assert.deepEqual(details(virtualPath, input), [`LINT-14:2:${REFERENCE}`], `${virtualPath}: ${input}`);
      }
    }
  });

  test('何行目でも、no-default-lib でも、src の純粋でない層（src/ui）でも、空白の無い・大文字の形でも 1 件', () => {
    assert.deepEqual(details('src/core/x.js', ['export const a = 1;', '', '/// <reference lib="dom" />']), [
      `LINT-14:4:${REFERENCE}`,
    ]);
    for (const input of [
      '/// <reference no-default-lib="true" />',
      '///<reference lib="dom" />',
      '/// <REFERENCE lib="dom" />',
    ]) {
      assert.deepEqual(details('src/core/x.js', input), [`LINT-14:2:${REFERENCE}`], input);
    }
    assert.deepEqual(details('src/ui/x.js', '/// <reference lib="dom" />'), [`LINT-14:2:${REFERENCE}`]);
  });

  test('通る: 文字列・テンプレート・ブロックのコメントの中の同じ字面と、ふつうの "///" の行のコメントは誤り 0 件', () => {
    for (const input of [
      `const s = '/// <reference lib="dom" />';`,
      'const t = `/// <reference types="node" />`;',
      '/* /// <reference lib="dom" /> */',
      '/// 3 本の斜線のふつうのコメント（reference の指示ではない）',
    ]) {
      assert.deepEqual(details('src/core/x.js', input), [], input);
    }
  });

  test('通る: 2 本の斜線の行のコメント（"// <reference"・"//<reference"）は reference の指示ではないので誤り 0 件', () => {
    // TypeScript が指示と読むのは "///" で始まる行のコメントだけ（BREAK-04）
    for (const input of ['// <reference lib="dom" />', '//<reference types="node" />']) {
      assert.deepEqual(details('src/core/x.js', input), [], input);
    }
  });

  test('src の外（tools・test）の .js・.mjs は対象の外（tsc の網は core の設定だけ）', () => {
    assert.deepEqual(details('tools/x.mjs', '/// <reference types="node" />'), []);
    assert.deepEqual(details('test/unit/x.test.js', '/// <reference types="node" />'), []);
  });
});
