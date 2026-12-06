// @ts-check
// T1a-4 ② の網（T1_spec §1.1 の T1a-4 ②、AC-T1a-17）の dist の側: 正しい dist を 1 回作り、インラインの script の本文（A・C・J）
// か HTML の部分（script と style の外。B・C）に入力を入れて、LINT-01 が落ちるか通るかを確かめる。JS の入力は、ソースの検査
// （lintFile）と同じ結論になることも見る。期待は入力を見て手で書いた（定数から作らない）。ソースの側は check_nets.test.js。
// T1a-5a ⓪（AC-T1a-18）の dist の meta refresh の 3 形もここ（ソースの側は check_t1a5a.test.js）。

import { before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from '../../tools/build.mjs';
import { sizeBudgetFor } from '../../tools/budget.mjs';
import { lintFile } from '../../tools/check.mjs';
import { checkDistHtml } from '../../tools/check_dist.mjs';
import { makeIcons } from '../../tools/icon.mjs';

/** 決まった buildTime（1970-01-02T00:00:00Z）。 */
const ENV = Object.freeze({ SOURCE_DATE_EPOCH: '86400' });
const BUDGET = sizeBudgetFor(1);
/** A のタグの関数（script の本文で、入力の前に置く）。 */
const ID = 'const id = (s) => s[0];';
const BT = '`';
/** スキームの無い "//evil.example" の文言（手で書いた）。 */
const SCHEMELESS_EVIL = 'プロトコル省略の外部 URL がある: //evil.example';

describe('T1a-4 ②（AC-T1a-17）: dist の LINT-01（script の本文の A・C・J、HTML の部分の B・C）', () => {
  /** @type {string} */
  let good;
  before(async () => {
    good = (await build({ env: ENV, icons: makeIcons() })).html;
  });

  /** @param {string} html @returns {string[]} LINT-01 の誤りの文言 */
  const errors = (html) =>
    checkDistHtml(html, { budget: BUDGET })
      .filter((f) => f.rule === 'LINT-01' && f.level === 'error')
      .map((f) => f.message);
  /** </body> の前に入れる。 @param {string} piece */
  const withBody = (piece) => {
    assert.ok(good.includes('</body>'), 'body の終わりが無い');
    return good.replace('</body>', () => `${piece}</body>`);
  };
  /** インラインの <script> の本文の終わりに JS を足す（ハッシュは合わなくなるが、LINT-01 だけを見る）。 @param {string} js */
  const withScript = (js) => {
    assert.ok(good.includes('})();</script>'), 'script の終わりが無い');
    return good.replace('</script>', () => `\n${js}\n</script>`);
  };
  /** @param {string} js @returns {string[]} 同じ JS をソースとして検査した LINT-01 の文言（重ねずに 1 つずつ） */
  const fromSource = (js) => [
    ...new Set(lintFile('src/app/x.js', `// @ts-check\n${js}\n`).filter((f) => f.rule === 'LINT-01').map((f) => f.message)),
  ];

  test('壊さなければ、今の dist は直した網でも LINT-01 に当たらない（script と style の外に文字参照は無い）', () => {
    assert.deepEqual(errors(good), []);
  });

  test('A・C・J: script の本文の落ちる入力は、ソースの検査と同じ文言で落ちる', () => {
    /** @type {[string, string[]][]} */
    const cases = [
      [`${ID}\nid${BT}\\x2f\\x2fevil.example${BT};`, ['プロトコル省略の外部 URL がある: //evil.example']],
      [`${ID}\nid${BT}\\x5c\\x5cevil.example${BT};`, ['プロトコル省略の外部 URL がある: \\\\evil.example']],
      [`${ID}\nid${BT}https\\x3a//evil.example${BT};`, ['外部 URL がある: https://evil.example']],
      [`String.raw${BT}\\x5c\\x5cevil.example${BT};`, ['プロトコル省略の外部 URL がある: \\\\evil.example']],
      ["const a = '/\\t/evil.example';", ['プロトコル省略の外部 URL がある: //evil.example']],
      ['const r = /https:\\/\\/evil.example\\/x/;', ['外部 URL がある: https://evil.example/x']],
      ['const r = /wss:\\/\\/evil.example/;', ['外部 URL がある: wss://evil.example']],
      ['const r = /fetch\\(/;', ['外部へ出る API・入口がある: fetch(']],
    ];
    for (const [js, expected] of cases) {
      assert.deepEqual(errors(withScript(js)), expected, js);
      assert.deepEqual(fromSource(js), expected, js);
    }
  });

  test('A・C・J: script の本文の通る入力（タグ付きの普通の文字・戻せない字句・TAB の無い文・"//" の正規表現）', () => {
    const cases = [
      `${ID}\nid${BT}hello${BT};`,
      `const r = String.raw${BT}\\d+${BT};`,
      `${ID}\nid${BT}\\xZZ${BT};`,
      `${ID}\nid${BT}\\u{110000}${BT};`,
      "const a = 'a\\tb';",
      'const r = /\\/\\//;',
      'const r = /^\\d+$/;',
    ];
    for (const js of cases) {
      assert.deepEqual(errors(withScript(js)), [], js);
      assert.deepEqual(fromSource(js), [], js);
    }
  });

  test('B・C: HTML の部分の文字参照を戻した形（数値・TAB）と、一覧の外の名前の参照は落ちる', () => {
    assert.deepEqual(errors(withBody('<p>&#x2f;&#x2f;evil.example</p>')), ['プロトコル省略の外部 URL がある: //evil.example']);
    assert.deepEqual(errors(withBody('<a href="/&#9;/evil.example">x</a>')), ['プロトコル省略の外部 URL がある: //evil.example']);
    assert.deepEqual(errors(withBody('<p>&frasl;</p>')), [
      '一覧の外の名前の文字参照がある: &frasl;（戻すのは HTML_NAMED_REFERENCES だけ）',
    ]);
  });

  test('B: 一覧の名前の参照・1 回だけ戻す形・";" の無い "&b=2"、style の中の "&:hover"（参照ではない）は通る', () => {
    const pieces = [
      '<p>&amp; &lt; &gt; &quot; &apos; &nbsp; &#65;</p>',
      '<p>&amp;#47;&amp;#47;evil.example</p>',
      '<a href="?a=1&b=2">x</a>',
      '<p>AT&T</p>',
      '<style>.a { &:hover { color: red; } }</style>',
    ];
    for (const piece of pieces) assert.deepEqual(errors(withBody(piece)), [], piece);
  });

  test('B: style の中身は文字参照を戻さない（BREAK-05。"&:hover" と違い、戻すと誤りになる入力）。範囲の外の数値の参照も通る', () => {
    const pieces = [
      '<style>a::after { content: "&frasl;"; }</style>',
      '<style>a::after { content: "&sol;&sol;x"; }</style>',
      '<p>&#x110000; &#0; &#xD800;</p>',
    ];
    for (const piece of pieces) assert.deepEqual(errors(withBody(piece)), [], piece);
  });

  test('B: 名前の参照の bsol・Tab・NewLine・colon も戻す（BREAK-03）。C: 引用符の無い属性値・単引用符の属性値も（BREAK-04）', () => {
    /** @type {[string, string[]][]} 入力・期待の文言（手で書いた） */
    const cases = [
      ['<a href="&bsol;&bsol;evil.example">x</a>', ['プロトコル省略の外部 URL がある: \\\\evil.example']],
      ['<a href="/&Tab;/evil.example">x</a>', [SCHEMELESS_EVIL]],
      ['<a href="/&NewLine;/evil.example">x</a>', [SCHEMELESS_EVIL]],
      ['<p>https&colon;&#x2f;&#x2f;evil.example</p>', ['外部 URL がある: https://evil.example']],
      ['<a href=/&#9;/evil.example>x</a>', [SCHEMELESS_EVIL]],
      ["<a href='/&#9;/evil.example'>x</a>", [SCHEMELESS_EVIL]],
    ];
    for (const [piece, expected] of cases) assert.deepEqual(errors(withBody(piece)), expected, piece);
  });

  test('SEC-02: 属性値・閉じのタグ・RCDATA・RAWTEXT の中の "<!--"・"<style>" などで、HTML の部分の範囲を読み違えない', () => {
    const pieces = [
      '<a title="<!--" href="&#47;&#47;evil.example">x</a>',
      '<a title="<!--" href="&#47;&#47;evil.example">x</a><i title="-->"></i>',
      `<a title='<!--' href="&#47;&#47;evil.example">x</a>`,
      '<a title="<style>" href="&#47;&#47;evil.example">x</a><style></style>',
      '<a title="<!--" href="/&#9;/evil.example">x</a>',
      '</i title="<!--"><a href="&#47;&#47;evil.example">x</a><i title="-->">',
      '<title><!--</title><a href="&#47;&#47;evil.example">x</a><i title="-->">',
      '<style><!--</style><a href="&#47;&#47;evil.example">x</a><i title="-->">',
      // スクリプトが動かないときの noscript（中身はタグ。属性値の中の "</noscript><style>" はブラウザには属性値のまま）
      '<noscript><a title="</noscript><style>"></a></noscript><a href="&#47;&#47;evil.example">x</a>',
      // "=" の前後の空白・属性の間に空白の無い形（C）
      '<a href = " /&#9;/evil.example">x</a>',
      '<a x="1"href=" /&#9;/evil.example">x</a>',
    ];
    for (const piece of pieces) assert.deepEqual(errors(withBody(piece)), [SCHEMELESS_EVIL], piece);
    assert.deepEqual(errors(withBody('<a title="<!--" href="&frasl;">x</a>')), [
      '一覧の外の名前の文字参照がある: &frasl;（戻すのは HTML_NAMED_REFERENCES だけ）',
    ]);
    const refresh = '<meta title="<!--" http-equiv="&#114;efresh" content="0;url=&#104;ttps&#58;&#47;&#47;evil.example/">';
    assert.deepEqual(errors(withBody(`${refresh}<i title="-->"></i>`)), [
      '外部へ出る API・入口がある: <meta http-equiv="refresh"',
      '外部 URL がある: https://evil.example/',
    ]);
    // 属性値の中の "<script>": SCRIPT_RE はそこから本文を切り出す（本文を字句に分けきれない誤りも出る）。字句の規則で
    // 読んだ script の外の形でも当てるので、href の URL も落ちる
    assert.ok(errors(withBody('<a title="<script>" href="&#47;&#47;evil.example">x</a><script></script>')).includes(SCHEMELESS_EVIL));
    // svg の中の style の中身はタグとして読まれる（meta は body の meta refresh になる）ので、svg から後は空白にしない
    assert.deepEqual(errors(withBody(`<svg><style>${refresh}</style></svg>`)), [
      '外部へ出る API・入口がある: <meta http-equiv="refresh"',
      '外部 URL がある: https://evil.example/',
    ]);
    assert.deepEqual(errors(withBody('<svg><![CDATA[ > <!-- ]]></svg><a href="&#47;&#47;evil.example">x</a><i title="-->">')), [
      SCHEMELESS_EVIL,
    ]);
  });

  test('T1a-5a ⓪（AC-T1a-18）: <body> の直後の、属性値にコメント・">" がある meta refresh は、タグの読みで 1 件', () => {
    assert.ok(good.includes('<body>'), 'body の始まりが無い');
    /** <body> の直後に入れる。 @param {string} piece */
    const afterBody = (piece) => good.replace('<body>', () => `<body>${piece}`);
    for (const piece of [
      '<meta title="x<!--y-->" http-equiv="refresh" content="0">',
      '<meta title="x<!--y-->" http-equiv="REFRESH" content="3600;url=./x">',
      '<meta title=">" http-equiv="refresh" content="0">',
    ]) {
      assert.deepEqual(errors(afterBody(piece)), ['外部へ出る API・入口がある: <meta http-equiv="refresh"'], piece);
    }
  });

  test('SEC-02: LINT-02 の head の検査は、T1a-3 までの読み方の誤りも出す（字句の規則どおりの読み方との和。通る形を作らない）', () => {
    /** @param {string} html @returns {string[]} LINT-02 の誤りの文言 */
    const lint02 = (html) =>
      checkDistHtml(html, { budget: BUDGET })
        .filter((f) => f.rule === 'LINT-02' && f.level === 'error')
        .map((f) => f.message);
    assert.ok(good.includes('<title>'), 'title が無い');
    // head の中の属性値の "<!--": T1a-3 までの読み方では </head> まで隠れて head が無い（今までどおりの誤り）
    assert.deepEqual(lint02(good.replace('<title>', () => '<a title="<!--"><title>')), ['<head> が無い']);
    assert.deepEqual(lint02(good), []);
  });
});
