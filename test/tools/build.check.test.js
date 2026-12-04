// @ts-check
// dist の検査（tools/build.mjs の checkDistHtml・checkDistFiles。T1_spec §1.4 の LINT-01〔dist の分〕〜04・15）。
// 正しい dist を 1 回作り、1 か所ずつ壊して、対応する規則が「その誤りの文で」落ちること（件数だけを見ると、
// 別の規則が拾ったときにも通ってしまうため）と、壊さなければ通ることを確かめる。

import { before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { crc32 as zlibCrc32 } from 'node:zlib';
import { DIST_FORBIDDEN_APIS, build, checkDistFiles, checkDistHtml } from '../../tools/build.mjs';
import { sizeBudgetFor } from '../../tools/budget.mjs';
import { iconPng, makeIcons } from '../../tools/icon.mjs';

/** 決まった buildTime（1970-01-02T00:00:00Z）。 */
const ENV = Object.freeze({ SOURCE_DATE_EPOCH: '86400' });
const BUDGET = sizeBudgetFor(1);

/** @param {ReturnType<typeof checkDistHtml>} findings @param {string} rule @returns {string[]} */
const errorsOf = (findings, rule) =>
  findings.filter((f) => f.rule === rule && f.level === 'error').map((f) => f.message);

/** 'stun:' などの 1 本の正規表現のラベル。 */
const SCHEME_LABEL = "'stun:'・'turn:'・'mailto:'・'sms:'・'tel:'";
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
  ['window.open(u)', 'window.open('],
  ['location.replace(u)', 'location.assign/replace('],
  ['location.assign(u)', 'location.assign/replace('],
  ['location.href=u', 'location.href ='],
  ['<a href="https://x.example/">a</a>', '<a href="http'],
  ['<form>', '<form'],
  ['<iframe>', '<iframe'],
  ['<link rel="preconnect" href="/x">', '<link rel=preconnect 等'],
  ['<link rel="dns-prefetch" href="/x">', '<link rel=preconnect 等'],
  ['<link rel="prefetch" href="/x">', '<link rel=preconnect 等'],
  ['<link rel="preload" href="/x">', '<link rel=preconnect 等'],
  ['<link rel="modulepreload" href="/x">', '<link rel=preconnect 等'],
  ['new RTCPeerConnection()', 'RTCPeerConnection'],
  ['RTCDataChannel', 'RTCDataChannel'],
  ['navigator.mediaDevices.getUserMedia()', 'navigator.mediaDevices'],
  ["'stun:x'", SCHEME_LABEL],
  ["'turn:x'", SCHEME_LABEL],
  ['"mailto:x"', SCHEME_LABEL],
  ['`sms:x`', SCHEME_LABEL],
  ["'tel:x'", SCHEME_LABEL],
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
      const html = broken('<head>\n', '<head>\n​x\n');
      assert.ok(errors(html, 'LINT-02').some((m) => m.startsWith('head の中で CSP のメタより前に')));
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
    test('禁止の一覧は guidelines §4.1 N2 と DATA-12 の 20 行（行を消すとここで落ちる）', () => {
      assert.deepEqual(
        DIST_FORBIDDEN_APIS.map(([, label]) => label),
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
          'window.open(',
          'location.assign/replace(',
          'location.href =',
          '<a href="http',
          '<form',
          '<iframe',
          '<link rel=preconnect 等',
          'RTCPeerConnection',
          'RTCDataChannel',
          'navigator.mediaDevices',
          SCHEME_LABEL,
        ],
      );
      assert.deepEqual(
        [...new Set(FORBIDDEN_CASES.map(([, label]) => label))].sort(),
        DIST_FORBIDDEN_APIS.map(([, label]) => label).sort(),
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
