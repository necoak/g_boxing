// @ts-check
// tools/check_lex.mjs（ソースの静的検査の字句の部分。T1_spec §1.4、AC-T1a-04）。T1a-3 ① で check.test.js から分けた（TL-03）。
// コメント・文字列・正規表現の見分けと、字句の読み違いで後ろの違反が消えないこと（lintFile で確かめる）を見る。
// T1a-3 ②: LINT-01 で JS の文字列を実行時の文字で数えるための形（cookJs・jsRuntimeView。AC-05）も見る。
// 期待の値は入力を見て手で書いたもの（式を計算し直さない）。

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lintFile } from '../../tools/check.mjs';
import { scanCss, stripHtmlComments } from '../../tools/check_html.mjs';
import {
  cookJs,
  isCookableTemplate,
  jsRuntimeView,
  literalValues,
  scanJs,
  subscriptKeys,
  tsDirectives,
} from '../../tools/check_lex.mjs';

const FIXTURES = fileURLToPath(new URL('./fixtures/check/', import.meta.url));

/** @param {string} name fixtures/check の下の名前 */
const fixture = (name) => readFileSync(path.join(FIXTURES, name), 'utf8');

/**
 * 入力を virtualPath のファイルとして検査し、「規則:行」を行・規則の順に並べて返す。
 * @param {string} virtualPath
 * @param {string} text
 * @returns {string[]}
 */
const hits = (virtualPath, text) =>
  lintFile(virtualPath, text)
    .sort((a, b) => a.line - b.line || a.rule.localeCompare(b.rule))
    .map((f) => `${f.rule}:${f.line}`);

describe('check: 字句（コメント・文字列・正規表現の見分け）', () => {
  test('正規表現の中の引用符と "//" は文字列・コメントにしない。わり算は正規表現にしない', () => {
    const src = 'const r = /\'"\\/\\//g; // コメント\nx = a / b / c;';
    const v = scanJs(src);
    assert.equal(v.code, 'const r = /\'"\\/\\//g;        \nx = a / b / c;');
    assert.equal(v.bare, 'const r = /      /g;        \nx = a / b / c;');
    assert.deepEqual(v.regexes, [{ start: 10, end: 19, flags: 'g' }]);
    assert.deepEqual(v.comments, [{ start: 21, end: 28, text: '// コメント' }]);
  });

  test('テンプレートの ${} の入れ子（中のオブジェクトの {} と、中のテンプレート）を追う', () => {
    const src = "s = `a${ {k: `b${c}`}.k }d` + '//x';";
    const v = scanJs(src);
    assert.equal(v.bare, "s = ` ${ {k: ` ${c}`}.k } ` + '   ';");
    assert.equal(v.code, src);
    assert.deepEqual(v.comments, []);
  });

  test('return の後の "/" は正規表現（[] の中の "/" で閉じない）、")" の後はわり算', () => {
    const v = scanJs('return /a[/]b/i.test(z) / 2;');
    assert.deepEqual(v.regexes, [{ start: 7, end: 15, flags: 'i' }]);
  });

  test('行の終わりまでに閉じない "/" は正規表現にしない（わり算とみなして読み進める）', () => {
    const src = 'x = /abc\ny = 1;';
    const v = scanJs(src);
    assert.deepEqual(v.regexes, []);
    assert.equal(v.code, src);
  });

  test('文字列の中の "//" はコメントにせず、コメントの中の引用符は文字列にしない', () => {
    const src = "a = '// x'; // 'y\nb = \"/* z */\";";
    const v = scanJs(src);
    assert.deepEqual(
      v.comments.map((c) => c.text),
      ["// 'y"],
    );
    assert.equal(v.code, "a = '// x';      \nb = \"/* z */\";");
    assert.equal(v.bare, "a = '    ';      \nb = \"       \";");
  });

  test('行のコメントは U+2028・U+2029 でも閉じる（JS の行の終わり。後ろは実行されるコード。SEC-05）', () => {
    const v = scanJs('// a\u2028b = 1; // c\u2029d = 2;');
    assert.deepEqual(
      v.comments.map((c) => c.text),
      ['// a', '// c'],
    );
    assert.equal(v.code, '    \u2028b = 1;     \u2029d = 2;');
  });

  test('テンプレートの中のエスケープした "`" と "${" は文字の部分のまま。for の条件の ")" の後の "/" は正規表現（BREAK-09）', () => {
    const t = scanJs('s = `a\\`b\\${c}`; d = 1;');
    assert.equal(t.bare, 's = `         `; d = 1;');
    assert.deepEqual(t.problems, []);
    const f = scanJs("for (const c of s) /'/.test(c);");
    assert.deepEqual(f.regexes, [{ start: 19, end: 22, flags: '' }]);
    assert.deepEqual(f.problems, []);
  });

  test('先頭の #! の行は空白にする', () => {
    const v = scanJs('#!/usr/bin/env node\n// @ts-check\n');
    assert.equal(v.code, `${' '.repeat(19)}\n${' '.repeat(12)}\n`);
    assert.deepEqual(
      v.comments.map((c) => c.text),
      ['// @ts-check'],
    );
  });

  test('どの入力でも、2 つの形は元と同じ長さで、改行の位置が変わらない（行番号がずれない）', () => {
    const names = [
      'lint01_bad.js',
      'lint05_bad.js',
      'lint06_bad.js',
      'lint09_bad.js',
      'lint13_good.js',
      'lint14_bad.js',
    ];
    for (const name of names) {
      const text = fixture(name);
      const v = scanJs(text);
      for (const view of [v.code, v.bare]) {
        assert.equal(view.length, text.length, name);
        assert.deepEqual(
          [...view.matchAll(/\n/g)].map((m) => m.index),
          [...text.matchAll(/\n/g)].map((m) => m.index),
          name,
        );
      }
    }
  });

  test('CSS: コメントを空白にし、bare では文字列の中も空白にする。HTML のコメントも空白にする', () => {
    const css = scanCss("a{b:url('x//y')}/* c:hover */");
    assert.equal(css.code, "a{b:url('x//y')}" + ' '.repeat(13));
    assert.equal(css.bare, "a{b:url('    ')}" + ' '.repeat(13));
    assert.equal(stripHtmlComments('<!-- a\nb -->c'), '      \n     c');
    // <!--> は 5 字、<!---> は 6 字、<!-- z --!> は 11 字、閉じないコメントは終わりまでの 9 字（SEC-01）
    assert.equal(
      stripHtmlComments('<!-->x<!--->y<!-- z --!>w<!-- 閉じない'),
      `${' '.repeat(5)}x${' '.repeat(6)}y${' '.repeat(11)}w${' '.repeat(9)}`,
    );
  });

  test('HTML のコメントは字句の規則どおりに読む: 属性値・RCDATA・script の中の "<!--" は始まりにしない（T1a-4 のレビュー SEC-02）', () => {
    // 期待は手で書いた（"<!-- y -->" は 10 字）
    assert.equal(stripHtmlComments('<a title="<!--">x</a><!-- y -->z'), `<a title="<!--">x</a>${' '.repeat(10)}z`);
    assert.equal(stripHtmlComments('</i title="<!--">x-->'), '</i title="<!--">x-->');
    assert.equal(stripHtmlComments('<title><!--</title>x-->'), '<title><!--</title>x-->');
    assert.equal(stripHtmlComments('<!x "<!--">x-->'), '<!x "<!--">x-->');
    assert.equal(stripHtmlComments('<script><!--<script></script>x</script>y-->'), '<script><!--<script></script>x</script>y-->');
    // T1a-3 までの読み方（どこの "<!--" もコメントの始まり）より隠す所を増やさない: 字句の規則では "<!--!>" の後も
    // コメントの続きだが、T1a-3 までの読み方では属性値の "<!--" から "<!--!>" の "--!>" までなので、両方に入る 6 字だけ
    assert.equal(stripHtmlComments('<a title="<!--"><!--!>x<i title="-->">'), `<a title="<!--">${' '.repeat(6)}x<i title="-->">`);
  });

  test('後置の ++・-- と "]" の後の "/" はわり算、ほかのオブジェクトの return などの名前の後もわり算（AC-02・BREAK-08）', () => {
    for (const src of [
      'const v = n++ / k + Math.random() / 2;',
      'const v = n-- / k + Math.random() / 2;',
      'const s = a[0] / 2 + w / 1;',
      'const q = o.return / b / c;',
    ]) {
      const v = scanJs(src);
      assert.deepEqual(v.regexes, [], src);
      assert.equal(v.bare, src, src);
    }
    assert.deepEqual(scanJs('x = ++/a/.lastIndex;').regexes, [{ start: 6, end: 9, flags: '' }]);
  });

  test('if・while の条件の ")" の後の "/" は正規表現、呼び出しの ")" の後はわり算（BREAK-08・SEC-07）', () => {
    const v = scanJs("if (ok) /[/*]/.test(s);\nwhile (x) /'/.test(s) && '//';\nf(a) / 2 / 3;");
    assert.deepEqual(v.regexes, [
      { start: 8, end: 14, flags: '' },
      { start: 34, end: 37, flags: '' },
    ]);
    assert.deepEqual(v.comments, []);
    assert.deepEqual(v.problems, []);
  });

  test('識別子の \\u エスケープは復号して見る（元と同じ長さになるよう後ろを空白で埋める。SEC-07）', () => {
    const v = scanJs('el.\\u0069nnerHTML = s; M.\\u{72}andom();');
    assert.equal(v.code, 'el.innerHTML      = s; M.random     ();');
    assert.equal(v.bare, v.code);
  });

  test('閉じないブロックのコメント・文字列・テンプレートは problems に出す（黙って後ろを空白にしない。BREAK-08）', () => {
    assert.deepEqual(
      scanJs('a = 1; /* x\nfetch(u);').problems.map((p) => p.index),
      [7],
    );
    assert.deepEqual(
      scanJs("a = 'x\nb;").problems.map((p) => p.index),
      [4],
    );
    assert.deepEqual(
      scanJs('a = `x').problems.map((p) => p.index),
      [4],
    );
    assert.deepEqual(scanJs('a = 1; /* x */ b = `${c}`;').problems, []);
  });

  test('字句の読み違いで後ろの違反が消えない（lintFile で確かめる。AC-02・BREAK-08・SEC-07）', () => {
    /** @type {[string, string, string[]][]} 検査するパス・2 行目からの本文・期待 */
    const cases = [
      ['src/core/x.js', 'const r = (i++ / n) * Math.random() / 3;\n', ['LINT-08:2']],
      ['src/core/x.js', 'let a = 1;\na++ / 2; const r = Math.random() / 3;\n', ['LINT-08:3']],
      ['src/core/x.js', 'const p = i++ / n + `/${k}`;\nconst r = Math.random();\nconst t = Date.now();\n', ['LINT-08:3', 'LINT-08:4']],
      ['src/core/x.js', 'const s = a[0] / 2; const w = window / 1;\n', ['LINT-08:2']],
      ['src/ui/x.js', 'const p = i-- / n; eval(s); const q = 1 / 2;\n', ['LINT-10:2']],
      ['src/ui/x.js', 'const p = i++ / n; console.log(p) / 2;\n', ['LINT-11:2']],
      ['src/ui/x.js', "if (s) /'/.test(s) && '//'; el.innerHTML = s;\n", ['LINT-09:2']],
      ['src/ui/x.js', 'el.\\u0069nnerHTML = s;\n', ['LINT-09:2']],
      ['src/app/x.js', 'if (ok) /[/*]/.test(s);\nfetch(u);\n', ['LINT-01:3']],
      ['src/app/x.js', 'const p = i++ / n + "/" + k; const u = "https://evil.example/a";\n', ['LINT-01:2']],
      ['src/app/x.js', 'a = 1; /* 閉じない\nfetch(u);\n', ['LINT-14:2']],
      // 行のコメントの後の U+2028・U+2029 から後ろは実行されるコード（SEC-05）
      ['src/ui/x.js', '// c\u2028el.innerHTML = s;\n', ['LINT-09:2']],
      ['src/core/x.js', '// c\u2029export const r = Math.random();\n', ['LINT-08:2']],
      ['src/ui/x.js', '// c\u2028eval(s);\n', ['LINT-10:2']],
      // テンプレートの中のエスケープ（"`"・"${"）と、for の条件の後の正規表現（BREAK-09）
      ['src/app/x.js', 'const s = `a\\`b\\${c}`; fetch(u);\n', ['LINT-01:2']],
      ['src/app/x.js', "for (const c of s) /'/.test(c);\nfetch(u);\n", ['LINT-01:3']],
      // "}" の後の "/" を正規表現と読み違えても、中の本物のコードの API・入口は数える（BREAK-02・SEC-01）
      ['src/app/x.js', 'export const v = function () {} / 1 + fetch(u) / 1;\n', ['LINT-01:2']],
      [
        'src/app/x.js',
        "x = {} / 1, new RTCPeerConnection({ iceServers: [{ urls: 'turn:evil.example:3478' }] }), 2 / 1;\n",
        ['LINT-01:2', 'LINT-01:2'],
      ],
      // スプレッドの "..." の後のテンプレートはタグ無し（実行時の文字で数える。SEC-04）
      ['src/app/x.js', 'export const u = [...`https\\x3a//evil.example`].join("");\n', ['LINT-01:2']],
    ];
    for (const [rel, body, expected] of cases) assert.deepEqual(hits(rel, `// @ts-check\n${body}`), expected, body);
  });
});

describe('check: 実行時の文字（cookJs・jsRuntimeView。LINT-01 の AC-05。T1a-3 ②）', () => {
  test('cookJs: 1 文字のエスケープ・\\xHH・\\uHHHH・\\u{…}・古い 8 進・行の継続・知らない 1 文字・CR を JS と同じに戻す', () => {
    /** @type {[string, string][]} 書いたとおりの中身・実行時の文字 */
    const cases = [
      [String.raw`a\nb\tc`, 'a\nb\tc'],
      [String.raw`\x41\u0042\u{43}\u{1F600}`, 'ABC\u{1F600}'],
      [String.raw`\101\0\08`, 'A\u0000\u00008'],
      ['a\\\nb', 'ab'],
      ['a\\\r\nb', 'ab'],
      ['a\\\u2028b', 'ab'],
      [String.raw`\e\'\\`, "e'\\"],
      ['a\r\nb\rc', 'a\nb\nc'],
      // レビューの指摘の分（BREAK-05）: 大文字の 16 進、"\" と U+2029、1 文字のエスケープの残り、古い 8 進の 4〜7、\u{…} の上限
      [String.raw`\x5C\x5c\u005C\u005c`, '\\\\\\\\'],
      ['a\\\u2029b', 'ab'],
      [String.raw`\b\f\v\r`, '\b\f\v\r'],
      ['\\47\\400\\7', "' 0\u0007"],
      ['\\u{10FFFF}\\u{110000}', '\u{10FFFF}u{110000}'],
    ];
    for (const [raw, expected] of cases) assert.equal(cookJs(raw).text, expected, raw);
    assert.deepEqual(cookJs(String.raw`a\x41b`).from, [0, 1, 5]);
  });

  test('jsRuntimeView: 長さは元と同じ。文字列は実行時の文字を前に詰めて空白で埋め、正規表現の中身は空白、タグ付きは書いたとおり', () => {
    /** @type {[string, string][]} */
    const cases = [
      ["const a = 'https\\x3a//e';", "const a = 'https://e'   ;"],
      ['r = /\\/\\/x/g;', 'r = /     /g;'],
      ['t = String.raw`\\\\x`;', 't = String.raw`\\\\x`;'],
      ['u = `\\x2f${a}\\x2f`;', 'u = `/   ${a}/`   ;'],
      ['/* //x */ b = "\\\\\\\\h";', '          b = "\\\\h"  ;'],
    ];
    for (const [src, expected] of cases) {
      const { text } = jsRuntimeView(src);
      assert.equal(text, expected, src);
      assert.equal(text.length, src.length, src);
    }
    // withRegex は正規表現の中身を残した同じ形（API・入口の行を当てる。BREAK-02・SEC-01）
    const both = jsRuntimeView("r = /a/; s = '\\x41';");
    assert.equal(both.withRegex, "r = /a/; s = 'A'   ;");
    assert.equal(both.text, "r = / /; s = 'A'   ;");
  });

  test('タグの見分け: 名前・")"・"]"・"`" の後のテンプレートはタグ付き、return・typeof・"="・"("・if の条件の ")" の後はタグ無し', () => {
    /** @type {[string, boolean[]][]} */
    const cases = [
      ['f`a`; o.g`b`; h()`c`; a[0]`d`;', [true, true, true, true]],
      ['x = `a`; return `b`; typeof `c`; f(`d`);', [false, false, false, false]],
      ['f`a${`b`}c`;', [true, false, true]],
      ['if (x) `a`; while (y) `b`; g(x)`c`;', [false, false, true]],
      // キーワードの後はタグ無し、テンプレートの直後はタグ付き（BREAK-04）、スプレッドの後はタグ無し（SEC-04）
      ['a = await `x`; b = yield `y`; c = void `z`; throw `t`;', [false, false, false, false]],
      ['switch (k) { case `a`: break; } if (a) x; else `b`; do `c`; while (0);', [false, false, false]],
      ['k in `a`; for (const c of `bc`) f(c); x instanceof `d`;', [false, false, false]],
      ['delete `e`; new `f`;', [false, false]],
      ['export default `d`; class A extends `e` {}', [false, false]],
      ['f`a``b`; g`c``d``e`;', [true, true, true, true, true]],
      ['[...`a`]; g(...`b`); o.h`c`;', [false, false, true]],
    ];
    for (const [src, expected] of cases) assert.deepEqual(scanJs(src).literals.map((l) => l.isTagged), expected, src);
  });

  test('toSource: 行の継続を含む文字列の後も行番号がずれず、2 行目から始まる URL はその行で数える（lintFile で確かめる）', () => {
    const continued = "// @ts-check\na = '\\x2f\\\n\\x2fevil';\nfetch(u);\n";
    assert.deepEqual(hits('src/app/x.js', continued), ['LINT-01:2', 'LINT-01:4']);
    assert.deepEqual(hits('src/app/x.js', "// @ts-check\na = '\\\n//evil';\n"), ['LINT-01:3']);
    assert.equal(jsRuntimeView("a = 'x\\\n//e';").toSource(6), 8);
  });
});

describe('check: T1a-4 ② の字句の部品（添字・戻せるテンプレート・正規表現を残した形・tsc の指示）', () => {
  test('subscriptKeys: "/" ならわり算と読む位置の "[" と "?.[" だけが添字。キーは引用符とタグの無いテンプレートの戻した値', () => {
    const keys = (/** @type {string} */ src) => subscriptKeys(scanJs(src)).map((s) => s.key);
    assert.deepEqual(keys("o['a']; p?.['b']; q[`c`]; r[k]; s['a' + b]; t[`d${e}`];"), ['a', 'b', 'c', null, null, null]);
    // 配列のリテラル（"="・return・of・if の条件の後）は添字ではない。呼び出しの ")" と文字列の後は添字
    assert.deepEqual(keys("x = ['m']; return ['n']; for (const k of ['o']) {} if (y) ['p']; f() ['q']; 'r'['s'];"), ['q', 's']);
    assert.deepEqual(keys(String.raw`o['ho\x73t']; o[ "con\u{73}tructor" ];`), ['host', 'constructor']);
    assert.deepEqual(subscriptKeys(scanJs("o['a'] = 1; o[ 'b' ];")), [
      { start: 1, end: 6, key: 'a' },
      { start: 13, end: 20, key: 'b' },
    ]);
  });

  test('isCookableTemplate: タグ付きで戻せない字句（\\xZZ・\\u{110000}・\\1〜\\9・数字の続く \\0・壊れた \\u）を見分ける', () => {
    const u4 = `${String.fromCharCode(92)}u0041`; // "\" と u0041（4 桁の \u の形）
    for (const raw of [String.raw`abc`, String.raw`\x41`, u4, String.raw`\u{41}`, String.raw`\0`, String.raw`\\1`]) {
      assert.equal(isCookableTemplate(raw), true, raw);
    }
    for (const raw of [String.raw`\xZZ`, String.raw`\u{110000}`, String.raw`\1`, String.raw`\01`, String.raw`\u12`]) {
      assert.equal(isCookableTemplate(raw), false, raw);
    }
  });

  test('literalValues は文字列とタグの無いテンプレートの戻した値（タグ付きは含めない）。bareKeepRegex は正規表現の中身だけを残す', () => {
    const v = scanJs(String.raw`a = 'x\x41'; t${'`'}raw${'`'}; b = ${'`'}y${'${z}'}w${'`'};`);
    assert.deepEqual(literalValues(v).map((l) => l.value), ['xA', 'y', 'w']);
    const r = scanJs("r = /a'b/; s = 'c'; // d");
    assert.equal(r.bare, "r = /   /; s = ' ';     ");
    assert.equal(r.bareKeepRegex, "r = /a'b/; s = ' ';     ");
    assert.deepEqual(r.subscripts, []);
  });

  test('tsDirectives: 行のコメントの先頭とブロックのコメントの行の先頭の指示だけ（文の中の名前は数えない）', () => {
    const src = '// @ts-nocheck\n/**\n * @ts-expect-error\n */\nx; // 注: @ts-ignore は使わない\n/// @ts-ignore\n';
    const lines = (/** @type {'ts-ignore' | 'ts-nocheck' | 'ts-expect-error'} */ name) =>
      tsDirectives(scanJs(src).comments, name).map((at) => src.slice(0, at).split('\n').length);
    assert.deepEqual(lines('ts-nocheck'), [1]);
    assert.deepEqual(lines('ts-expect-error'), [3]);
    assert.deepEqual(lines('ts-ignore'), [6]);
  });
});
