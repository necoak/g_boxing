// @ts-check
// T1a-4 ② の網（T1_spec §1.1 の T1a-4 ②、AC-T1a-17）のソースの側: lintFile に落ちる入力と通る入力を 1 つずつ渡し、当たる
// 規則と行を確かめる。期待は入力を見て手で書いた（tools/check*.mjs の定数から作らない）。入力の前に "// @ts-check" の行を
// 付けるので、1 行の入力は 2 行目になる。dist の側は check_dist_nets.test.js、H の tsc の網は check_tsc.test.js、K の改行は
// check_eol.test.js にある。

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lintFile, listLintTargets } from '../../tools/check.mjs';
import { lintImportGraph } from '../../tools/check_graph.mjs';
import { REPO_ROOT } from './helpers.js';

const FIXTURES = fileURLToPath(new URL('./fixtures/check/', import.meta.url));

/** @param {string[]} lines @returns {string} 先頭に // @ts-check を付けた入力 */
const source = (lines) => ['// @ts-check', ...lines, ''].join('\n');

/**
 * 入力を virtualPath のファイルとして検査し、「規則:行」を行・規則の順に並べて返す。
 * @param {string} virtualPath
 * @param {string | string[]} input 1 行（2 行目になる）か、行の並び
 * @returns {string[]}
 */
const hits = (virtualPath, input) =>
  lintFile(virtualPath, source([input].flat()))
    .sort((a, b) => a.line - b.line || a.rule.localeCompare(b.rule))
    .map((f) => `${f.rule}:${f.line}`);

/** @param {string} virtualPath @param {string | string[]} input @returns {string[]} 文言（lintFile の順） */
const messages = (virtualPath, input) => lintFile(virtualPath, source([input].flat())).map((f) => f.message);

/** @param {string} virtualPath @param {string | string[]} input @returns {string[]} 「規則:行:文言」（lintFile の順） */
const details = (virtualPath, input) =>
  lintFile(virtualPath, source([input].flat())).map((f) => `${f.rule}:${f.line}:${f.message}`);

/** スキームの無い "//evil.example" の文言（B・C・SEC-02 の多くの入力の期待。手で書いた）。 */
const SCHEMELESS_EVIL = 'プロトコル省略の外部 URL がある: //evil.example';

/**
 * 入力と期待の組を 1 つずつ確かめる。
 * @param {string} virtualPath
 * @param {[string | string[], string[]][]} cases
 */
const expectHits = (virtualPath, cases) => {
  for (const [input, expected] of cases) assert.deepEqual(hits(virtualPath, input), expected, `${virtualPath}: ${input}`);
};

/** @param {string} virtualPath @param {(string | string[])[]} inputs 通る入力 */
const expectPass = (virtualPath, inputs) => expectHits(virtualPath, inputs.map((input) => [input, []]));

/** A のタグの関数（入力の 1 行目。当たりは 3 行目）。 */
const ID = 'const id = (s) => s[0];';

describe('T1a-4 ②（AC-T1a-17）: LINT-01 の A（タグ付きのテンプレート）・C（TAB・LF・CR）・J（正規表現の中）', () => {
  test('A: タグ付きのテンプレートは、書いたとおりの形と戻した形の両方に当てる（String.raw の中のエスケープも落ちる）', () => {
    expectHits('src/app/x.js', [
      [[ID, String.raw`id${'`'}\x2f\x2fevil.example${'`'};`], ['LINT-01:3']],
      [[ID, String.raw`id${'`'}\x5c\x5cevil.example${'`'};`], ['LINT-01:3']],
      [[ID, String.raw`id${'`'}https\x3a//evil.example${'`'};`], ['LINT-01:3']],
      [String.raw`String.raw${'`'}\\evil.example${'`'};`, ['LINT-01:2']],
      [String.raw`String.raw${'`'}\x5c\x5cevil.example${'`'};`, ['LINT-01:2']],
    ]);
    assert.deepEqual(messages('src/app/x.js', [ID, String.raw`id${'`'}\x2f\x2fevil.example${'`'};`]), [
      'プロトコル省略の外部 URL がある: //evil.example',
    ]);
    assert.deepEqual(messages('src/app/x.js', [ID, String.raw`id${'`'}https\x3a//evil.example${'`'};`]), [
      '外部 URL がある: https://evil.example',
    ]);
  });

  test('A: タグ付きの普通の文字・String.raw の \\d+・戻せない字句（\\xZZ・\\u{110000}）は通る（例外を出さない）', () => {
    expectPass('src/app/x.js', [
      [ID, 'id`hello`;'],
      [ID, String.raw`const r = String.raw${'`'}\d+${'`'};`],
      [ID, String.raw`id${'`'}\xZZ${'`'};`],
      [ID, String.raw`id${'`'}\u{110000}${'`'};`],
    ]);
  });

  test('C: JS の文字列の値から TAB・LF・CR を除いた形にも URL の行を当てる（リテラルごと）', () => {
    expectHits('src/app/x.js', [
      [String.raw`const a = '/\t/evil.example';`, ['LINT-01:2']],
      [String.raw`const a = '/\n/evil.example';`, ['LINT-01:2']],
      [String.raw`const a = '/\r/evil.example';`, ['LINT-01:2']],
      // 除く前の形で "//evil.example"（TAB の後）、除いた形で "https://evil.example" の 2 件
      [String.raw`const a = 'https:\t//evil.example';`, ['LINT-01:2', 'LINT-01:2']],
    ]);
    assert.deepEqual(messages('src/app/x.js', String.raw`const a = '/\t/evil.example';`), [
      'プロトコル省略の外部 URL がある: //evil.example',
    ]);
    expectPass('src/app/x.js', [String.raw`const a = 'a\tb';`, String.raw`const a = '1 行目\n2 行目';`]);
  });

  test('C: タグ付きのテンプレートは戻した値からも TAB を除く（書いたとおりの形にも A の形にも "//" が無い入力。BREAK-07）', () => {
    expectHits('src/app/x.js', [[[ID, String.raw`id${'`'}\x2f\t\x2fevil.example${'`'};`], ['LINT-01:3']]]);
    assert.deepEqual(messages('src/app/x.js', [ID, String.raw`id${'`'}\x2f\t\x2fevil.example${'`'};`]), [SCHEMELESS_EVIL]);
  });

  test('J: 正規表現の中の "\\/" を "/" と読み、スキーム付きの URL と API の行を当てる（"//ホスト" の行は当てない）', () => {
    expectHits('src/app/x.js', [
      [String.raw`const r = /https:\/\/evil.example\/x/;`, ['LINT-01:2']],
      [String.raw`const r = /wss:\/\/evil.example/;`, ['LINT-01:2']],
      [String.raw`const r = /fetch\(/;`, ['LINT-01:2']],
    ]);
    assert.deepEqual(messages('src/app/x.js', String.raw`const r = /fetch\(/;`), ['外部へ出る API・入口がある: fetch(']);
    expectPass('src/app/x.js', [String.raw`const r = /\/\//;`, String.raw`const r = /^\d+$/;`]);
  });
});

describe('T1a-4 ②（AC-T1a-17）: LINT-01 の B（HTML の文字参照）・C（属性値の TAB・LF・CR）', () => {
  test('B: src の .html は文字参照を戻した形にも当てる（数値・16 進・";" の無い形・大文字の X・名前の参照）', () => {
    expectHits('src/index.html', [
      ['<a href="&#47;&#47;evil.example/">', ['LINT-01:2']],
      ['<a href="&#x2f;&#x2f;evil.example">', ['LINT-01:2']],
      ['<img src="&sol;&sol;evil.example/x.png">', ['LINT-01:2']],
      // meta refresh の行と、戻した URL の行の 2 件
      ['<meta http-equiv="&#114;efresh" content="0;url=&#104;ttps&#58;&#47;&#47;evil.example">', ['LINT-01:2', 'LINT-01:2']],
      ['<p>&frasl;</p>', ['LINT-01:2']],
      ['<a href="&#47&#47evil.example">', ['LINT-01:2']],
      ['<a href="&#X2F;&#X2F;evil.example">', ['LINT-01:2']],
    ]);
    assert.deepEqual(messages('src/index.html', '<p>&frasl;</p>'), [
      '一覧の外の名前の文字参照がある: &frasl;（戻すのは HTML_NAMED_REFERENCES だけ）',
    ]);
    assert.deepEqual(messages('src/index.html', '<meta http-equiv="&#114;efresh" content="0;url=&#104;ttps&#58;&#47;&#47;evil.example">'), [
      '外部へ出る API・入口がある: <meta http-equiv="refresh"',
      '外部 URL がある: https://evil.example',
    ]);
  });

  test('B: 一覧の名前の参照・数値の参照・"#top"・1 回だけ戻す形・";" の無い "&b=2"・"AT&T" は通る', () => {
    expectPass('src/index.html', [
      '<p>&amp; &lt; &gt; &quot; &apos; &nbsp; &#65;</p>',
      '<a href="#top">上へ</a>',
      '<p>&amp;#47;&amp;#47;evil.example</p>',
      '<a href="?a=1&b=2">x</a>',
      '<p>AT&T</p>',
    ]);
  });

  test('B: 一覧の 18 個の名前の参照は、それぞれ決まった文字に戻す（文言で戻した文字を確かめる。AC-01・BREAK-03）', () => {
    const scheme = (/** @type {string} */ url) => `外部 URL がある: ${url}`;
    /** @type {[string, string[]][]} 入力・期待の文言（手で書いた） */
    const cases = [
      ['<a href="&sol;&sol;evil.example">x</a>', [SCHEMELESS_EVIL]],
      ['<a href="&bsol;&bsol;evil.example">x</a>', ['プロトコル省略の外部 URL がある: \\\\evil.example']],
      ['<a href="&sol;&sol;evil&period;example">x</a>', [SCHEMELESS_EVIL]],
      ['<a href="/&Tab;/evil.example">x</a>', [SCHEMELESS_EVIL]],
      ['<a href="/&NewLine;/evil.example">x</a>', [SCHEMELESS_EVIL]],
      ['<p>https&colon;evil.example</p>', [scheme('https:evil.example')]],
      ['<p>https&colon;&sol;&sol;evil.example&quest;a</p>', [scheme('https://evil.example?a')]],
      ['<p>https&colon;&sol;&sol;evil.example&num;a</p>', [scheme('https://evil.example#a')]],
      ['<p>https&colon;&sol;&sol;user&commat;evil.example</p>', [scheme('https://user@evil.example')]],
      ['<p>https&colon;&sol;&sol;evil.example/?a&equals;1</p>', [scheme('https://evil.example/?a=1')]],
      ['<p>https&colon;&sol;&sol;evil.example/&lpar;a</p>', [scheme('https://evil.example/(a')]],
      ['<p>https&colon;&sol;&sol;evil.example/?a=1&amp;b=2</p>', [scheme('https://evil.example/?a=1&b=2')]],
      // URL の形の終わりになる文字（")"・"<"・">"・'"'・"'"・NBSP）に戻すもの
      ['<p>https&colon;&sol;&sol;evil.example/a&rpar;b</p>', [scheme('https://evil.example/a')]],
      ['<p>https&colon;&sol;&sol;evil.example/a&lt;b</p>', [scheme('https://evil.example/a')]],
      ['<p>https&colon;&sol;&sol;evil.example/a&gt;b</p>', [scheme('https://evil.example/a')]],
      ['<p>https&colon;&sol;&sol;evil.example/a&quot;b</p>', [scheme('https://evil.example/a')]],
      ['<p>https&colon;&sol;&sol;evil.example/a&apos;b</p>', [scheme('https://evil.example/a')]],
      ['<p>https&colon;&sol;&sol;evil.example/a&nbsp;b</p>', [scheme('https://evil.example/a')]],
    ];
    for (const [input, expected] of cases) assert.deepEqual(messages('src/index.html', input), expected, input);
  });

  test('B: 範囲の外・0・サロゲートの数値の参照は例外を出さずに通る。&period;・&commat; だけの文も通る（BREAK-03）', () => {
    expectPass('src/index.html', [
      '<p>&#x110000;</p>',
      '<p>&#1114112;</p>',
      '<p>&#0;</p>',
      '<p>&#xD800;</p>',
      '<p>a&period;b&commat;c</p>',
    ]);
  });

  test('B: <script>・<style> の中身は文字参照を戻さない（BREAK-05。&:hover は参照の字面でないので、戻しても戻さなくても通る）', () => {
    expectPass('src/index.html', [
      '<style>a::after { content: "&frasl;"; }</style>',
      '<style>a::after { content: "&sol;&sol;x"; }</style>',
      "<script>const a = '&#47;&#47;x';</script>",
    ]);
  });

  test('C: HTML の属性値は、文字参照を戻してから TAB・LF・CR を除いた形にも URL の行を当てる', () => {
    expectHits('src/index.html', [['<a href="/&#9;/evil.example">x</a>', ['LINT-01:2']]]);
    assert.deepEqual(messages('src/index.html', '<a href="/&#9;/evil.example">x</a>'), [
      'プロトコル省略の外部 URL がある: //evil.example',
    ]);
  });

  test('C: 引用符の無い属性値と単引用符の属性値も（BREAK-04）。どの "<" からもタグを字句の規則どおりに読んで属性値を取る', () => {
    for (const input of [
      '<a href=/&#9;/evil.example>x</a>',
      "<a href='/&#9;/evil.example'>x</a>",
      // 属性の名前の中の '"'（引用符は "=" の後でだけ値を始める。どこの引用符も値の始まりと読むと href を取りこぼす）。
      // 引用符の値は先頭に空白を置く（引用符の無い値と読み違えると空白で切れて当たらない。URL の解析は先頭の空白を除く）
      '<a x"y href=/&#9;/evil.example>x</a>',
      `<a x"y href=' /&#9;/evil.example'>x</a>`,
      '<a x"y href=" /&#9;/evil.example">x</a>',
      // "=" の前後の空白・属性の間に空白の無い形
      '<a href = " /&#9;/evil.example">x</a>',
      '<a href\t=\n/&#9;/evil.example>x</a>',
      '<a x="1"href=" /&#9;/evil.example">x</a>',
      // noscript の中（スクリプトが動かないときはタグ）も読む
      '<noscript><a href=/&#9;/evil.example>x</a></noscript>',
      "<noscript><a href='/&#9;/evil.example'>x</a></noscript>",
      '<noscript><a href="/&#9;/evil.example">x</a></noscript>',
    ]) {
      assert.deepEqual(details('src/index.html', input), [`LINT-01:2:${SCHEMELESS_EVIL}`], input);
    }
  });
});

describe('T1a-4 のレビュー SEC-02: src の .html のコメント・script・style の範囲は、HTML の字句の規則どおりに読む', () => {
  test('属性値・閉じのタグ・偽のコメント・RCDATA・RAWTEXT・script の中の "<!--" などは、コメントや要素の始まりにしない', () => {
    for (const input of [
      '<a title="<!--" href="&#47;&#47;evil.example">x</a>',
      '<a title="<!--" href="&#47;&#47;evil.example">x</a><i title="-->"></i>',
      `<a title='<!--' href="&#47;&#47;evil.example">x</a>`,
      '<a x=y" title="<!--" href="&#47;&#47;evil.example">x</a>',
      '<a title="<style>" href="&#47;&#47;evil.example">x</a><style></style>',
      '<a title="<script>" href="&#47;&#47;evil.example">x</a><script></script>',
      '<a title="<!--" href="/&#9;/evil.example">x</a>',
      '</i title="<!--"><a href="&#47;&#47;evil.example">x</a><i title="-->">',
      '<!x "<!--"><a href="&#47;&#47;evil.example">x</a><i title="-->">',
      '<?x "<!--"?><a href="&#47;&#47;evil.example">x</a><i title="-->">',
      '<title><!--</title><a href="&#47;&#47;evil.example">x</a><i title="-->">',
      '<textarea><!--</textarea><a href="&#47;&#47;evil.example">x</a><i title="-->">',
      '<style><!--</style><a href="&#47;&#47;evil.example">x</a><i title="-->">',
      // script の中の "<!--" の後の "<script" から次の "</script" までは、script の終わりにならない（double escaped）
      '<script><!--<script></script><!--</script><a href="&#47;&#47;evil.example">x</a><i title="-->">',
    ]) {
      assert.deepEqual(details('src/index.html', input), [`LINT-01:2:${SCHEMELESS_EVIL}`], input);
    }
    assert.deepEqual(messages('src/index.html', '<a title="<!--" href="&frasl;">x</a>'), [
      '一覧の外の名前の文字参照がある: &frasl;（戻すのは HTML_NAMED_REFERENCES だけ）',
    ]);
    const refresh = '<meta title="<!--" http-equiv="&#114;efresh" content="0;url=&#104;ttps&#58;&#47;&#47;evil.example/">';
    assert.deepEqual(messages('src/index.html', `${refresh}<i title="-->"></i>`), [
      '外部へ出る API・入口がある: <meta http-equiv="refresh"',
      '外部 URL がある: https://evil.example/',
    ]);
    // 書いたとおりの URL（T1a-3 までは、lintFile が先に "<!--" から終わりまでを空白にして通っていた）
    assert.deepEqual(messages('src/index.html', '<a title="<!--" href="https://evil.example">x</a>'), [
      '外部へ出る API・入口がある: <a href="http',
      '外部 URL がある: https://evil.example',
    ]);
  });

  test('T1a-3 までの読み方より隠す所を増やさない（"<!--!>" は字句の規則ではコメントの続きだが、今までどおり当てる）', () => {
    assert.deepEqual(messages('src/index.html', '<a title="<!--"><!--!><a href="https://evil.example">x</a><i title="-->">'), [
      '外部へ出る API・入口がある: <a href="http',
      '外部 URL がある: https://evil.example',
    ]);
  });

  test('最初の svg・math・noscript の開きのタグから後は、コメントも style・script の中身も空白にしない（分かれる読み方）', () => {
    // svg の中の style の中身はタグとして読まれ、meta は body の meta refresh になる。CDATA の中の "<!--" はコメントに
    // ならない（Chromium の DOMParser で確かめた）。期待は手で書いた
    const refresh = '<meta http-equiv="&#114;efresh" content="0;url=&#104;ttps&#58;&#47;&#47;evil.example/">';
    assert.deepEqual(messages('src/index.html', `<svg><style>${refresh}</style></svg>`), [
      '外部へ出る API・入口がある: <meta http-equiv="refresh"',
      '外部 URL がある: https://evil.example/',
    ]);
    for (const input of [
      '<svg><style><a href="/&#9;/evil.example">x</a></style></svg>',
      '<math><style><a href="&#47;&#47;evil.example">x</a></style></math>',
      '<svg><script><a href="&#47;&#47;evil.example">x</a></script></svg>',
      '<svg><![CDATA[ > <!-- ]]></svg><a href="&#47;&#47;evil.example">x</a><i title="-->">',
      '<svg><style><![CDATA[</style><!--]]></svg><a href="&#47;&#47;evil.example">x</a><i title="-->">',
      `<![CDATA[><style>]]><!--</style><svg><![CDATA[ > <!-- ]]></svg><a x"y href=' /&#9;/evil.example'>x</a>`,
      // スクリプトが動かないときの noscript（中身はタグ）: 属性値の中の "</noscript>" の後は、ブラウザには属性値のまま
      // （JS を切った WebKit・Chromium でリンクが生きることを確かめた）
      '<noscript><a title="</noscript><style>"></a></noscript><a href="&#47;&#47;evil.example">x</a>',
      '<noscript><a title="</noscript><!--"></a></noscript><a href="&#47;&#47;evil.example">x</a><i title="-->">',
      '<noscript><a title="</noscript><script>"></a></noscript><a href="&#47;&#47;evil.example">x</a>',
    ]) {
      assert.deepEqual(details('src/index.html', input), [`LINT-01:2:${SCHEMELESS_EVIL}`], input);
    }
    // svg・math・noscript より前の style の中身は今までどおり戻さない。後の style の中身は戻す（誤検知の側）
    expectPass('src/index.html', ['<style>a::after { content: "&frasl;"; }</style><svg></svg>']);
    expectHits('src/index.html', [['<svg></svg><style>a::after { content: "&frasl;"; }</style>', ['LINT-01:2']]]);
  });

  test('本当のコメントの中と、script の中のコメントの形は今までどおり通る', () => {
    expectPass('src/index.html', [
      '<!-- <a href="&#47;&#47;evil.example"> https://example.com -->',
      '<!-- <a title="--> -->',
      '<script><!-- x --></script><p>ok</p>',
    ]);
  });
});

describe('T1a-4 ②（AC-T1a-17）: D（LINT-09・10 の名前の文字列と document）・E（URL の部品）・I（constructor）', () => {
  test('D: 文字列の値が API の名前と一致するもの・document の添字・document?.write は落ちる', () => {
    expectHits('src/ui/x.js', [
      [String.raw`el['inner\x48TML'] = s;`, ['LINT-09:2']],
      ["const k = 'innerHTML';", ['LINT-09:2']],
      [String.raw`d['parse\x48TMLUnsafe'](s);`, ['LINT-09:2']],
      [String.raw`w['ev\x61l'](s);`, ['LINT-10:2']],
      ['const k = `innerHTML`;', ['LINT-09:2']],
      ['document?.write(s);', ['LINT-09:2']],
      ["document['write'](s);", ['LINT-09:2']],
      ["document?.['write'](s);", ['LINT-09:2']],
      // 呼ばない参照の形も（"?." の形の続き。open( の行と同じ考え方）
      ['document.write?.(s);', ['LINT-09:2']],
      ['document.write.call(document, s);', ['LINT-09:2']],
    ]);
    assert.deepEqual(messages('src/ui/x.js', String.raw`w['ev\x61l'](s);`), [
      "文字列の値が API の名前（'eval'。添字・変数で呼ぶ形）",
    ]);
    assert.deepEqual(messages('src/ui/x.js', String.raw`el['inner\x48TML'] = s;`), [
      "文字列の値が API の名前（'innerHTML'。添字・変数で呼ぶ形）",
    ]);
    // 書いたとおりの 'innerHTML' は表の行（文字列の中も見る）の 1 件だけ（D と 2 重に数えない）
    assert.deepEqual(messages('src/ui/x.js', "const k = 'innerHTML';"), ['innerHTML']);
    assert.deepEqual(messages('src/ui/x.js', "document['write'](s);"), ['document の添字（キーによらない）']);
  });

  test('D: textContent・document の外の write は通る。文の中の語は D の一致の規則に当たらない（表の行は今のまま。m-26）', () => {
    expectPass('src/ui/x.js', ['el.textContent = s;', "const k = 'textContent';", 'kv.write(k, v);', "store['write'](x);"]);
    // 'innerHTML を使わない' は D の誤り（文字列の値の一致）にならない。LINT-09 の表は view.code に当てたままなので、
    // 文の中の語にも当たる（HEAD と同じ。誤検知の側。リードQA の m-26）
    assert.deepEqual(messages('src/ui/x.js', "const label = 'innerHTML を使わない';"), ['innerHTML']);
  });

  test('D: 11 個の名前は、エスケープした形でもそれぞれの規則で落ちる（AC-01・BREAK-02。文言で名前を確かめる）', () => {
    /** @type {[string, string, string][]} 入力・規則・名前（手で書いた） */
    const cases = [
      [String.raw`el['inner\x48TML'] = s;`, 'LINT-09', 'innerHTML'],
      [String.raw`el['outer\x48TML'] = s;`, 'LINT-09', 'outerHTML'],
      [String.raw`el['insertAdjacent\x48TML']('beforeend', s);`, 'LINT-09', 'insertAdjacentHTML'],
      [String.raw`const f = r['createContextual\x46ragment'](s);`, 'LINT-09', 'createContextualFragment'],
      [String.raw`const p = new w['DOM\x50arser']();`, 'LINT-09', 'DOMParser'],
      [String.raw`el['set\x48TMLUnsafe'](s);`, 'LINT-09', 'setHTMLUnsafe'],
      [String.raw`d['parse\x48TMLUnsafe'](s);`, 'LINT-09', 'parseHTMLUnsafe'],
      [String.raw`el['set\x48TML'](s);`, 'LINT-09', 'setHTML'],
      [String.raw`w['post\x4dessage'](s, '*');`, 'LINT-09', 'postMessage'],
      [String.raw`w['ev\x61l'](s);`, 'LINT-10', 'eval'],
      [String.raw`w['Functio\x6e']('return 1')();`, 'LINT-10', 'Function'],
    ];
    for (const [input, rule, name] of cases) {
      assert.deepEqual(details('src/ui/x.js', input), [`${rule}:2:文字列の値が API の名前（'${name}'。添字・変数で呼ぶ形）`], input);
    }
  });

  test('D: 9 つの LINT-09 の名前の素の文字列は表の行の 1 件、eval・Function は D の 1 件。write・message は一覧の外（BREAK-02）', () => {
    /** @type {[string, string][]} 名前・表の行の文言（手で書いた） */
    const lint09 = [
      ['innerHTML', 'innerHTML'],
      ['outerHTML', 'outerHTML'],
      ['insertAdjacentHTML', 'insertAdjacentHTML'],
      ['createContextualFragment', 'createContextualFragment'],
      ['DOMParser', 'DOMParser'],
      ['setHTMLUnsafe', 'setHTMLUnsafe'],
      ['parseHTMLUnsafe', 'parseHTMLUnsafe'],
      ['setHTML', 'setHTML（Sanitizer。使うと決めるまで禁止）'],
      ['postMessage', 'postMessage'],
    ];
    for (const [name, label] of lint09) assert.deepEqual(details('src/ui/x.js', `const k = '${name}';`), [`LINT-09:2:${label}`], name);
    assert.deepEqual(details('src/ui/x.js', "const k = 'eval';"), ["LINT-10:2:文字列の値が API の名前（'eval'。添字・変数で呼ぶ形）"]);
    assert.deepEqual(details('src/ui/x.js', "const k = 'Function';"), [
      "LINT-10:2:文字列の値が API の名前（'Function'。添字・変数で呼ぶ形）",
    ]);
    // 一覧の外の名前は、エスケープを戻した値でも当たらない（write は kv などの操作の名前、message はイベントの名前）
    expectPass('src/ui/x.js', [String.raw`store['wr\x69te'](x);`, String.raw`const t = 'mess\x61ge';`]);
  });

  test('D（m-26）: LINT-09 の表は文字列の中も見たまま（イベント属性・javascript:・_blank・タグ付きのテンプレートの名前）', () => {
    expectHits('src/ui/x.js', [
      ["el.setAttribute('onclick', f);", ['LINT-09:2']],
      ["const a = '<a onclick=go()>x</a>';", ['LINT-09:2']],
      ["a.href = 'javascript:void 0';", ['LINT-09:2']],
      ["a.target = '_blank';", ['LINT-09:2']],
      ['el[String.raw`innerHTML`] = s;', ['LINT-09:2']],
      [[ID, 'el[id`innerHTML`] = s;'], ['LINT-09:3']],
    ]);
  });

  test('E: .host・.hostname・.protocol・.port への代入と、そのキーの添字への代入は落ちる（.href・比べ・読み・キーは通る）', () => {
    expectHits('src/app/x.js', [
      ["a.host = 'evil.example';", ['LINT-01:2']],
      ['u.hostname = h;', ['LINT-01:2']],
      ['a.protocol = p;', ['LINT-01:2']],
      ["a.port = '8080';", ['LINT-01:2']],
      ["a['host'] = h;", ['LINT-01:2']],
      [String.raw`a['ho\x73t'] = h;`, ['LINT-01:2']],
    ]);
    assert.deepEqual(messages('src/app/x.js', String.raw`a['ho\x73t'] = h;`), [
      "URL の部品への代入がある: ['host']（CSP が止めない遷移。T1a-4 の E）",
    ]);
    // location の部品は「location.href = など」の 1 件だけ（E と 2 重に数えない）
    assert.deepEqual(messages('src/app/x.js', 'location.host = u;'), ['外部へ出る API・入口がある: location.href = など']);
    expectPass('src/app/x.js', [
      'a.href = url;',
      'if (a.host === b) {}',
      "const host = 'x';",
      'const p = u.port;',
      "const o = { host: 'x', port: 1 };",
    ]);
  });

  test('E: 複合の代入（+=・&&=・||=・??=）も落ちる（BREAK-07。仕様の E は "=・+= など"）', () => {
    /** @type {[string, string][]} 入力・部品の表し方（手で書いた） */
    const cases = [
      ["a.host += 'x';", '.host'],
      ['a.hostname &&= h;', '.hostname'],
      ["a['port'] ||= p;", "['port']"],
      ['a.protocol ??= p;', '.protocol'],
    ];
    for (const [input, part] of cases) {
      assert.deepEqual(details('src/app/x.js', input), [`LINT-01:2:URL の部品への代入がある: ${part}（CSP が止めない遷移。T1a-4 の E）`], input);
    }
  });

  test('I: constructor の後の constructor と、キーが constructor の添字は落ちる（クラスの constructor・比べは通る）', () => {
    expectHits('src/app/x.js', [
      ["({}).constructor.constructor('return 1')();", ['LINT-10:2']],
      ['o?.constructor?.constructor;', ['LINT-10:2']],
      ["o['constructor']['constructor'];", ['LINT-10:2', 'LINT-10:2']],
      [String.raw`o['const\x72uctor'];`, ['LINT-10:2']],
    ]);
    expectPass('src/app/x.js', ['class A { constructor() {} }', 'if (o.constructor === Object) {}']);
  });
});

describe('T1a-4 ②（AC-T1a-17）: F（test/helpers）', () => {
  test('F: test/helpers の計算した import( と、test/unit・test/helpers の createRequire・require( は LINT-07', () => {
    expectHits('test/helpers/h.js', [['export const load = async (u) => await import(u);', ['LINT-07:2']]]);
    expectHits('test/unit/x.test.js', [
      ["import { createRequire } from 'node:module';", ['LINT-07:2']],
      ['const m = createRequire(import.meta.url)(u);', ['LINT-07:2']],
      ['const m = require(u);', ['LINT-07:2']],
    ]);
    expectHits('test/helpers/h.js', [['const m = require(u);', ['LINT-07:2']]]);
    // 文字列のリテラルの import( とメンバーの .require( は通る。tools は対象の外
    expectPass('test/helpers/h.js', ["export const m = () => import('./b.js');", 'const m = loader.require(u);']);
    expectPass('tools/x.mjs', ['const m = require(u);']);
  });

  test('F: test/helpers から src/ui の import は依存方向の誤り（test/unit と同じ行。node: は許す）', async () => {
    const root = path.join(FIXTURES, 'graph_helpers');
    const findings = await lintImportGraph({ root, files: listLintTargets(root) });
    assert.deepEqual(findings.map((f) => `${f.rule}:${f.file}:${f.message}`).sort(), [
      'LINT-07:test/helpers/h.js:依存方向の誤り: test/helpers/h.js → src/ui/x.js',
    ]);
  });
});

describe('T1a-4 ②（AC-T1a-17）: G（normalize と添字のキー）・H（ES の非決定的なものと指示）・N（config・data）', () => {
  test('G: text.js の外の語の normalize（どの形でも）と、禁止の名前を添字のキーにしたものは LINT-08', () => {
    expectHits('src/core/x.js', [
      ['const { normalize } = String.prototype;', ['LINT-08:2']],
      ["const { normalize: n } = '';", ['LINT-08:2']],
      ['const parts = [...normalize(x)];', ['LINT-08:2']],
      ['function normalize(x) { return x; }', ['LINT-08:2']],
      ["s['normalize']('NFC');", ['LINT-08:2']],
      [String.raw`s['norm\x61lize']('NFC');`, ['LINT-08:2']],
      ["n['toLocaleString']();", ['LINT-08:2']],
      ["s['localeCompare']('a');", ['LINT-08:2']],
      ["s[`localeCompare`]('a');", ['LINT-08:2']],
      ["'x'['normalize']('NFC');", ['LINT-08:2']],
      ["g['Math'];", ['LINT-08:2']],
      ["g?.['Date'];", ['LINT-08:2']],
    ]);
    assert.deepEqual(messages('src/core/x.js', "g?.['Date'];"), ["純粋なモジュールで禁止の API: 添字のキー 'Date'"]);
  });

  test('G: キーの一覧の残り（Intl・globalThis・self・global・toLocale〜、text.js の外の Segmenter）も落ちる（AC-01・BREAK-07）', () => {
    for (const key of ['Intl', 'globalThis', 'self', 'global', 'toLocaleDateString', 'Segmenter']) {
      assert.deepEqual(details('src/core/x.js', `const v = g['${key}'];`), [`LINT-08:2:純粋なモジュールで禁止の API: 添字のキー '${key}'`], key);
    }
    // text.js では Segmenter のキーは通る（Intl.Segmenter の例外）。Intl のキーは text.js でも落ちる
    expectPass('src/core/text.js', ["const S = I['Segmenter'];"]);
    expectHits('src/core/text.js', [["const v = g['Intl'];", ['LINT-08:2']]]);
  });

  test('G: text.js の normalize、別の名前、配列のリテラル（添字ではない）、一覧から外したキー、点の形の random は通る', () => {
    expectPass('src/core/text.js', ["const a = s.normalize('NFC');", "const b = s['normalize']('NFC');"]);
    expectPass('src/core/x.js', [
      'normalizeName(x);',
      "o['value'];",
      'const normalized = f(x);',
      "const a = ['Math'];",
      "function f() { return ['Date']; }",
      "for (const k of ['Math']) {}",
      "o['random']();",
      "o['now']();",
      "stats['exp'];",
      'o.random();',
    ]);
  });

  test('H: WeakRef・FinalizationRegistry・SharedArrayBuffer・Atomics は純粋な層で LINT-08', () => {
    expectHits('src/core/x.js', [
      ['const r = new WeakRef(o);', ['LINT-08:2']],
      ['const g = new FinalizationRegistry(f);', ['LINT-08:2']],
      ['const b = new SharedArrayBuffer(8);', ['LINT-08:2']],
      ['Atomics.add(a, 0, 1);', ['LINT-08:2']],
    ]);
    expectPass('src/ui/x.js', ['const r = new WeakRef(o);']);
  });

  test('H: 純粋な層の @ts-expect-error、どこでも @ts-nocheck、src の .mjs は LINT-14（テストの @ts-expect-error は通る）', () => {
    const expectError = ['// @ts-expect-error -- 型の誤りを確かめる', 'const n = f();'];
    expectHits('src/core/x.js', [[expectError, ['LINT-14:2']]]);
    expectHits('src/ui/x.calc.js', [[expectError, ['LINT-14:2']]]);
    for (const rel of ['src/app/x.js', 'src/core/x.js', 'tools/x.mjs', 'test/unit/x.test.js', 'test/helpers/h.js']) {
      expectHits(rel, [[['// @ts-nocheck', 'export const a = 1;'], ['LINT-14:2']]]);
    }
    expectHits('src/core/x.mjs', [['export const a = 1;', ['LINT-14:0']]]);
    expectPass('test/unit/x.test.js', [expectError]);
    expectPass('src/ui/x.js', [expectError]);
    // tsc が止める DOM・Node の名前は LINT-08 の一覧に足さない（キーや局所の名前を誤検知しない）
    expectPass('src/ui/x.calc.js', ['const box = { top: 0, left: 0 };']);
    expectPass('src/core/x.js', ['const parent = node.parent;']);
  });

  test('N: src/config・src/data は純粋な層（読み込みの時に決まる値は LINT-08。決まった値の Math は通る）', () => {
    for (const rel of ['src/config/x.js', 'src/data/x.js']) {
      expectHits(rel, [
        ['export const a = Date.now();', ['LINT-08:2']],
        ['export const r = Math.random();', ['LINT-08:2']],
        ['export const M = Math;', ['LINT-08:2']],
      ]);
    }
    expectPass('src/config/x.js', ['export const TAU = Math.PI * 2;', 'export const N = Math.floor(7 / 2);']);
  });
});

describe('T1a-4 ②（AC-T1a-17）: レビュー §6（"}" の後の "/" を読み違えた範囲）と、今のファイルが合格のまま', () => {
  test('§6: 正規表現と読み違えた範囲のコードも、LINT-08（純粋な層）と LINT-10 で見る', () => {
    expectHits('src/core/x.js', [
      ['export const a = function () {} / 1 + Math.random() / 1;', ['LINT-08:2']],
      ['export const b = [{} / 1 + Date.now() / 1];', ['LINT-08:2']],
    ]);
    expectHits('src/ui/x.js', [['export const f = (s) => [function () {} / 1 + eval(s) / 1];', ['LINT-10:2']]]);
  });

  test('今の src・test/unit・test/helpers の全部（config・data の 11 ファイルと、正規表現を含む text.js も）は合格のまま', () => {
    const files = listLintTargets(REPO_ROOT).filter((f) => /^(?:src|test\/unit|test\/helpers)\//.test(f));
    assert.ok(files.filter((f) => /^src\/(?:config|data)\/.*\.js$/.test(f)).length >= 11, files.join('\n'));
    for (const rel of files) {
      const errors = lintFile(rel, readFileSync(path.join(REPO_ROOT, rel), 'utf8')).filter((f) => f.level === 'error');
      assert.deepEqual(errors, [], rel);
    }
  });
});
