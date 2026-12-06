// @ts-check
// dist の検査（tools/check_dist.mjs の checkDistHtml・checkDistFiles。T1_spec §1.4 の LINT-01〔dist の分〕〜04・15）。
// 正しい dist を 1 回作り、1 か所ずつ壊して、対応する規則が「その誤りの文で」落ちること（件数だけを見ると、
// 別の規則が拾ったときにも通ってしまうため）と、壊さなければ通ることを確かめる。
// T1a-3 ②: LINT-01 は、インラインの script の本文を実行時の文字で、それ以外（HTML の部分）を書いたとおりに数える
// （AC-05）。JS の形の入力は script の本文に入れ（withScript）、ソースの検査と同じ結論になることも確かめる（AC-T1a-15）。

import { before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { crc32 as zlibCrc32 } from 'node:zlib';
import { build } from '../../tools/build.mjs';
import { lintFile } from '../../tools/check.mjs';
import { checkDistFiles, checkDistHtml } from '../../tools/check_dist.mjs';
import { EXTERNAL_FORBIDDEN } from '../../tools/check_external.mjs';
import { sizeBudgetFor } from '../../tools/budget.mjs';
import { iconPng, makeIcons } from '../../tools/icon.mjs';

/** 決まった buildTime（1970-01-02T00:00:00Z）。 */
const ENV = Object.freeze({ SOURCE_DATE_EPOCH: '86400' });
const BUDGET = sizeBudgetFor(1);
const FIXTURES = fileURLToPath(new URL('./fixtures/check/', import.meta.url));

/** @param {ReturnType<typeof checkDistHtml>} findings @param {string} rule @returns {string[]} */
const errorsOf = (findings, rule) =>
  findings.filter((f) => f.rule === rule && f.level === 'error').map((f) => f.message);

/** 'stun:' などの 1 本の正規表現のラベル。 */
const SCHEME_LABEL = "'stun:'・'stuns:'・'turn:'・'turns:'・'mailto:'・'sms:'・'tel:'";
/** DOM で作る meta refresh の行のラベル（SEC-05）。 */
const HTTP_EQUIV_LABEL = 'httpEquiv・"http-equiv"（DOM で作る meta refresh）';
/** LINT-01 の「外部へ出る API・入口」の違反の例と、出るはずのラベル（BREAK-04: 行・選択肢ごとに 1 つ以上）。 */
const FORBIDDEN_CASES = Object.freeze([
  ['fetch(x)', 'fetch('],
  ['new XMLHttpRequest()', 'XMLHttpRequest'],
  ['new WebSocket(u)', 'WebSocket'],
  ['new EventSource(u)', 'EventSource'],
  ['navigator.sendBeacon(u)', 'sendBeacon'],
  ['importScripts(u)', 'importScripts'],
  ['import(u)', '動的 import('],
  ['new Worker(u)', 'new Worker('],
  ['navigator.serviceWorker.register(u)', 'navigator.serviceWorker'],
  ['window.open(u)', 'open('],
  ['open(u)', 'open('],
  ['open(u)\n{}', 'open('],
  ['self.open(u)', 'open('],
  ['globalThis.open(u)', 'open('],
  ['top.open(u)', 'open('],
  ['parent.open(u)', 'open('],
  ['location.replace(u)', 'location.assign/replace('],
  ['location.assign(u)', 'location.assign/replace('],
  ['location.href=u', 'location.href = など'],
  ['location.host=u', 'location.href = など'],
  ['location.search+=u', 'location.href = など'],
  ['location.hostname=u', 'location.href = など'],
  ['location.port=u', 'location.href = など'],
  ['location.pathname=u', 'location.href = など'],
  ['location.protocol=u', 'location.href = など'],
  ['location.href&&=u', 'location.href = など'],
  ['location.href||=u', 'location.href = など'],
  ['location.href??=u', 'location.href = など'],
  ["location['href']=u", 'location.href = など'],
  ['location=u', 'location への代入'],
  ['location+=u', 'location への代入'],
  ['location&&=u', 'location への代入'],
  ['window.location=u', 'location への代入'],
  ['document.location = u', 'location への代入'],
  ['globalThis.location=u', 'location への代入'],
  ['self.location=u', 'location への代入'],
  ['top.location=u', 'location への代入'],
  ['parent.location=u', 'location への代入'],
  ['window.top.location=u', 'location への代入'],
  ['window.parent.location=u', 'location への代入'],
  ['globalThis.window.location=u', 'location への代入'],
  ['window?.open(u)', 'open('],
  ['window.open?.(u)', 'open('],
  ['open?.(u)', 'open('],
  ['window.open.call(window,u)', 'open('],
  ['const o=window.open;o(u)', 'open('],
  ['location?.assign(u)', 'location.assign/replace('],
  ['location.replace.call(location,u)', 'location.assign/replace('],
  ['globalThis.location?.replace(u)', 'location.assign/replace('],
  ['document.defaultView.open(u)', 'open('],
  ['document.defaultView.location=u', 'location への代入'],
  ['fetch?.(u)', 'fetch('],
  ['navigator?.serviceWorker.register(u)', 'navigator.serviceWorker'],
  ['navigator\n  .serviceWorker.register(u)', 'navigator.serviceWorker'],
  ['navigator?.mediaDevices.getUserMedia()', 'navigator.mediaDevices'],
  ['<meta http-equiv="refresh" content="0;url=/x">', '<meta http-equiv="refresh"'],
  ['<a href="https://x.example/">a</a>', '<a href="http'],
  ['<form>', '<form'],
  ['<iframe>', '<iframe'],
  ['<link rel="preconnect" href="/x">', '<link rel=preconnect 等'],
  ['<link rel="dns-prefetch" href="/x">', '<link rel=preconnect 等'],
  ['<link rel="prefetch" href="/x">', '<link rel=preconnect 等'],
  ['<link rel="preload" href="/x">', '<link rel=preconnect 等'],
  ['<link rel="modulepreload" href="/x">', '<link rel=preconnect 等'],
  ['new RTCPeerConnection()', 'RTCPeerConnection'],
  ['new webkitRTCPeerConnection()', 'RTCPeerConnection'],
  ['RTCDataChannel', 'RTCDataChannel'],
  ['window.mozRTCDataChannel', 'RTCDataChannel'],
  ['navigator.mediaDevices.getUserMedia()', 'navigator.mediaDevices'],
  ["'stun:x'", SCHEME_LABEL],
  ["'stuns:x'", SCHEME_LABEL],
  ["'turn:x'", SCHEME_LABEL],
  ['"turns:x"', SCHEME_LABEL],
  ['"mailto:x"', SCHEME_LABEL],
  ['`sms:x`', SCHEME_LABEL],
  ["'tel:x'", SCHEME_LABEL],
  ["m.httpEquiv='refresh'", HTTP_EQUIV_LABEL],
  ["el.setAttribute('http-equiv',x)", HTTP_EQUIV_LABEL],
  ['el.setAttribute("HTTP-EQUIV",x)', HTTP_EQUIV_LABEL],
  ['el.setAttribute(`http-equiv`,x)', HTTP_EQUIV_LABEL], // テンプレートの引用符も（BREAK-06）
]);

describe('build: dist の検査で 1 か所ずつ壊す（LINT-01〔dist の分〕〜04・15）', () => {
  /** @type {string} */
  let good;
  before(async () => {
    good = (await build({ env: ENV, icons: makeIcons() })).html;
  });

  /** @param {string} from @param {string} to @returns {string} */
  const broken = (from, to) => {
    assert.ok(good.includes(from), `元に無い: ${from}`);
    return good.replace(from, () => to);
  };
  /** @param {string} html @param {string} rule @returns {string[]} */
  const errors = (html, rule) => errorsOf(checkDistHtml(html, { budget: BUDGET }), rule);
  /** </body> の前に入れる。 @param {string} piece @returns {string} */
  const withBody = (piece) => broken('</body>', `${piece}</body>`);
  /**
   * インラインの <script> の本文の終わりに JS を足す（LINT-01 は本文を実行時の文字で見る。ハッシュは合わなくなる）。
   * @param {string} js
   * @param {string} [html] 足す先（既定は壊していない dist）
   * @returns {string}
   */
  const withScript = (js, html = good) => {
    assert.ok(html.includes('})();</script>'), 'script の終わりが無い');
    return html.replace('</script>', () => `\n${js}\n</script>`);
  };
  /**
   * マニフェストの JSON を書き換える。
   * @param {(manifest: Record<string, unknown>) => void} edit
   * @returns {string}
   */
  const withManifest = (edit) =>
    good.replace(/(<link rel="manifest" href="data:application\/manifest\+json,)([^"]+)/, (_, head, body) => {
      const manifest = JSON.parse(decodeURIComponent(body));
      edit(manifest);
      return head + encodeURIComponent(JSON.stringify(manifest));
    });

  test('壊さなければ、どの規則も通る（SVG の名前空間 http://www.w3.org/2000/svg は許す）', () => {
    assert.deepEqual(checkDistHtml(good, { budget: BUDGET }), []);
  });

  describe('LINT-02（CSP の位置・文字列・ハッシュ）', () => {
    test('スクリプトの本文を 1 文字変えるとハッシュが合わない', () => {
      const html = broken('performance.mark("boot:start")', 'performance.mark("boot:Start")');
      assert.deepEqual(errors(html, 'LINT-02').length, 1);
      assert.match(errors(html, 'LINT-02')[0], /^CSP の文字列が本番の文字列と一致しない/);
    });

    test('CSP のメタが 2 番目でない（viewport の後ろに回す）', () => {
      const cspLine = /<meta http-equiv="Content-Security-Policy"[^>]*>\n/.exec(good)?.[0] ?? '';
      const viewport = '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n';
      const html = good.replace(cspLine, '').replace(viewport, () => viewport + cspLine);
      assert.ok(errors(html, 'LINT-02').includes('head の 2 番目の要素が CSP のメタでない'));
    });

    test('CSP より前に <style> がある', () => {
      const html = broken('<meta charset="utf-8">', '<style>a{}</style><meta charset="utf-8">');
      assert.ok(errors(html, 'LINT-02').includes('CSP のメタより前に <style> がある'));
    });

    test('先頭が charset でない <meta>（<meta name="x">）は「最初の要素が <meta charset> でない」（BREAK-11）', () => {
      const html = broken('<meta charset="utf-8">', '<meta name="x" content="y">');
      assert.ok(errors(html, 'LINT-02').includes('head の最初の要素が <meta charset="utf-8"> でない'));
    });

    test('CSP のメタが 2 つ（</body> の前に 2 つ目）は「CSP のメタが 2 個」（BREAK-11）', () => {
      const html = withBody(`<meta http-equiv="Content-Security-Policy" content="script-src 'unsafe-inline'">`);
      assert.ok(errors(html, 'LINT-02').includes('CSP のメタが 2 個（1 個にする）'));
    });

    test('<head> の前の <link> は「CSP のメタより前に <link> がある」（BREAK-11）', () => {
      const html = broken('<head>', '<link rel="stylesheet" href="data:text/css,a"><head>');
      assert.ok(errors(html, 'LINT-02').includes('CSP のメタより前に <link> がある'));
    });

    test("CSP の文字列を変える（connect-src 'none' → *）と一致しない", () => {
      const html = broken("connect-src 'none'", 'connect-src *');
      assert.equal(errors(html, 'LINT-02').length, 1);
    });

    test('外部の src を持つ <script> や 2 本目の <script> を拒む', () => {
      const e = errors(withBody('<script src="a.js"></script>'), 'LINT-02');
      assert.ok(e.includes('外部の src を持つ <script> がある'));
      assert.ok(e.includes('インラインの <script> が 2 本（1 本にする）'));
    });

    test('<html> と <head> の間の要素は「<head> より前に要素か文字」（CSP が body に入って効かない。SEC-02）', () => {
      const html = broken('<head>', '<div id="early-notice" hidden></div>\n<head>');
      assert.ok(errors(html, 'LINT-02').some((m) => m.startsWith('<head> より前に要素か文字がある')));
    });

    test('head の直後の文字（U+200B と x）は「CSP のメタより前に…ほかの物」（SEC-02）', () => {
      const html = broken('<head>\n', '<head>\n\u200Bx\n');
      assert.ok(errors(html, 'LINT-02').some((m) => m.startsWith('head の中で CSP のメタより前に')));
    });

    test('スクリプトの本文の U+0000 は誤り（パーサーが置き換えてハッシュが合わない。SEC-05）', () => {
      const html = broken('performance.mark("boot:start")', 'performance.mark("boot:\u0000start")');
      assert.ok(errors(html, 'LINT-02').includes('インラインの <script>（1 本目）の本文に U+0000 がある（ハッシュが合わなくなる）'));
    });

    test('スクリプトの本文の "<!--" は誤り（ハッシュが合っていても。SEC-05）、本文の外の HTML のコメントは誤りにしない', () => {
      const html = broken('performance.mark("boot:start")', 'performance.mark("boot:<!--")');
      const e = errors(html, 'LINT-02');
      assert.ok(e.includes('インラインの <script>（1 本目）の本文に "<!--" がある（パーサーがスクリプトの終わりを取り違えうる）'));
      assert.deepEqual(errors(withBody('<!-- 注記 -->'), 'LINT-02'), []);
    });

    test('HTML のパーサーと同じにコメントを読む（<!--> と <!---> はその場で閉じ、--!> でも閉じる）ので、間の文字は隠れない（SEC-01）', () => {
      const zw = '\u200B';
      const inHead = [`<!-->${zw}<!-- -->`, `<!--->${zw}<!-- -->`, `<!-- a --!>${zw}<!-- -->`, `<!---->${zw}`];
      for (const piece of inHead) {
        const html = broken('<head>\n', `<head>\n${piece}\n`);
        assert.ok(errors(html, 'LINT-02').some((m) => m.startsWith('head の中で CSP のメタより前に')), piece);
      }
      const beforeHead = broken('<head>', `<!-->${zw}<!-- --><head>`);
      assert.ok(errors(beforeHead, 'LINT-02').some((m) => m.startsWith('<head> より前に要素か文字がある')));
      assert.deepEqual(errors(broken('<head>\n', '<head>\n<!-- a -- b --> <!----> <!-- c --!>\n'), 'LINT-02'), []);
    });

    test('<head> の前と head の中のコメント・ASCII の空白は許す（パーサーが読み飛ばすため。SEC-02）', () => {
      const html = broken('<head>', '<!-- 注記 -->\n \t<head>').replace(
        '<meta charset="utf-8">',
        '<meta charset="utf-8">\n<!-- 注記 -->\n',
      );
      assert.deepEqual(errors(html, 'LINT-02'), []);
    });
  });

  describe('LINT-01（外部 URL・外部へ出る API と入口）', () => {
    test('禁止の一覧は guidelines §4.1 N2 の 23 行（v1.5 の 22 行と SEC-05）で、dist とソースが共有する（行を消すとここで落ちる）', () => {
      assert.deepEqual(
        EXTERNAL_FORBIDDEN.map(([, label]) => label),
        [
          'fetch(',
          'XMLHttpRequest',
          'WebSocket',
          'EventSource',
          'sendBeacon',
          'importScripts',
          '動的 import(',
          'new Worker(',
          'navigator.serviceWorker',
          'open(',
          'location.assign/replace(',
          'location.href = など',
          'location への代入',
          '<a href="http',
          '<form',
          '<iframe',
          '<link rel=preconnect 等',
          '<meta http-equiv="refresh"',
          'RTCPeerConnection',
          'RTCDataChannel',
          'navigator.mediaDevices',
          SCHEME_LABEL,
          'httpEquiv・"http-equiv"（DOM で作る meta refresh）',
        ],
      );
      assert.deepEqual(
        [...new Set(FORBIDDEN_CASES.map(([, label]) => label))].sort(),
        EXTERNAL_FORBIDDEN.map(([, label]) => label).sort(),
      );
    });

    for (const [input, label] of FORBIDDEN_CASES) {
      test(`${input} は「外部へ出る API・入口がある: ${label}」で拒む（BREAK-04）`, () => {
        assert.ok(errors(withBody(`<p>${input}</p>`), 'LINT-01').includes(`外部へ出る API・入口がある: ${label}`));
      });
    }

    test('外部 URL（https://・http://・ws://・wss://）を、その URL を書いて拒む（BREAK-06）', () => {
      for (const url of [
        'https://example.com/x',
        'http://evil.example/x',
        'ws://evil.example/s',
        'wss://evil.example/s',
      ]) {
        assert.ok(errors(withBody(`<p>"${url}"</p>`), 'LINT-01').includes(`外部 URL がある: ${url}`), url);
      }
    });

    test('許す名前空間の URL の前方だけが一致する URL（svg.evil.example）は拒む（完全一致だけを許す。BREAK-06）', () => {
      const url = 'http://www.w3.org/2000/svg.evil.example/x';
      assert.ok(errors(withBody(`<p>"${url}"</p>`), 'LINT-01').includes(`外部 URL がある: ${url}`));
    });

    test('プロトコル省略の URL（//host）を拒む', () => {
      const e = errors(withBody('<p>"//cdn.example.com/a.js"</p>'), 'LINT-01');
      assert.ok(e.includes('プロトコル省略の外部 URL がある: //cdn.example.com'));
    });

    test('data: URI の中（%エンコード）に隠した外部 URL も拒む', () => {
      const hiddenSvg = encodeURIComponent('<svg><image href="https://evil.example/x.png"/></svg>');
      const hidden = `<p>data:image/svg+xml,${hiddenSvg}</p>`;
      assert.ok(errors(withBody(hidden), 'LINT-01').includes('外部 URL がある: https://evil.example/x.png'));
    });

    test('data: URI の 2 重の入れ子に隠した外部 URL も拒む（BREAK-08）', () => {
      const inner = `data:image/svg+xml,${encodeURIComponent('<image href="https://evil.example/x"/>')}`;
      const html = withBody(`<p>data:text/plain,${encodeURIComponent(inner)}</p>`);
      assert.ok(errors(html, 'LINT-01').includes('外部 URL がある: https://evil.example/x'));
    });

    test('復号できない % の data: URI は「復号できない」で拒む（中を見られないので通さない。BREAK-08）', () => {
      const broken = '%ZZ%3Cimage%20href%3D%22https%3A%2F%2Fevil.example%2Fx%22%2F%3E';
      const html = withBody(`<p>data:image/svg+xml,${broken}</p>`);
      assert.ok(errors(html, 'LINT-01').some((m) => m.startsWith('data: URI を復号できない')));
    });

    test('オブジェクトのキーの turn: や、許された名前空間の URL は拒まない', () => {
      const html = withBody('<p>{turn:1,tel:2}</p><p>"http://www.w3.org/1999/xlink"</p>');
      assert.deepEqual(errors(html, 'LINT-01'), []);
    });

    test('"//" の無い URL・"\\" を使う URL も、その URL を書いて拒む（N2 v1.5 ③。SEC-03）', () => {
      for (const url of ['https:evil.example', 'http:/evil.example/x', 'https:\\\\evil.example', 'wss:evil']) {
        assert.ok(errors(withBody(`<p>"${url}"</p>`), 'LINT-01').includes(`外部 URL がある: ${url}`), url);
      }
    });

    test('ドットの無い "//ホスト" と "\\\\ホスト"（JS の文字列の "\\\\\\\\" も）を拒む（SEC-03）', () => {
      const cases = [
        ['<p>"//intranet/x"</p>', '//intranet'],
        ['<p>"\\\\fileserver"</p>', '\\\\fileserver'],
        ['<p>"\\\\\\\\fileserver"</p>', '\\\\\\\\fileserver'],
        ['<img src=//cdn.example.com/a.png>', '//cdn.example.com'],
      ];
      for (const [piece, shown] of cases) {
        assert.ok(errors(withBody(piece), 'LINT-01').includes(`プロトコル省略の外部 URL がある: ${shown}`), piece);
      }
    });

    test('拒まないもの: indexedDB.open(・function open(・open(){} の定義・素の "https:"・location.reload()・a//b など', () => {
      // JS の形は script の本文に入れる（HTML の部分は書いたとおりに数えるので "/\//g" が "//ホスト" の形になる。T1a-3 ②）
      const js =
        'indexedDB.open(n);function open(){}const d={open(a){return a},async open (){}};' +
        'if(location.protocol==="https:"||location==x)location.reload();s.replace(/\\//g,"_");';
      assert.deepEqual(errors(withScript(js, withBody('<p>a//b</p>')), 'LINT-01'), []);
    });

    test('拒まないもの: 名前空間の 3 つの URL・ほかのオブジェクトの open と location・window.opener・location.hash・"\\" で始まる正規表現（BREAK-06）', () => {
      const html = withBody(
        '<p>"http://www.w3.org/2000/svg" "http://www.w3.org/1999/xlink" "http://www.w3.org/1999/xhtml"</p>',
      );
      const js =
        'details.open=!0;const o=dialog.open,w=window.opener;state.location=x;location.hash="#a";' +
        'if(location<=x||location>=y)s=/\\d+\\/\\w+/;t=s.replace(/\\\\n/g,"\\n").split(/\\\\/);';
      assert.deepEqual(errors(withScript(js, html), 'LINT-01'), []);
    });

    test('スキームを変数で組んだ URL と、http・https・ws・wss 以外のスキームの "//ホスト" を拒む（SEC-03）', () => {
      const cases = [
        ['<p>`${s}://evil.example/`</p>', '//evil.example'],
        ['<p>s+"://evil.example/"</p>', '//evil.example'],
        ['<p>"intent://evil.example/#Intent;end"</p>', '//evil.example'],
        ['<p>"googlechromes://evil.example/"</p>', '//evil.example'],
      ];
      for (const [piece, shown] of cases) {
        assert.ok(errors(withBody(piece), 'LINT-01').includes(`プロトコル省略の外部 URL がある: ${shown}`), piece);
      }
    });

    test('ホストの形のすき間（IPv6・%エンコード・下線・全角）と、"/" と "\\\\" の混ざった始まりを拒む（SEC-06）', () => {
      const cases = [
        ['<p>"//[2001:db8::1]/x"</p>', '//[2001:db8::1]'],
        ['<p>"//%65vil.example/x"</p>', '//%65vil.example'],
        ['<p>"//_evil.example/"</p>', '//_evil.example'],
        ['<p>"//ｅｖｉｌ.example/x"</p>', '//ｅｖｉｌ.example'],
        ['<p>"/\\\\evil-example"</p>', '/\\\\evil-example'],
        ['<p>"\\\\/evil-example"</p>', '\\\\/evil-example'],
      ];
      for (const [piece, shown] of cases) {
        assert.ok(errors(withBody(piece), 'LINT-01').includes(`プロトコル省略の外部 URL がある: ${shown}`), piece);
      }
    });

    test('base64 の中の "+//8A" のような並びは "//ホスト" と見ない（中身は URL として読まれない）', () => {
      const html = withBody('<p>data:image/gif;base64,R0lG+//8AAAA</p>');
      assert.deepEqual(errors(html, 'LINT-01'), []);
      assert.ok(errors(withBody('<p>x +//8AAAA</p>'), 'LINT-01').includes('プロトコル省略の外部 URL がある: //8AAAA'));
    });

    test('AC-T1a-15: AC-05・SEC-05 の形を script の本文に入れると、ソースの検査（lintFile）と同じ結論になる', () => {
      /** @param {string} name fixtures/check の下の名前。// @ts-check の後の文を 1 つずつ（";" と改行で区切る） */
      const statements = (name) =>
        readFileSync(`${FIXTURES}${name}`, 'utf8').replace('// @ts-check\n', '').split(';\n').filter((s) => s.trim());
      const fails = statements('ac15_runtime_bad.js');
      const passes = statements('ac15_runtime_good.js');
      // T1a-4 ② の A: ac15_runtime_good.js の 7 行目（タグ付きのテンプレート）を落ちる入力に移した（16・7 から 17・6）
      assert.equal(fails.length, 17);
      assert.equal(passes.length, 6);
      for (const s of [...fails, ...passes]) {
        const fromSource = lintFile('src/app/x.js', `// @ts-check\n${s};\n`).map((f) => f.message);
        assert.equal(fromSource.length > 0, fails.includes(s), s);
        assert.deepEqual(errors(withScript(`${s};`), 'LINT-01'), [...new Set(fromSource)], s);
      }
    });

    test('AC-T1a-15: script の外（HTML の部分）は書いたとおりに数える（"\\\\evil.example" は落ち、"\\x5c" は戻さない）', () => {
      const shown = 'プロトコル省略の外部 URL がある: \\\\evil.example';
      assert.deepEqual(errors(withBody('<p>\\\\evil.example</p>'), 'LINT-01'), [shown]);
      assert.deepEqual(errors(withBody('<p>\\x5c\\x5cevil.example</p>'), 'LINT-01'), []);
      assert.deepEqual(errors(withScript("const a = '\\x5c\\x5cevil.example';"), 'LINT-01'), [shown]);
    });

    test('script の本文を字句に分けきれない（閉じない文字列など）と、見逃さないように LINT-01 の誤りにする', () => {
      const e = errors(withScript('const s = "閉じない'), 'LINT-01');
      assert.ok(e.some((m) => m.startsWith('インラインの <script> の本文を字句に分けきれない: ')), e.join('\n'));
    });

    test('script のコメントは配る物に残るので書いたとおりに見る（sourceMappingURL・残すコメントの URL。"//" の印は数えない）', () => {
      const map = errors(withScript('//# sourceMappingURL=https://evil.example/x.map'), 'LINT-01');
      assert.deepEqual(map, ['外部 URL がある: https://evil.example/x.map']);
      const legal = errors(withScript('/*! //cdn.example.com/a.js */'), 'LINT-01');
      assert.deepEqual(legal, ['プロトコル省略の外部 URL がある: //cdn.example.com']);
      assert.deepEqual(errors(withScript('// 注: a//b\n/* x */'), 'LINT-01'), []);
      // 印を除くので、行のコメントの先頭の "//evil.example" は "//ホスト" と数えない（BREAK-08）
      assert.deepEqual(errors(withScript('//evil.example'), 'LINT-01'), []);
    });

    test('同じ誤りは 1 回だけ出す（script の 2 か所の fetch( は 1 件。BREAK-08）', () => {
      assert.deepEqual(errors(withScript('fetch(a);fetch(b);'), 'LINT-01'), ['外部へ出る API・入口がある: fetch(']);
    });

    test('"}" の後の "/" を正規表現と読み違えても、script の本物のコードの API・入口は数える（BREAK-02・SEC-01）', () => {
      const fn = errors(withScript('var E=function(){}/1+fetch(location.hash.slice(1))/1;'), 'LINT-01');
      assert.deepEqual(fn, ['外部へ出る API・入口がある: fetch(']);
      const rtc = "x=[+{a:Date.now()}/1,new RTCPeerConnection({iceServers:[{urls:'turn:evil.example:3478'}]}),2/1];";
      assert.deepEqual(errors(withScript(rtc), 'LINT-01'), [
        '外部へ出る API・入口がある: RTCPeerConnection',
        `外部へ出る API・入口がある: ${SCHEME_LABEL}`,
      ]);
    });
  });

  describe('LINT-03（ホーム画面の meta・アイコン・マニフェスト）', () => {
    test('viewport に viewport-fit=cover が無い・width=device-width が無い（BREAK-05）', () => {
      const message = 'viewport のメタに width=device-width と viewport-fit=cover が無い';
      assert.ok(errors(broken(', viewport-fit=cover', ''), 'LINT-03').includes(message));
      assert.ok(errors(broken('width=device-width, ', ''), 'LINT-03').includes(message));
    });

    const META_CASES = Object.freeze([
      ['mobile-web-app-capable', 'mobile-web-app-capable のメタが無い'],
      ['apple-mobile-web-app-capable', 'apple-mobile-web-app-capable のメタが無い'],
      ['apple-mobile-web-app-title', 'apple-mobile-web-app-title のメタが無い'],
      ['apple-mobile-web-app-status-bar-style', 'apple-mobile-web-app-status-bar-style のメタが無い'],
      ['theme-color', 'theme-color のメタが無い'],
    ]);
    for (const [name, message] of META_CASES) {
      test(`<meta name="${name}"> を消すと「${message}」（BREAK-05）`, () => {
        const html = good.replace(new RegExp(`<meta name="${name}"[^>]*>`), '');
        assert.notEqual(html, good);
        assert.deepEqual(errors(html, 'LINT-03'), [message]);
      });
    }

    test('マニフェストの name が空・short_name が無い・display が browser（BREAK-05）', () => {
      const cases = /** @type {const} */ ([
        [(/** @type {Record<string, unknown>} */ m) => { m.name = ''; }, 'マニフェストに name が無い'],
        [(/** @type {Record<string, unknown>} */ m) => { delete m.short_name; }, 'マニフェストに short_name が無い'],
        [(/** @type {Record<string, unknown>} */ m) => { m.display = 'browser'; }, 'マニフェストの display が standalone でない'],
      ]);
      for (const [edit, message] of cases) assert.deepEqual(errors(withManifest(edit), 'LINT-03'), [message], message);
    });

    test('apple-touch-icon が 180×180 でない（192 の PNG に差し替える）', () => {
      const html = good.replace(
        /(<link rel="apple-touch-icon" sizes="180x180" href=")data:image\/png;base64,[^"]+/,
        (_, head) => `${head}data:image/png;base64,${iconPng(192).toString('base64')}`,
      );
      assert.deepEqual(errors(html, 'LINT-03'), ['apple-touch-icon が 180×180 の PNG でない']);
    });

    /**
     * apple-touch-icon の PNG のバイト列を書き換える。
     * @param {(png: Buffer) => void} edit
     * @returns {string}
     */
    const withTouchPng = (edit) =>
      good.replace(
        /(<link rel="apple-touch-icon" sizes="180x180" href="data:image\/png;base64,)([^"]+)/,
        (_, head, b64) => {
          const png = Buffer.from(b64, 'base64');
          edit(png);
          return head + png.toString('base64');
        },
      );

    test('アイコンの PNG のチャンクの CRC が壊れていると拒む（BREAK-03）', () => {
      const html = withTouchPng((png) => {
        png[8 + 8 + 13] ^= 0xff; // IHDR の CRC の 1 バイト目
      });
      assert.deepEqual(errors(html, 'LINT-03'), ['apple-touch-icon の PNG が壊れている: IHDR の CRC が合わない']);
    });

    test('IHDR のカラー形式が RGB でない PNG は、CRC が合っていても拒む（BREAK-03）', () => {
      const html = withTouchPng((png) => {
        png[8 + 8 + 9] = 6; // カラー形式 2 → 6（中身は RGB のまま）
        png.writeUInt32BE(zlibCrc32(png.subarray(12, 8 + 8 + 13)), 8 + 8 + 13);
      });
      assert.deepEqual(errors(html, 'LINT-03'), [
        'apple-touch-icon の PNG が壊れている: IHDR が 8 ビット・RGB・圧縮 0・フィルター 0・インターレースなしでない（8,6,0,0,0）',
      ]);
    });

    test('マニフェストが無い・SVG のアイコンが無い', () => {
      const html = good.replace(/<link rel="manifest"[^>]*>/, '').replace(/<link rel="icon"[^>]*>/, '');
      assert.deepEqual(errors(html, 'LINT-03'), [
        'SVG のアイコン（<link rel="icon" href="data:image/svg+xml,…">）が無い',
        'マニフェスト（<link rel="manifest" href="data:application/manifest+json,…">）が無い',
      ]);
    });

    test('マニフェストの 512 のアイコンが無い', () => {
      const html = withManifest((m) => {
        m.icons = /** @type {{sizes: string}[]} */ (m.icons).filter((i) => i.sizes !== '512x512');
      });
      assert.deepEqual(errors(html, 'LINT-03'), ['マニフェストに 512×512 の PNG のアイコンが無い']);
    });
  });

  describe('LINT-04・LINT-15・CR・ファイルの一覧', () => {
    test('LINT-04: 音声・動画のデータ・JPEG のデータ・アイコンの外の PNG を拒む（data:video は BREAK-08）', () => {
      const extraPng = `data:image/png;base64,${iconPng(2).toString('base64')}`;
      const cases = [
        ['data:audio/wav;base64,AAAA', '音声・動画のデータ（data:audio/・data:video/）がある'],
        ['data:video/mp4;base64,AAAA', '音声・動画のデータ（data:audio/・data:video/）がある'],
        ['data:image/jpeg;base64,AAAA', '画像のデータ（data:image/jpeg）がある'],
        [extraPng, 'PNG のデータが 4 個ある（アイコンの 3 個だけにする）'],
      ];
      for (const [bad, message] of cases) {
        assert.deepEqual(errors(withBody(`<p>${bad}</p>`), 'LINT-04'), [message], bad.slice(0, 20));
      }
    });

    test('LINT-15: 本番に __reload の文字があると拒む', () => {
      assert.deepEqual(errors(withBody('<p>__reload</p>'), 'LINT-15'), ['本番のビルドに開発用の物がある: __reload']);
    });

    test('LINT-15: 失敗の値を超えると誤り、警告の値を超えると警告（予算を小さくして確かめる）', () => {
      const size = Buffer.byteLength(good);
      const failing = checkDistHtml(good, { budget: { rawWarnBytes: 1, rawFailBytes: size - 1, gzipFailBytes: 1e9 } });
      assert.equal(errorsOf(failing, 'LINT-15').length, 1);
      const warnBudget = { rawWarnBytes: size - 1, rawFailBytes: size, gzipFailBytes: 1e9 };
      const warning = checkDistHtml(good, { budget: warnBudget });
      assert.deepEqual(
        warning.map((f) => [f.rule, f.level]),
        [['LINT-15', 'warn']],
      );
      const gzipFailing = checkDistHtml(good, { budget: { rawWarnBytes: 1e9, rawFailBytes: 1e9, gzipFailBytes: 10 } });
      assert.ok(errorsOf(gzipFailing, 'LINT-15').some((m) => /gzip/.test(m)));
    });

    test('CR が混ざると誤り（HTML のパーサーの改行の正規化でハッシュがずれる）', () => {
      assert.equal(checkDistHtml(good.replace('\n', '\r\n'), { budget: BUDGET }).length, 1);
    });

    test('ファイルの一覧: index.html と build-report.json だけなら通り、ほかのファイル・画像は拒む', () => {
      assert.deepEqual(checkDistFiles(['build-report.json', 'index.html']), []);
      assert.deepEqual(
        checkDistFiles(['index.html', 'icon.png']).map((f) => f.rule),
        ['LINT-01', 'LINT-04'],
      );
      assert.deepEqual(
        checkDistFiles(['build-report.json']).map((f) => f.rule),
        ['LINT-01'],
      );
    });
  });
});
